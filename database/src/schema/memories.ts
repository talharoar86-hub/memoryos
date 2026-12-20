import { pgTable, uuid, varchar, text, timestamp, jsonb, integer, boolean, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relationships } from './relationships';
import { chatImports, chatMessages, chatMedia } from './chat';

export const memories = pgTable('memories', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }),
  source: varchar('source', { length: 50 }).notNull(), // 'AI' | 'MANUAL'
  sourceImportId: uuid('source_import_id').references(() => chatImports.id, { onDelete: 'set null' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  date: timestamp('date').notNull(),
  location: jsonb('location'), // { name: string, latitude: number, longitude: number }
  tags: jsonb('tags').default('[]').notNull(), // string[]
  quotes: jsonb('quotes').default('[]').notNull(), // { text: string, speaker: string, timestamp: string }[]
  metadata: jsonb('metadata').default('{}').notNull(), // arbitrary JSON metadata
  visibility: varchar('visibility', { length: 50 }).default('PRIVATE').notNull(), // 'PRIVATE' | 'SHARED'
  isFavorite: boolean('is_favorite').default(false).notNull(),
  sourceMessageIds: jsonb('source_message_ids').default([]).notNull(),
  /** day | month | year | unknown. The timestamp stays in date; precision tells the API how to show it. */
  datePrecision: varchar('date_precision', { length: 20 }).default('day').notNull(),
  /** saved | archived | deleted. Candidates stay in memory_candidates until kept. */
  status: varchar('status', { length: 20 }).default('saved').notNull(),
  emotion: varchar('emotion', { length: 40 }),
  placeName: varchar('place_name', { length: 120 }),
  /** Raw 0–100 score for imported memories. Null for manual memories. */
  confidence: integer('confidence'),
  archivedAt: timestamp('archived_at'),
  deletedAt: timestamp('deleted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  ownerIdx: index('memories_owner_idx').on(table.ownerId),
  relationshipIdx: index('memories_relationship_idx').on(table.relationshipId),
  sourceImportIdx: index('memories_source_import_idx').on(table.sourceImportId),
  favoriteIdx: index('memories_favorite_idx').on(table.ownerId, table.isFavorite),
  relationshipUpdatedIdx: index('memories_relationship_updated_at_idx').on(table.relationshipId, table.updatedAt),
  ownerDateIdx: index('memories_owner_date_idx').on(table.ownerId, table.date, table.id),
  relationshipDateIdx: index('memories_relationship_date_idx').on(table.relationshipId, table.date, table.id),
  relationshipCreatedIdx: index('memories_relationship_created_idx').on(table.relationshipId, table.createdAt, table.id),
  statusIdx: index('memories_status_idx').on(table.status),
  deletedIdx: index('memories_deleted_at_idx').on(table.deletedAt),
  archivedIdx: index('memories_archived_at_idx').on(table.archivedAt),
}));

export const memoryMedia = pgTable('memory_media', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  // chatMediaId: optional FK to the source-of-truth chat_media record.
  // When set, the media is a reference to an imported chat asset (not duplicated).
  chatMediaId: uuid('chat_media_id').references(() => chatMedia.id, { onDelete: 'set null' }),
  // url/mimeType: used for directly-uploaded memory media OR derived from chat_media at join time.
  url: varchar('url', { length: 512 }),
  mimeType: varchar('mime_type', { length: 100 }),
  category: varchar('category', { length: 50 }),
  sizeBytes: integer('size_bytes'),
  addedByUserId: uuid('added_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  source: varchar('source', { length: 50 }).default('IMPORTED').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  isCover: boolean('is_cover').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('memory_media_memory_idx').on(table.memoryId),
  memorySortIdx: index('memory_media_memory_sort_idx').on(table.memoryId, table.sortOrder),
  chatMediaIdx: index('memory_media_chat_media_idx').on(table.chatMediaId),
  addedByIdx: index('memory_media_added_by_idx').on(table.addedByUserId),
}));

// ─── memory_messages — proper many-to-many join between memories and chat_messages ───
export const memoryMessages = pgTable('memory_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  messageId: uuid('message_id').references(() => chatMessages.id, { onDelete: 'cascade' }).notNull(),
  // messageOrder: preserves chronological order of the related messages
  messageOrder: integer('message_order').notNull(),
  // excerpt: cached snippet of the message text for fast display (read-only copy)
  excerpt: text('excerpt'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('memory_messages_memory_idx').on(table.memoryId),
  messageIdx: index('memory_messages_message_idx').on(table.messageId),
  memoryMessageIdx: index('memory_messages_memory_message_idx').on(table.memoryId, table.messageId),
  memoryOrderIdx: index('memory_messages_memory_order_idx').on(table.memoryId, table.messageOrder),
}));

/** People on a memory. Members point at users; other people are names only. */
export const memoryPeople = pgTable('memory_people', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  displayName: varchar('display_name', { length: 80 }).notNull(),
  origin: varchar('origin', { length: 20 }).default('user').notNull(),
  verified: boolean('verified').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('memory_people_memory_idx').on(table.memoryId),
  userIdx: index('memory_people_user_idx').on(table.userId),
  memoryNameIdx: uniqueIndex('memory_people_memory_name_idx').on(table.memoryId, table.displayName),
}));

export const tags = pgTable('tags', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 40 }).notNull(),
  normalizedName: varchar('normalized_name', { length: 40 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  normalizedIdx: uniqueIndex('tags_normalized_name_idx').on(table.normalizedName),
}));

export const memoryTags = pgTable('memory_tags', {
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  tagId: uuid('tag_id').references(() => tags.id, { onDelete: 'cascade' }).notNull(),
  origin: varchar('origin', { length: 20 }).default('user').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('memory_tags_memory_idx').on(table.memoryId),
  tagIdx: index('memory_tags_tag_idx').on(table.tagId),
  memoryTagIdx: uniqueIndex('memory_tags_memory_tag_idx').on(table.memoryId, table.tagId),
}));
