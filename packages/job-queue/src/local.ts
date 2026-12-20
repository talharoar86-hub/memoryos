import { Job, JobQueue, JobProcessor, JobStatus, JobStatusCallback } from './types';

const STUCK_TIMEOUT_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 10_000;

function nowISO(): string {
  return new Date().toISOString();
}

function log(event: string, details: Record<string, unknown> = {}): void {
  const parts = Object.entries(details)
    .filter(([k]) => k !== 'secret')
    .map(([k, v]) => ` ${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`);
  console.log(`[job-queue] ${nowISO()} [${event}]${parts.join('')}`);
}

export class LocalJobQueue implements JobQueue {
  private queue: Job[] = [];
  private processing = new Map<string, Job>();
  private processors = new Map<string, JobProcessor>();
  private running = false;
  private pollingTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private statusCallback: JobStatusCallback | null = null;

  setStatusCallback(cb: JobStatusCallback): void {
    this.statusCallback = cb;
  }

  registerProcessor(type: string, processor: JobProcessor): void {
    this.processors.set(type, processor);
  }

  async enqueue(type: string, payload: any, jobId?: string): Promise<string> {
    const id = jobId || crypto.randomUUID();
    if (this.queue.some((existing) => existing.id === id) || this.processing.has(id)) {
      log('JOB_ENQUEUE_DEDUPED', { jobId: id, type });
      return id;
    }
    const job: Job = {
      id,
      type,
      payload,
      status: 'QUEUED',
      attempts: 0,
      maxAttempts: 3,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.queue.push(job);
    log('JOB_ENQUEUED', { jobId: job.id, type, importId: (payload as any)?.importId });
    this.processNext().catch((err: unknown) => {
      log('PROCESS_NEXT_UNHANDLED_ERROR', { jobId: job.id, error: (err as Error)?.message || String(err) });
    });
    return job.id;
  }

  async dequeue(): Promise<Job | null> {
    return this.queue.shift() || null;
  }

  private async notify(job: Job): Promise<void> {
    if (this.statusCallback) {
      try {
        await this.statusCallback(job);
      } catch (cbErr) {
        log('STATUS_CALLBACK_ERROR', { jobId: job.id, error: (cbErr as Error).message });
      }
    }
  }

  async complete(jobId: string): Promise<void> {
    const job = this.processing.get(jobId);
    if (job) {
      job.status = 'COMPLETED';
      job.completedAt = new Date();
      job.updatedAt = new Date();
      this.processing.delete(jobId);
      log('JOB_COMPLETED', { jobId: job.id, type: job.type });
      await this.notify(job);
    }
  }

  async fail(jobId: string, error: string): Promise<void> {
    const job = this.processing.get(jobId);
    if (job) {
      job.status = 'FAILED';
      job.error = error;
      job.completedAt = new Date();
      job.updatedAt = new Date();
      this.processing.delete(jobId);
      log('JOB_FAILED', { jobId: job.id, type: job.type, attempts: job.attempts, error });
      await this.notify(job);
    }
  }

  async retry(jobId: string): Promise<void> {
    const job = this.processing.get(jobId);
    if (job) {
      job.status = 'QUEUED';
      job.attempts = 0;
      job.error = undefined;
      job.updatedAt = new Date();
      this.processing.delete(jobId);
      this.queue.push(job);
      log('JOB_RETRY', { jobId: job.id, type: job.type });
      this.notify(job);
      this.processNext();
    }
  }

  async getStatus(jobId: string): Promise<Job | null> {
    const processing = this.processing.get(jobId);
    if (processing) return processing;
    const queued = this.queue.find(j => j.id === jobId);
    return queued || null;
  }

  async recover(jobs: Job[]): Promise<void> {
    let recovered = 0;
    for (const job of jobs) {
      const existing = this.queue.find(j => j.id === job.id);
      if (existing) continue;
      if (this.processing.has(job.id)) continue;
      this.queue.push(job);
      recovered++;
    }
    if (recovered > 0) {
      log('JOBS_RECOVERED', { count: recovered });
      this.processNext();
    }
  }

  async start(): Promise<void> {
    if (this.pollingTimer) {
      log('WORKER_ALREADY_RUNNING');
      return;
    }
    this.stopped = false;
    log('WORKER_STARTED');
    this.pollingTimer = setInterval(() => {
      this.checkStuckJobs();
    }, POLL_INTERVAL_MS);
    this.processNext();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
    log('WORKER_STOPPED');
  }

  private checkStuckJobs(): void {
    if (this.running) {
      log('STUCK_CHECK_SKIPPED', { reason: 'queue_busy' });
      return;
    }
    const stale: Job[] = [];
    const now = Date.now();
    for (const [jobId, job] of this.processing) {
      if (job.startedAt) {
        const elapsed = now - job.startedAt.getTime();
        if (elapsed > STUCK_TIMEOUT_MS) {
          stale.push(job);
          log('JOB_STUCK', { jobId, type: job.type, elapsedMs: elapsed, attempts: job.attempts });
        }
      }
    }
    for (const job of stale) {
      if (job.attempts < job.maxAttempts) {
        job.status = 'QUEUED';
        job.updatedAt = new Date();
        this.processing.delete(job.id);
        this.queue.push(job);
        log('JOB_REQUEUED_STUCK', { jobId: job.id, type: job.type });
        this.notify(job);
      } else {
        log('JOB_STUCK_PAST_RETRIES', { jobId: job.id, type: job.type });
      }
    }
    if (stale.length > 0) {
      this.processNext();
    }
  }

  private async processNext(): Promise<void> {
    if (this.running || this.stopped) {
      if (this.stopped) {
        log('PROCESS_NEXT_SKIPPED', { reason: 'worker_stopped' });
      }
      return;
    }
    this.running = true;
    log('PROCESS_NEXT_STARTED', { queueLength: this.queue.length });

    try {
      while (this.queue.length > 0 && !this.stopped) {
        const job = this.queue.shift();
        if (!job) break;

        const processor = this.processors.get(job.type);
        if (!processor) {
          log('JOB_NO_PROCESSOR', { jobId: job.id, type: job.type });
          await this.fail(job.id, `No processor registered for type: ${job.type}`);
          continue;
        }

        job.status = 'PROCESSING';
        job.startedAt = new Date();
        job.attempts++;
        job.updatedAt = new Date();
        this.processing.set(job.id, job);
        log('JOB_STARTED', { jobId: job.id, type: job.type, attempt: job.attempts });
        await this.notify(job);

        try {
          await processor.process(job);
          await this.complete(job.id);
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : 'Unknown error';
          if (job.attempts >= job.maxAttempts) {
            log('JOB_GIVING_UP', { jobId: job.id, type: job.type, attempts: job.attempts, error: errMsg });
            await this.fail(job.id, errMsg);
          } else {
            job.status = 'QUEUED';
            job.updatedAt = new Date();
            this.queue.push(job);
            log('JOB_REQUEUED', { jobId: job.id, type: job.type, attempts: job.attempts, error: errMsg });
            this.notify(job);
            this.processing.delete(job.id);
          }
        }
      }
    } finally {
      this.running = false;
      log('PROCESS_NEXT_FINISHED');
    }
  }
}
