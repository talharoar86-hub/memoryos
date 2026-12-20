import { sql } from 'drizzle-orm';
import { pgTable, uuid, varchar, text, timestamp, jsonb, index, uniqueIndex, integer, boolean, check } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relationships } from './relationships';
import { memories } from './memories';
import { stories, chapters } from './stories';

export const collectionMembers = pgTable('collection_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  role: varchar('role', { length: 50 }).default('CONTRIBUTOR').notNull(),
  status: varchar('status', { length: 50 }).default('INVITED').notNull(),
  displayName: varchar('display_name', { length: 255 }),
  avatarUrl: varchar('avatar_url', { length: 512 }),
  permissions: jsonb('permissions').default('{}').notNull(),
  muteRoutine: boolean('mute_routine').default(false).notNull(),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  collectionIdx: index('collection_members_collection_idx').on(table.collectionId),
  userIdx: index('collection_members_user_idx').on(table.userId),
  collectionUserIdx: uniqueIndex('collection_members_collection_user_idx').on(table.collectionId, table.userId),
  roleCheck: check('collection_members_role_check', sql`${table.role} IN ('OWNER', 'EDITOR', 'CONTRIBUTOR', 'VIEWER')`),
}));

export const collectionInvites = pgTable('collection_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  inviterUserId: uuid('inviter_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  token: varchar('token', { length: 128 }).notNull(),
  tokenHash: varchar('token_hash', { length: 128 }),
  role: varchar('role', { length: 50 }).default('CONTRIBUTOR').notNull(),
  note: text('note'),
  inviteeUserId: uuid('invitee_user_id').references(() => users.id, { onDelete: 'set null' }),
  status: varchar('status', { length: 50 }).default('PENDING').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  acceptedByUserId: uuid('accepted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  acceptedAt: timestamp('accepted_at'),
  declinedAt: timestamp('declined_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  tokenIdx: uniqueIndex('collection_invites_token_idx').on(table.token),
  collectionIdx: index('collection_invites_collection_idx').on(table.collectionId),
  statusIdx: index('collection_invites_status_idx').on(table.status),
  roleCheck: check('collection_invites_role_check', sql`${table.role} IN ('OWNER', 'EDITOR', 'CONTRIBUTOR', 'VIEWER')`),
}));

export const memoryPerspectives = pgTable('memory_perspectives', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  body: text('body').notNull(),
  visibility: varchar('visibility', { length: 50 }).default('SHARED').notNull(),
  status: varchar('status', { length: 50 }).default('ACTIVE').notNull(),
  version: integer('version').default(1).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('memory_perspectives_memory_idx').on(table.memoryId),
  userIdx: index('memory_perspectives_user_idx').on(table.userId),
  memoryUserIdx: index('memory_perspectives_memory_user_lookup_idx').on(table.memoryId, table.userId),
}));

export const activityEvents = pgTable('activity_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  eventType: varchar('event_type', { length: 80 }).notNull(),
  entityType: varchar('entity_type', { length: 80 }).notNull(),
  entityId: uuid('entity_id'),
  metadata: jsonb('metadata').default('{}').notNull(),
  idempotencyKey: varchar('idempotency_key', { length: 160 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  collectionIdx: index('activity_events_collection_idx').on(table.collectionId),
  idempotencyIdx: uniqueIndex('activity_events_idempotency_idx').on(table.idempotencyKey),
  actorIdx: index('activity_events_actor_idx').on(table.actorUserId),
  createdIdx: index('activity_events_created_idx').on(table.createdAt),
}));

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  recipientUserId: uuid('recipient_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  type: varchar('type', { length: 80 }).notNull(),
  entityType: varchar('entity_type', { length: 80 }).notNull(),
  entityId: uuid('entity_id'),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }),
  preview: varchar('preview', { length: 180 }),
  dedupeKey: varchar('dedupe_key', { length: 160 }),
  anchor: varchar('anchor', { length: 80 }),
  readAt: timestamp('read_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  recipientIdx: index('notifications_recipient_idx').on(table.recipientUserId),
  readIdx: index('notifications_read_idx').on(table.readAt),
  createdIdx: index('notifications_created_idx').on(table.createdAt),
}));

