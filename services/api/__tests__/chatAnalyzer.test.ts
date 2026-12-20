import { describe, expect, it } from 'vitest';
import * as analyzer from '../src/services/chatAnalyzer';

describe('chat analyzer surface', () => {
  it('does not export the removed candidate generator', () => {
    expect(analyzer).not.toHaveProperty('analyzeChatForCandidates');
    expect(typeof analyzer.computeChatAnalytics).toBe('function');
  });
});
