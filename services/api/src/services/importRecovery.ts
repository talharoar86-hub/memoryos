/**
 * Startup recovery for the in-process import queue.
 * Live work still runs in the API process that accepted the upload.
 * A compare-and-set on status and startedAt stops two bootstraps from
 * resuming the same row. This is not a multi-consumer queue.
 */

export const RESUMABLE_JOB_STATUSES = [
  'QUEUED',
  'PENDING',
  'PROCESSING',
  'PARSING',
  'CHUNKING',
  'ANALYZING',
  'MERGING',
  'SCORING',
  'CANDIDATES_READY',
] as const;

export const IN_PROGRESS_IMPORT_STATUSES = [
  'QUEUED',
  'PENDING',
  'PROCESSING',
  'PARSING',
  'CHUNKING',
  'ANALYZING',
  'MERGING',
  'SCORING',
  'CANDIDATES_READY',
] as const;

export const MAX_RECOVERY_ATTEMPTS = 3;

const RECOVERY_ATTEMPT_PATTERN = /^recovery_attempt=(\d+)\b/;

export interface ImportJobPayload {
  importId: string;
  userId: string;
  relationshipId: string;
  storageKey: string;
  originalFilename: string;
  fileType: string;
  jobId?: string;
  retryAnalysisOnly?: boolean;
}

export interface PersistedProcessingJob {
  id: string;
  userId: string;
  relationshipId: string;
  importId: string | null;
  status: string;
  startedAt: Date | null;
  createdAt: Date;
  errorLog?: string | null;
}

export interface PersistedChatImport {
  id: string;
  userId: string;
  relationshipId: string;
  status: string;
  storageKey: string | null;
  originalFilename: string;
  fileType: string;
}

export type CollectionAccess = 'ok' | 'missing' | 'forbidden';

export interface ImportJobStore {
  listResumableJobs(): Promise<PersistedProcessingJob[]>;
  getImport(importId: string): Promise<PersistedChatImport | null>;
  collectionAccess(userId: string, relationshipId: string): Promise<CollectionAccess>;
  claimJob(
    id: string,
    expectedStatus: string,
    expectedStartedAt: Date | null,
    recoveryAttempt: number | null,
  ): Promise<boolean>;
  markJob(id: string, status: string, error?: string): Promise<void>;
  markImportFailed(importId: string, errorCode: string, errorMessage: string): Promise<void>;
}

export interface RecoveryEnqueue {
  enqueue(type: string, payload: ImportJobPayload, jobId?: string): Promise<string>;
}

export interface RecoveryResult {
  resumed: string[];
  failed: Array<{ jobId: string; error: string }>;
  completed: string[];
  skipped: string[];
}

export function readRecoveryAttempt(errorLog: string | null | undefined): number {
  if (!errorLog) return 0;
  const match = RECOVERY_ATTEMPT_PATTERN.exec(errorLog.trim());
  if (!match) return 0;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : 0;
}

export function isFreshQueueStatus(status: string): boolean {
  return status === 'QUEUED' || status === 'PENDING';
}

/** Completed, failed, and partial imports are not parsed again unless this is an explicit analysis retry. */
export function shouldSkipReprocessing(status: string, retryAnalysisOnly: boolean): boolean {
  if (retryAnalysisOnly) return false;
  return status === 'COMPLETED' || status === 'FAILED' || status === 'PARTIAL';
}

function sameStartedAt(left: Date | null, right: Date | null): boolean {
  if (left === null && right === null) return true;
  if (left === null || right === null) return false;
  return left.getTime() === right.getTime();
}

export function sameJobStart(left: Date | null, right: Date | null): boolean {
  return sameStartedAt(left, right);
}

function inProgressImport(status: string): boolean {
  return (IN_PROGRESS_IMPORT_STATUSES as readonly string[]).includes(status);
}

async function failJob(
  store: ImportJobStore,
  result: RecoveryResult,
  jobId: string,
  error: string,
  importId?: string,
  errorCode?: string,
): Promise<void> {
  await store.markJob(jobId, 'FAILED', error);
  if (importId && errorCode) {
    await store.markImportFailed(importId, errorCode, error);
  }
  result.failed.push({ jobId, error });
}

