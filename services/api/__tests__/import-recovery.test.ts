import { describe, expect, it } from 'vitest';
import { LocalJobQueue, type JobProcessor } from '@memoryos/job-queue';
import {
  IN_PROGRESS_IMPORT_STATUSES,
  RESUMABLE_JOB_STATUSES,
  recoverImportJobs,
  sameJobStart,
  shouldSkipReprocessing,
  type CollectionAccess,
  type ImportJobStore,
  type PersistedChatImport,
  type PersistedProcessingJob,
} from '../src/services/importRecovery';

class MemoryImportStore implements ImportJobStore {
  access: CollectionAccess = 'ok';

  constructor(
    readonly jobs: PersistedProcessingJob[],
    readonly imports: PersistedChatImport[],
  ) {}

  async listResumableJobs(): Promise<PersistedProcessingJob[]> {
    return this.jobs.filter((job) => (RESUMABLE_JOB_STATUSES as readonly string[]).includes(job.status));
  }

  async getImport(importId: string): Promise<PersistedChatImport | null> {
    return this.imports.find((row) => row.id === importId) ?? null;
  }

  async collectionAccess(): Promise<CollectionAccess> {
    return this.access;
  }

  async claimJob(id: string, expectedStatus: string, expectedStartedAt: Date | null, recoveryAttempt: number | null): Promise<boolean> {
    const job = this.jobs.find((row) => row.id === id);
    if (!job) return false;
    if (job.status !== expectedStatus) return false;
    if (!sameJobStart(job.startedAt, expectedStartedAt)) return false;
    job.status = 'PROCESSING';
    job.startedAt = new Date();
    if (recoveryAttempt !== null) job.errorLog = `recovery_attempt=${recoveryAttempt}`;
    return true;
  }

  async markJob(id: string, status: string, error?: string): Promise<void> {
    const job = this.jobs.find((row) => row.id === id);
    if (!job) return;
    job.status = status;
    if (error !== undefined) job.errorLog = error;
  }

  async markImportFailed(importId: string, _errorCode: string, errorMessage: string): Promise<void> {
    const row = this.imports.find((item) => item.id === importId);
    if (!row) return;
    if (!(IN_PROGRESS_IMPORT_STATUSES as readonly string[]).includes(row.status)) return;
    row.status = 'FAILED';
    row.storageKey = row.storageKey;
    (row as PersistedChatImport & { errorMessage?: string }).errorMessage = errorMessage;
  }
}

function job(partial: Partial<PersistedProcessingJob> & Pick<PersistedProcessingJob, 'id' | 'status'>): PersistedProcessingJob {
  return {
    userId: 'member-user',
    relationshipId: 'collection-1',
    importId: 'import-1',
    startedAt: null,
    createdAt: new Date('2026-10-12T00:00:00Z'),
    errorLog: null,
    ...partial,
  };
}

function chatImport(partial: Partial<PersistedChatImport> = {}): PersistedChatImport {
  return {
    id: 'import-1',
    userId: 'member-user',
    relationshipId: 'collection-1',
    status: 'QUEUED',
    storageKey: 'imports/member-user/chat.txt',
    originalFilename: 'chat.txt',
    fileType: 'TXT',
    ...partial,
  };
}

