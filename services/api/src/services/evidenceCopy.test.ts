import { describe, expect, it } from 'vitest';
import { claimsFullConversation, EVIDENCE_COPY } from '../../../../apps/app/src/components/memory/detail/evidenceCopy';

describe('evidence copy', () => {
  it('names linked messages without calling them the full conversation', () => {
    expect(EVIDENCE_COPY.detailTitle).toBe('Memory Evidence');
    expect(EVIDENCE_COPY.conversationNote).toMatch(/linked to this memory/);
    expect(claimsFullConversation(EVIDENCE_COPY.conversationNote)).toBe(false);
    expect(claimsFullConversation('View full conversation')).toBe(true);
  });
});