/**
 * Load resumable processing_jobs rows, claim at most one job per import, and
 * enqueue it. Unrecoverable rows are marked failed so the UI is not left on QUEUED.
 */
export async function recoverImportJobs(queue: RecoveryEnqueue, store: ImportJobStore): Promise<RecoveryResult> {
  const result: RecoveryResult = { resumed: [], failed: [], completed: [], skipped: [] };
  const listed = await store.listResumableJobs();
  // Copy the observed row. A later claim mutates the store, and the compare-and-set
  // must still use the status and startedAt this pass actually read.
  const jobs = listed.map((job) => ({
    ...job,
    startedAt: job.startedAt ? new Date(job.startedAt.getTime()) : null,
    createdAt: new Date(job.createdAt.getTime()),
  }));
  const byImport = new Map<string, PersistedProcessingJob[]>();

  for (const job of jobs) {
    if (!job.importId) {
      await failJob(store, result, job.id, 'Import job is missing importId');
      continue;
    }
    const group = byImport.get(job.importId) ?? [];
    group.push(job);
    byImport.set(job.importId, group);
  }

  for (const [importId, group] of byImport) {
    const ordered = [...group].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const latest = ordered[0];
    for (const older of ordered.slice(1)) {
      await failJob(store, result, older.id, 'Superseded by a newer import job');
    }

    const imp = await store.getImport(importId);
    if (!imp) {
      await failJob(store, result, latest.id, 'Import record not found');
      continue;
    }

    if (imp.status === 'COMPLETED') {
      await store.markJob(latest.id, 'COMPLETED');
      result.completed.push(latest.id);
      continue;
    }

    if (imp.status === 'FAILED' || imp.status === 'PARTIAL') {
      const message = imp.status === 'FAILED'
        ? 'Import already failed; not resumed automatically'
        : 'Import already finished partially; not resumed automatically';
      await store.markJob(latest.id, imp.status, message);
      result.skipped.push(latest.id);
      continue;
    }

    if (!inProgressImport(imp.status)) {
      await failJob(
        store,
        result,
        latest.id,
        `Import status ${imp.status} cannot be resumed`,
        imp.id,
        'IMPORT_RECOVERY_FAILED',
      );
      continue;
    }

    const access = await store.collectionAccess(latest.userId, latest.relationshipId);
    if (access !== 'ok') {
      const message = access === 'missing'
        ? 'Collection not found'
        : 'You do not have access to this collection';
      await failJob(
        store,
        result,
        latest.id,
        message,
        imp.id,
        access === 'missing' ? 'NOT_FOUND' : 'FORBIDDEN',
      );
      continue;
    }

    if (!imp.storageKey) {
      await failJob(
        store,
        result,
        latest.id,
        'Import file is missing; cannot resume',
        imp.id,
        'IMPORT_FILE_MISSING',
      );
      continue;
    }

    const prior = readRecoveryAttempt(latest.errorLog);
    const alreadyStarted = !isFreshQueueStatus(latest.status) || latest.startedAt !== null || prior > 0;
    let nextAttempt: number | null = null;
    if (alreadyStarted) {
      nextAttempt = prior + 1;
      if (nextAttempt > MAX_RECOVERY_ATTEMPTS) {
        await failJob(
          store,
          result,
          latest.id,
          'Import job exceeded recovery attempts after restart',
          imp.id,
          'IMPORT_RECOVERY_FAILED',
        );
        continue;
      }
    }

    const claimed = await store.claimJob(latest.id, latest.status, latest.startedAt, nextAttempt);
    if (!claimed) {
      result.skipped.push(latest.id);
      continue;
    }

    await queue.enqueue('import', {
      importId: imp.id,
      userId: latest.userId,
      relationshipId: latest.relationshipId,
      storageKey: imp.storageKey,
      originalFilename: imp.originalFilename,
      fileType: imp.fileType,
      jobId: latest.id,
    }, latest.id);
    result.resumed.push(latest.id);
  }

  return result;
}