export const memoryQuestions = pgTable('memory_questions', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  prompt: text('prompt').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at'),
}, (table) => ({
  memoryIdx: index('memory_questions_memory_idx').on(table.memoryId),
}));

export const memoryQuestionAnswers = pgTable('memory_question_answers', {
  id: uuid('id').primaryKey().defaultRandom(),
  questionId: uuid('question_id').references(() => memoryQuestions.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  answer: text('answer').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  questionIdx: index('memory_question_answers_question_idx').on(table.questionId),
  userIdx: index('memory_question_answers_user_idx').on(table.userId),
  questionUserIdx: uniqueIndex('memory_question_answers_question_user_idx').on(table.questionId, table.userId),
}));

export const userAddedMedia = pgTable('user_added_media', {
  id: uuid('id').primaryKey().defaultRandom(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'cascade' }).notNull(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'set null' }),
  addedByUserId: uuid('added_by_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  perspectiveId: uuid('perspective_id').references(() => memoryPerspectives.id, { onDelete: 'set null' }),
  storageKey: varchar('storage_key', { length: 512 }).notNull(),
  url: varchar('url', { length: 1024 }).notNull(),
  mimeType: varchar('mime_type', { length: 100 }).notNull(),
  category: varchar('category', { length: 50 }),
  sizeBytes: integer('size_bytes'),
  source: varchar('source', { length: 50 }).default('USER_ADDED').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  memoryIdx: index('user_added_media_memory_idx').on(table.memoryId),
  collectionIdx: index('user_added_media_collection_idx').on(table.collectionId),
}));

// ---------------------------------------------------------------------------
// STORY COLLABORATION (distinct from Memory Collaboration / memory_perspectives).
//
// A Story Contribution is "something a member wants added/emphasized in this
// Story/Chapter" — NOT "my side of a specific Memory" (that stays in
// memory_perspectives). Chapter-level, collection-scoped, shared/private, with
// optional link to a source memory and optional own media. Additive only.
// ---------------------------------------------------------------------------
export const storyContributions = pgTable('story_contributions', {
  id: uuid('id').primaryKey().defaultRandom(),
  storyId: uuid('story_id').references(() => stories.id, { onDelete: 'cascade' }).notNull(),
  // Chapter this contribution is attached to. Nullable to allow story-level
  // contributions; the MVP UI always attaches to a chapter.
  chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
  // Denormalized collection scope (collectionId === relationshipId) for fast,
  // safe isolation checks.
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  // TEXT | NOTE | MEDIA
  type: varchar('type', { length: 20 }).default('TEXT').notNull(),
  content: text('content'),
  visibility: varchar('visibility', { length: 20 }).default('SHARED').notNull(), // SHARED | PRIVATE
  status: varchar('status', { length: 20 }).default('ACTIVE').notNull(), // ACTIVE | DELETED
  // Optional relation to a source memory. This does NOT make it a memory
  // perspective — it only records relatedness. Must belong to the same collection.
  sourceMemoryId: uuid('source_memory_id').references(() => memories.id, { onDelete: 'set null' }),
  // Story-level user-added media (provenance = STORY_CONTRIBUTION). Never
  // converted into chat_media; stored under the author's ownership.
  mediaUrl: varchar('media_url', { length: 1024 }),
  mediaStorageKey: varchar('media_storage_key', { length: 512 }),
  mediaMimeType: varchar('media_mime_type', { length: 100 }),
  mediaCategory: varchar('media_category', { length: 50 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  storyIdx: index('story_contributions_story_idx').on(table.storyId),
  chapterIdx: index('story_contributions_chapter_idx').on(table.chapterId),
  userIdx: index('story_contributions_user_idx').on(table.userId),
  collectionIdx: index('story_contributions_collection_idx').on(table.collectionId),
}));

export const comments = pgTable('comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  parentType: varchar('parent_type', { length: 20 }).notNull(),
  parentId: uuid('parent_id').notNull(),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  body: text('body').notNull(),
  parentCommentId: uuid('parent_comment_id'),
  state: varchar('state', { length: 20 }).default('ACTIVE').notNull(),
  clientKey: varchar('client_key', { length: 80 }),
  mentionIds: uuid('mention_ids').array().notNull().default(sql`'{}'::uuid[]`),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  parentIdx: index('comments_parent_idx').on(table.parentType, table.parentId),
  authorIdx: index('comments_author_idx').on(table.authorId),
  clientIdx: uniqueIndex('comments_author_client_idx').on(table.authorId, table.clientKey),
}));

