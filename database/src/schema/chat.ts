import { pgTable, uuid, varchar, integer, timestamp, text, jsonb, boolean, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relationships } from './relationships';

export const chatImports = pgTable('chat_imports', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  originalFilename: varchar('original_filename', { length: 255 }).notNull(),
  fileType: varchar('file_type', { length: 50 }).notNull(),
  fileSize: integer('file_size').notNull(),
  storageKey: varchar('storage_key', { length: 512 }),
  status: varchar('status', { length: 50 }).notNull(),
  messageCount: integer('message_count').default(0),
  participantCount: integer('participant_count').default(0),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  errorCode: varchar('error_code', { length: 100 }),
  errorMessage: text('error_message'),
  analysisMetadata: jsonb('analysis_metadata').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  relationshipIdx: index('chat_imports_relationship_idx').on(table.relationshipId),
}));

export const chatParticipants = pgTable('chat_participants', {
  id: uuid('id').primaryKey().defaultRandom(),
  importId: uuid('import_id').references(() => chatImports.id, { onDelete: 'cascade' }).notNull(),
  // originalName: the name exactly as parsed from the chat file (never modified).
  originalName: varchar('original_name', { length: 255 }).notNull(),
  // senderKey: stable, normalized key used to match a message's sender to this participant.
  senderKey: varchar('sender_key', { length: 255 }).notNull(),
  // displayName: the resolved display name used for all generated content.
  // Priority: user-provided > original parsed name > safe generic label.
  // This is scoped to the import and MUST NOT be derived from relationship names.
  displayName: varchar('display_name', { length: 255 }).notNull(),
  normalizedName: varchar('normalized_name', { length: 255 }).notNull(),
  messageCount: integer('message_count').default(0).notNull(),
  firstMessageAt: timestamp('first_message_at'),
  lastMessageAt: timestamp('last_message_at'),
  // isCurrentUser: whether this participant is the uploader ("This is me").
  isCurrentUser: boolean('is_current_user').default(false).notNull(),
  // isSelected: whether this participant is included in a group story focus.
  isSelected: boolean('is_selected').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  importId: uuid('import_id').references(() => chatImports.id, { onDelete: 'cascade' }).notNull(),
    participantId: uuid('participant_id').references(() => chatParticipants.id, { onDelete: 'set null' }),
  senderName: varchar('sender_name', { length: 255 }).notNull(),
  messageText: text('message_text'),
  sentAt: timestamp('sent_at').notNull(),
  messageType: varchar('message_type', { length: 50 }).notNull(),
  mediaReference: varchar('media_reference', { length: 512 }),
  replyReference: varchar('reply_reference', { length: 512 }),
  metadata: jsonb('metadata').default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  importSentAtIdx: index('chat_messages_import_sent_at_idx').on(table.importId, table.sentAt),
}));

// ─── chat_media — source-of-truth repository for imported WhatsApp media ───
export const chatMedia = pgTable('chat_media', {
  id: uuid('id').primaryKey().defaultRandom(),
  importId: uuid('import_id').references(() => chatImports.id, { onDelete: 'cascade' }).notNull(),
  messageId: uuid('message_id').references(() => chatMessages.id, { onDelete: 'set null' }),
  // originalFilename: the filename exactly as it appeared in the ZIP export.
  originalFilename: varchar('original_filename', { length: 255 }).notNull(),
  // mediaType: categorized — 'image' | 'video' | 'audio' | 'document' | 'sticker' | 'other'
  mediaType: varchar('media_type', { length: 50 }).notNull(),
  mimeType: varchar('mime_type', { length: 100 }),
  // storageReference: path/key on the storage backend (local or R2)
  storageReference: varchar('storage_reference', { length: 512 }),
  sizeBytes: integer('size_bytes'),
  // processingStatus: 'PENDING' | 'PROCESSED' | 'FAILED'
  processingStatus: varchar('processing_status', { length: 50 }).default('PROCESSED').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  importIdx: index('chat_media_import_idx').on(table.importId),
  messageIdx: index('chat_media_message_idx').on(table.messageId),
  importMediaTypeIdx: index('chat_media_import_type_idx').on(table.importId, table.mediaType),
}));
