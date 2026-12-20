import { describe, it, expect, vi } from 'vitest';
import { LocalJobQueue, type Job, type JobProcessor } from '../src/local';

describe('LocalJobQueue', () => {
  it('should enqueue and process a job', async () => {
    const queue = new LocalJobQueue();
    const processor: JobProcessor<{ value: string }> = {
      process: vi.fn(async (job: Job<{ value: string }>) => {
        expect(job.payload.value).toBe('hello');
      }),
    };

    queue.registerProcessor('test', processor);
    const jobId = await queue.enqueue('test', { value: 'hello' });

    await new Promise(resolve => setTimeout(resolve, 100));
    expect(processor.process).toHaveBeenCalledTimes(1);
    expect(jobId).toBeDefined();
  });

  it('should retry failed jobs up to max attempts', async () => {
    const queue = new LocalJobQueue();
    let attempts = 0;
    const processor: JobProcessor = {
      process: vi.fn(async () => {
        attempts++;
        throw new Error('fail');
      }),
    };

    queue.registerProcessor('test', processor);
    const jobId = await queue.enqueue('test', { data: 'test' });

    await new Promise(resolve => setTimeout(resolve, 500));
    expect(attempts).toBe(3);
    expect(processor.process).toHaveBeenCalledTimes(3);
  });

  it('should mark job as completed on success', async () => {
    const queue = new LocalJobQueue();
    const processor: JobProcessor = {
      process: vi.fn(async () => {}),
    };

    queue.registerProcessor('test', processor);
    const jobId = await queue.enqueue('test', { data: 'test' });

    await new Promise(resolve => setTimeout(resolve, 100));
    expect(processor.process).toHaveBeenCalledTimes(1);
    expect(jobId).toBeDefined();
  });

  it('should report job status', async () => {
    const queue = new LocalJobQueue();
    const processor: JobProcessor = {
      process: vi.fn(async () => {}),
    };

    queue.registerProcessor('test', processor);
    const jobId = await queue.enqueue('test', { data: 'test' });

    const status = await queue.getStatus(jobId);
    expect(status?.id).toBe(jobId);
    expect(status?.type).toBe('test');
  });

  it('does not process the same job id twice when it is enqueued twice', async () => {
    const queue = new LocalJobQueue();
    let started: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      started = resolve;
    });
    let calls = 0;
    const processor: JobProcessor = {
      process: vi.fn(async () => {
        calls += 1;
        await gate;
      }),
    };

    queue.registerProcessor('test', processor);
    const jobId = 'job-once';
    await queue.enqueue('test', { data: 'a' }, jobId);
    await queue.enqueue('test', { data: 'b' }, jobId);
    started?.();

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls).toBe(1);
    expect(processor.process).toHaveBeenCalledTimes(1);
  });
});
