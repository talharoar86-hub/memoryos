import { pgTable, uuid, varchar, timestamp, jsonb, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './users';
import { memories } from './memories';

/** Privacy-scoped share of selected memory fields. The token is opaque. */
export const memoryShares = pgTable('memory_shares', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  visibility: varchar('visibility', { length: 20 }).notNull(),
  token: varchar('token', { length: 128 }).notNull(),
  selection: jsonb('selection').default('{}').notNull(),
  expiresAt: timestamp('expires_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  tokenIdx: uniqueIndex('memory_shares_token_idx').on(table.token),
  memoryIdx: index('memory_shares_memory_idx').on(table.memoryId),
  creatorIdx: index('memory_shares_created_by_idx').on(table.createdBy),
}));

/** Async export job. Standard is available; higher tiers stay locked until entitlements change. */
export const memoryExports = pgTable('memory_exports', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  tier: varchar('tier', { length: 20 }).notNull(),
  format: varchar('format', { length: 20 }).default('image').notNull(),
  status: varchar('status', { length: 20 }).default('queued').notNull(),
  progress: integer('progress').default(0).notNull(),
  errorCode: varchar('error_code', { length: 80 }),
  storageKey: varchar('storage_key', { length: 512 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('memory_exports_memory_idx').on(table.memoryId),
  userIdx: index('memory_exports_user_idx').on(table.userId),
  statusIdx: index('memory_exports_status_idx').on(table.status),
}));

export type MemoryShareRow = typeof memoryShares.$inferSelect;
export type MemoryExportRow = typeof memoryExports.$inferSelect;