export const reactions = pgTable('reactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  targetType: varchar('target_type', { length: 20 }).notNull(),
  targetId: uuid('target_id').notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  reaction: varchar('reaction', { length: 20 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  targetUserIdx: uniqueIndex('reactions_target_user_idx').on(table.targetType, table.targetId, table.userId),
  targetIdx: index('reactions_target_idx').on(table.targetType, table.targetId),
}));

export const contributionRequests = pgTable('contribution_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  memoryId: uuid('memory_id').references(() => memories.id, { onDelete: 'set null' }),
  requesterId: uuid('requester_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  recipientId: uuid('recipient_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  prompt: text('prompt').notNull(),
  message: text('message'),
  dueAt: timestamp('due_at'),
  status: varchar('status', { length: 20 }).default('PENDING').notNull(),
  completedContributionId: uuid('completed_contribution_id'),
  remindedAt: timestamp('reminded_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  recipientIdx: index('contribution_requests_recipient_idx').on(table.recipientId, table.status),
  collectionIdx: index('contribution_requests_collection_idx').on(table.collectionId),
}));

export const storySuggestions = pgTable('story_suggestions', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  storyId: uuid('story_id').references(() => stories.id, { onDelete: 'cascade' }).notNull(),
  chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
  proposerId: uuid('proposer_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  suggestionType: varchar('suggestion_type', { length: 40 }).notNull(),
  payload: jsonb('payload').default('{}').notNull(),
  baseVersion: integer('base_version').default(1).notNull(),
  status: varchar('status', { length: 20 }).default('PENDING').notNull(),
  reviewerId: uuid('reviewer_id').references(() => users.id, { onDelete: 'set null' }),
  reason: text('reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  decidedAt: timestamp('decided_at'),
}, (table) => ({
  storyIdx: index('story_suggestions_story_idx').on(table.storyId, table.status),
  collectionIdx: index('story_suggestions_collection_idx').on(table.collectionId),
}));

export const storyVersions = pgTable('story_versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  storyId: uuid('story_id').references(() => stories.id, { onDelete: 'cascade' }).notNull(),
  version: integer('version').notNull(),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  summary: text('summary').notNull(),
  snapshot: jsonb('snapshot').default('{}').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  storyIdx: index('story_versions_story_idx').on(table.storyId),
  storyVersionIdx: uniqueIndex('story_versions_story_version_idx').on(table.storyId, table.version),
}));

export const polls = pgTable('polls', {
  id: uuid('id').primaryKey().defaultRandom(),
  collectionId: uuid('collection_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  targetType: varchar('target_type', { length: 20 }).notNull(),
  targetId: uuid('target_id'),
  creatorId: uuid('creator_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  question: text('question').notNull(),
  state: varchar('state', { length: 20 }).default('OPEN').notNull(),
  closesAt: timestamp('closes_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  collectionIdx: index('polls_collection_idx').on(table.collectionId, table.state),
}));

export const pollOptions = pgTable('poll_options', {
  id: uuid('id').primaryKey().defaultRandom(),
  pollId: uuid('poll_id').references(() => polls.id, { onDelete: 'cascade' }).notNull(),
  label: varchar('label', { length: 200 }).notNull(),
  orderIndex: integer('order_index').notNull(),
}, (table) => ({
  pollIdx: index('poll_options_poll_idx').on(table.pollId),
}));

export const votes = pgTable('votes', {
  id: uuid('id').primaryKey().defaultRandom(),
  pollId: uuid('poll_id').references(() => polls.id, { onDelete: 'cascade' }).notNull(),
  optionId: uuid('option_id').references(() => pollOptions.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  pollUserIdx: uniqueIndex('votes_poll_user_idx').on(table.pollId, table.userId),
}));
