import { describe, expect, it } from 'vitest';
import {
  chunkConversation,
  filterRelevantMediaIds,
  mapWithConcurrency,
  withBoundedRetry,
  isRetryableProviderError,
  computeAdaptiveTarget,
  deduplicateCandidates,
} from '@memoryos/memory-engine';

function msg(i: number, minutes = i): Parameters<typeof chunkConversation>[0][number] {
  return {
    id: `m${i}`,
    senderName: i % 2 === 0 ? 'Ada' : 'Ben',
    messageText: `hello ${i}`,
    sentAt: new Date(Date.UTC(2024, 0, 1, 12, minutes, 0)),
    messageType: 'text',
  };
}

describe('chunk conversation', () => {
  it('keeps a small chat as one chunk', () => {
    const chunks = chunkConversation(Array.from({ length: 40 }, (_, i) => msg(i)), { maxMessagesPerChunk: 200 });
    expect(chunks).toHaveLength(1);
    expect(chunks[0].messageCount).toBe(40);
  });

  it('overlaps adjacent chunks instead of hard-splitting only', () => {
    const chunks = chunkConversation(Array.from({ length: 250 }, (_, i) => msg(i, i)), {
      maxMessagesPerChunk: 100,
      overlapMessages: 10,
      minMessagesPerChunk: 20,
      inactivityThresholdMs: 24 * 60 * 60 * 1000,
    });
    expect(chunks.length).toBeGreaterThan(1);
    const overlap = chunks[1].messages.filter((m) => chunks[0].messages.some((p) => p.id === m.id));
    expect(overlap.length).toBeGreaterThan(0);
    expect(chunks.every((c) => c.messages.every((m) => m.id))).toBe(true);
  });

  it('benchmarks chunk counts for large synthetic chats (no AI)', () => {
    const sizes = [200, 500, 1000, 5000];
    const report: Array<{ messages: number; chunks: number }> = [];
    for (const n of sizes) {
      const chunks = chunkConversation(Array.from({ length: n }, (_, i) => msg(i, i)), {
        maxMessagesPerChunk: 200,
        overlapMessages: 12,
        minMessagesPerChunk: 12,
        inactivityThresholdMs: 120 * 60 * 1000,
      });
      report.push({ messages: n, chunks: chunks.length });
      expect(chunks.length).toBeGreaterThanOrEqual(1);
      expect(chunks.length).toBeLessThanOrEqual(Math.ceil(n / 12));
    }
    console.log('[benchmark-chunks]', JSON.stringify(report));
  });
});

describe('media relevance', () => {
  it('drops media from another import or unrelated message', () => {
    const kept = filterRelevantMediaIds({
      importId: 'imp-1',
      candidateMessageIds: ['m1'],
      allMessages: [
        { id: 'm1', importId: 'imp-1', sentAt: new Date(), mediaReference: 'IMG-1.jpg' },
        { id: 'm2', importId: 'imp-1', sentAt: new Date(), mediaReference: 'IMG-2.jpg' },
      ],
      allMedia: [
        { id: 'media_ok', importId: 'imp-1', messageId: 'm1', originalFilename: 'IMG-1.jpg' },
        { id: 'media_other_msg', importId: 'imp-1', messageId: 'm2', originalFilename: 'IMG-2.jpg' },
        { id: 'media_other_import', importId: 'imp-2', messageId: 'm1', originalFilename: 'IMG-1.jpg' },
      ],
      proposedMediaIds: ['media_ok', 'media_other_msg', 'media_other_import', 'invented'],
    });
    expect(kept).toEqual(['media_ok']);
  });
});

describe('bounded concurrency and retry', () => {
  it('never exceeds the concurrency cap', async () => {
    let inFlight = 0;
    let max = 0;
    await mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
      inFlight += 1;
      max = Math.max(max, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight -= 1;
      return n;
    });
    expect(max).toBeLessThanOrEqual(2);
  });

  it('caps persistent 503 retries at maxRetries + 1 attempts', async () => {
    let calls = 0;
    await expect(withBoundedRetry(async () => {
      calls += 1;
      throw new Error('503 UNAVAILABLE');
    }, 0)).rejects.toThrow(/503/);
    expect(calls).toBe(1);
    calls = 0;
    await expect(withBoundedRetry(async () => {
      calls += 1;
      throw new Error('429');
    }, 1)).rejects.toThrow(/429/);
    expect(calls).toBe(2);
  }, 15000);

  it('retries retryable errors a bounded number of times', async () => {
    let calls = 0;
    const value = await withBoundedRetry(async () => {
      calls += 1;
      if (calls < 3) {
        const err = new Error('503 UNAVAILABLE');
        throw err;
      }
      return 'ok';
    }, 3);
    expect(value).toBe('ok');
    expect(calls).toBe(3);
  });

  it('does not treat generic PROVIDER_ERROR as retryable', () => {
    expect(isRetryableProviderError({ message: 'bad request', code: 'PROVIDER_ERROR' })).toBe(false);
    expect(isRetryableProviderError(new Error('503 UNAVAILABLE'))).toBe(true);
    expect(isRetryableProviderError(new Error('429 Too Many Requests'))).toBe(true);
    expect(isRetryableProviderError(new Error('500 Internal'))).toBe(true);
  });

  it('does not retry invalid output', async () => {
    expect(isRetryableProviderError(new Error('Invalid AI output'))).toBe(false);
    await expect(withBoundedRetry(async () => {
      throw new Error('Invalid AI output');
    }, 5)).rejects.toThrow(/Invalid AI output/);
  });
});

describe('adaptive target and overlap dedup', () => {
  it('scales candidate targets with volume', () => {
    expect(computeAdaptiveTarget({
      messageCount: 80, chunkCount: 1, eventDensity: 5, mediaRatio: 0.05, participantCount: 2, conversationSpanDays: 10,
    }).target).toBeGreaterThanOrEqual(5);
    expect(computeAdaptiveTarget({
      messageCount: 4000, chunkCount: 20, eventDensity: 20, mediaRatio: 0.1, participantCount: 2, conversationSpanDays: 400,
    }).max).toBeLessThanOrEqual(180);
  });

  it('drops overlapping-chunk duplicates', () => {
    const out = deduplicateCandidates([
      { id: 'a', title: 'Trip start', sourceMessageIds: ['1', '2', '3'], compositeScore: 80 },
      { id: 'b', title: 'Trip start', sourceMessageIds: ['2', '3', '4'], compositeScore: 60 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe('a');
  });
});
