export const EVIDENCE_COPY = {
  detailTitle: 'Memory Evidence',
  conversationNote: 'These are the messages linked to this memory. The complete original conversation is not available here.',
  empty: 'No messages are linked to this memory.',
  private: 'This evidence is private.',
} as const;

export function claimsFullConversation(text: string): boolean {
  return /full conversation/i.test(text);
}
