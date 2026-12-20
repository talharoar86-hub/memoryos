import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { relationships } from './relationships';
import { users } from './users';
import { chatImports } from './chat';

export const processingJobs = pgTable('processing_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  importId: uuid('import_id').references(() => chatImports.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 50 }).default('PENDING').notNull(), // 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  errorLog: text('error_log'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
});