async function waitFor(predicate: () => boolean): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > 1000) throw new Error('timed out waiting for import recovery');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('import job recovery', () => {
  it('does not reprocess a finished import', () => {
    expect(shouldSkipReprocessing('COMPLETED', false)).toBe(true);
    expect(shouldSkipReprocessing('FAILED', false)).toBe(true);
    expect(shouldSkipReprocessing('PARTIAL', false)).toBe(true);
    expect(shouldSkipReprocessing('PARTIAL', true)).toBe(false);
    expect(shouldSkipReprocessing('QUEUED', false)).toBe(false);
  });

  it('resumes a queued job after the in-memory queue is discarded', async () => {
    const store = new MemoryImportStore(
      [job({ id: 'job-1', status: 'QUEUED' })],
      [chatImport()],
    );
    const discarded = new LocalJobQueue();
    await discarded.enqueue('import', { importId: 'import-1' }, 'job-1');
    await discarded.stop();

    const restarted = new LocalJobQueue();
    let runs = 0;
    const memories: string[] = [];
    const processor: JobProcessor = {
      process: async () => {
        runs += 1;
        memories.splice(0, memories.length, 'candidate-1');
      },
    };
    restarted.registerProcessor('import', processor);
    restarted.setStatusCallback(async (finished) => {
      await store.markJob(finished.id, finished.status, finished.error);
      if (finished.status === 'COMPLETED') {
        const row = store.imports[0];
        row.status = 'COMPLETED';
      }
    });

    const first = await recoverImportJobs(restarted, store);
    await waitFor(() => runs === 1 && store.jobs[0].status === 'COMPLETED');
    expect(first.resumed).toEqual(['job-1']);
    expect(memories).toEqual(['candidate-1']);

    const again = new LocalJobQueue();
    again.registerProcessor('import', processor);
    const second = await recoverImportJobs(again, store);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(second.resumed).toEqual([]);
    expect(runs).toBe(1);
    expect(memories).toEqual(['candidate-1']);
  });

  it('resumes an in-flight job once and does not let a second worker claim it', async () => {
    const store = new MemoryImportStore(
      [job({ id: 'job-1', status: 'ANALYZING', startedAt: new Date('2026-10-12T01:00:00Z') })],
      [chatImport({ status: 'ANALYZING' })],
    );
    let runs = 0;
    const processor: JobProcessor = {
      process: async () => {
        runs += 1;
      },
    };
    const left = new LocalJobQueue();
    const right = new LocalJobQueue();
    left.registerProcessor('import', processor);
    right.registerProcessor('import', processor);

    const [a, b] = await Promise.all([
      recoverImportJobs(left, store),
      recoverImportJobs(right, store),
    ]);
    await waitFor(() => runs === 1);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(runs).toBe(1);
    expect(a.resumed.length + b.resumed.length).toBe(1);
    expect(store.jobs[0].errorLog).toBe('recovery_attempt=1');
  });

  it('does not create more memories when the import already completed', async () => {
    const memories = ['kept-memory'];
    const store = new MemoryImportStore(
      [job({ id: 'job-1', status: 'QUEUED' })],
      [chatImport({ status: 'COMPLETED' })],
    );
    const queue = new LocalJobQueue();
    const processor: JobProcessor = {
      process: async () => {
        memories.push('duplicate-memory');
      },
    };
    queue.registerProcessor('import', processor);
    const result = await recoverImportJobs(queue, store);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(result.completed).toEqual(['job-1']);
    expect(result.resumed).toEqual([]);
    expect(store.jobs[0].status).toBe('COMPLETED');
    expect(memories).toEqual(['kept-memory']);
  });

  it('marks a missing import, a forbidden collection, and a missing file as failed', async () => {
    const missing = new MemoryImportStore(
      [job({ id: 'job-missing', status: 'QUEUED', importId: 'gone' })],
      [],
    );
    const forbidden = new MemoryImportStore(
      [job({ id: 'job-forbidden', status: 'PROCESSING', startedAt: new Date() })],
      [chatImport({ status: 'PARSING' })],
    );
    forbidden.access = 'forbidden';
    const missingFile = new MemoryImportStore(
      [job({ id: 'job-file', status: 'QUEUED' })],
      [chatImport({ storageKey: null, status: 'QUEUED' })],
    );
    const queue = new LocalJobQueue();
    let runs = 0;
    queue.registerProcessor('import', { process: async () => { runs += 1; } });

    const missingResult = await recoverImportJobs(queue, missing);
    const forbiddenResult = await recoverImportJobs(queue, forbidden);
    const fileResult = await recoverImportJobs(queue, missingFile);

    expect(missingResult.failed.map((item) => item.error)).toEqual(['Import record not found']);
    expect(forbiddenResult.failed.map((item) => item.error)).toEqual(['You do not have access to this collection']);
    expect(forbidden.imports[0].status).toBe('FAILED');
    expect(fileResult.failed.map((item) => item.error)).toEqual(['Import file is missing; cannot resume']);
    expect(missingFile.imports[0].status).toBe('FAILED');
    expect(runs).toBe(0);
  });

  it('fails a job that has already been recovered too many times', async () => {
    const store = new MemoryImportStore(
      [job({
        id: 'job-1',
        status: 'ANALYZING',
        startedAt: new Date('2026-10-12T01:00:00Z'),
        errorLog: 'recovery_attempt=3',
      })],
      [chatImport({ status: 'ANALYZING' })],
    );
    const queue = new LocalJobQueue();
    let runs = 0;
    queue.registerProcessor('import', { process: async () => { runs += 1; } });
    const result = await recoverImportJobs(queue, store);
    expect(result.resumed).toEqual([]);
    expect(store.jobs[0].status).toBe('FAILED');
    expect(store.jobs[0].errorLog).toMatch(/exceeded recovery attempts/);
    expect(store.imports[0].status).toBe('FAILED');
    expect(runs).toBe(0);
  });

  it('resumes only the newest job when an import has duplicates', async () => {
    const store = new MemoryImportStore(
      [
        job({ id: 'older', status: 'QUEUED', createdAt: new Date('2026-10-11T00:00:00Z') }),
        job({ id: 'newer', status: 'QUEUED', createdAt: new Date('2026-10-12T00:00:00Z') }),
      ],
      [chatImport()],
    );
    const queue = new LocalJobQueue();
    const seen: string[] = [];
    queue.registerProcessor('import', {
      process: async (item) => {
        seen.push(item.id);
      },
    });
    const result = await recoverImportJobs(queue, store);
    await waitFor(() => seen.length === 1);
    expect(result.resumed).toEqual(['newer']);
    expect(store.jobs.find((row) => row.id === 'older')?.status).toBe('FAILED');
    expect(seen).toEqual(['newer']);
  });
});
