import { inArray } from 'drizzle-orm';
import { memoryMessages, memoryMedia, chatMessages, chatMedia } from '@memoryos/database/src/schema';

export async function persistMemorySourceLinks(tx: any, input: {
  memoryId: string;
  importId: string;
  sourceMessageIds: string[];
  mediaIds: string[];
}) {
  const messageIds = Array.from(new Set((input.sourceMessageIds || []).filter(Boolean)));
  if (messageIds.length > 0) {
    const owned = await tx.select({
      id: chatMessages.id,
      messageText: chatMessages.messageText,
      importId: chatMessages.importId,
    }).from(chatMessages).where(inArray(chatMessages.id, messageIds));
    const ownedIds = new Set(owned.filter((m: { importId: string }) => m.importId === input.importId).map((m: { id: string }) => m.id));
    const ordered = messageIds.filter((id) => ownedIds.has(id));
    const excerptById = new Map(owned.map((m: { id: string; messageText: string | null }) => [m.id, (m.messageText || '').slice(0, 280)]));
    if (ordered.length > 0) {
      await tx.insert(memoryMessages).values(
        ordered.map((messageId, idx) => ({
          memoryId: input.memoryId,
          messageId,
          messageOrder: idx,
          excerpt: excerptById.get(messageId) || null,
        })),
      );
    }
  }

  const mediaIds = Array.from(new Set((input.mediaIds || []).filter(Boolean)));
  if (mediaIds.length === 0) return;
  const mediaRows = await tx.select().from(chatMedia).where(inArray(chatMedia.id, mediaIds));
  const valid = mediaRows.filter((row: { importId: string }) => row.importId === input.importId);
  if (valid.length === 0) return;
  await tx.insert(memoryMedia).values(
    valid.map((row: any) => ({
      memoryId: input.memoryId,
      chatMediaId: row.id,
      url: `/api/media/chat/${row.id}`,
      mimeType: row.mimeType,
      category: row.mediaType,
      sizeBytes: row.sizeBytes,
      source: 'IMPORTED',
    })),
  );
}
