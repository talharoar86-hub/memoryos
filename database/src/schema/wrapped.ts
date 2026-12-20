import { pgTable, uuid, varchar, timestamp, jsonb, integer, text, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relationships } from './relationships';
import { chatImports } from './chat';

export const wrapped = pgTable('wrapped', {
  id: uuid('id').primaryKey().defaultRandom(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  // sourceImportId: the ONE chat import collection this Wrapped was generated from.
  // This is the single source of truth for the Wrapped's source collection.
  // One import -> many Wrappeds (NOT unique). Nullable only for legacy rows
  // created before collection-specific Wrappeds existed.
  sourceImportId: uuid('source_import_id').references(() => chatImports.id, { onDelete: 'set null' }),
  // title: display title derived from REAL participant/collection context.
  title: varchar('title', { length: 255 }),
  status: varchar('status', { length: 50 }).notNull(),
  analytics: jsonb('analytics').default({}),
  // participantSnapshot: immutable copy of the participant identity mapping
  // captured at wrapped generation time, so later renames don't mutate content.
  participantSnapshot: jsonb('participant_snapshot').default('{}').notNull(),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  sourceImportIdx: index('wrapped_source_import_idx').on(table.sourceImportId),
}));

export const wrappedSlides = pgTable('wrapped_slides', {
  id: uuid('id').primaryKey().defaultRandom(),
  wrappedId: uuid('wrapped_id').references(() => wrapped.id, { onDelete: 'cascade' }).notNull(),
  orderIndex: integer('order_index').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  imageUrl: varchar('image_url', { length: 512 }),
  stats: jsonb('stats').default({}),
  type: varchar('type', { length: 100 }).notNull(),
});
