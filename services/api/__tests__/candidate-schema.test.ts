import { describe, expect, it } from 'vitest';
import { validateMemoryCandidates } from '@memoryos/ai';

describe('structured candidate validation', () => {
  it('accepts an empty memories array for a low-signal chunk', () => {
    expect(validateMemoryCandidates({ memories: [] })).toEqual([]);
  });

  it('accepts candidates alias and rejects invented missing titles', () => {
    const ok = validateMemoryCandidates({
      candidates: [{
        title: 'Airport hug',
        importance: 80,
        confidence: 70,
        sourceMessageIds: ['m1'],
      }],
    });
    expect(ok).toHaveLength(1);
    expect(() => validateMemoryCandidates({ memories: [{ title: '', importance: 1, confidence: 1, sourceMessageIds: ['m1'] }] })).toThrow();
  });
});
