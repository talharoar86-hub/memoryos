import { pgTable, uuid, varchar, text, timestamp, integer, jsonb } from 'drizzle-orm/pg-core';
import { relationships } from './relationships';
import { chatImports } from './chat';

export const memoryCandidates = pgTable('memory_candidates', {
  id: uuid('id').primaryKey().defaultRandom(),
  importId: uuid('import_id').references(() => chatImports.id, { onDelete: 'cascade' }).notNull(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  eventDate: timestamp('event_date'),
  location: jsonb('location'),
  quote: text('quote'),
  type: varchar('type', { length: 100 }),
  confidence: integer('confidence'),
  importance: integer('importance'),
  sourceMessageIds: jsonb('source_message_ids').default([]).notNull(),
  mediaIds: jsonb('media_ids').default([]).notNull(),
    aiMetadata: jsonb('ai_metadata').default({}),
  // score: composite ranking score (0-100) computed from multi-dimensional signals.
  score: integer('score').default(0).notNull(),
  status: varchar('status', { length: 50 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
