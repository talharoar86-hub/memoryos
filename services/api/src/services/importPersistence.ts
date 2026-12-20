import { chatMessages, chatParticipants } from '@memoryos/database/src/schema';
import { db } from '../lib/db';

/** Rows per INSERT. Large enough to cut round trips; small enough to keep statements bounded. */
export const IMPORT_MESSAGE_BATCH_SIZE = Math.max(
  50,
  Math.min(2000, Number(process.env.IMPORT_MESSAGE_BATCH_SIZE || 500)),
);

export type ChatMessageInsert = typeof chatMessages.$inferInsert;
export type ChatParticipantInsert = typeof chatParticipants.$inferInsert;

/**
 * Insert rows in sequential batches (not Promise.all of thousands of statements).
 * Each batch is its own implicit transaction. Import retry deletes by import_id first,
 * then re-inserts, so a crash mid-batch does not duplicate on resume.
 */
export async function insertInBatches<T>(
  rows: T[],
  insert: (batch: T[]) => Promise<unknown>,
  batchSize = IMPORT_MESSAGE_BATCH_SIZE,
): Promise<void> {
  if (rows.length === 0) return;
  const size = Math.max(1, batchSize);
  for (let i = 0; i < rows.length; i += size) {
    await insert(rows.slice(i, i + size));
  }
}

export async function insertChatParticipantsBatched(rows: ChatParticipantInsert[]) {
  await insertInBatches(rows, (batch) => db.insert(chatParticipants).values(batch));
}

export async function insertChatMessagesBatched(rows: ChatMessageInsert[], batchSize = IMPORT_MESSAGE_BATCH_SIZE) {
  await insertInBatches(rows, (batch) => db.insert(chatMessages).values(batch), batchSize);
}
