import { pgTable, uuid, varchar, jsonb, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { chatImports } from './chat';

export const candidateChunkCache = pgTable('candidate_chunk_cache', {
  id: uuid('id').primaryKey().defaultRandom(),
  importId: uuid('import_id').references(() => chatImports.id, { onDelete: 'cascade' }).notNull(),
  chunkKey: varchar('chunk_key', { length: 64 }).notNull(),
  payload: jsonb('payload').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  chunkKeyIdx: uniqueIndex('candidate_chunk_cache_key_idx').on(table.chunkKey),
}));
