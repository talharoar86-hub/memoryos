export type JobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface Job<T = any> {
  id: string;
  type: string;
  payload: T;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
}

export interface JobQueue<T = any> {
  enqueue(type: string, payload: T, jobId?: string): Promise<string>;
  dequeue(): Promise<Job<T> | null>;
  complete(jobId: string): Promise<void>;
  fail(jobId: string, error: string): Promise<void>;
  retry(jobId: string): Promise<void>;
  getStatus(jobId: string): Promise<Job<T> | null>;
  registerProcessor(type: string, processor: JobProcessor): void;
  start(): Promise<void>;
  stop(): Promise<void>;
  recover(jobs: Job<T>[]): Promise<void>;
  setStatusCallback(cb: JobStatusCallback): void;
}

export interface JobProcessor<T = any> {
  process(job: Job<T>): Promise<void>;
}

export interface JobStatusCallback {
  (job: Job): Promise<void> | void;
}
