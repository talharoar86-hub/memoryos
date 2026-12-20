import { pgTable, uuid, varchar, text, timestamp, integer, jsonb } from 'drizzle-orm/pg-core';
import { relationships } from './relationships';
import { users } from './users';
import { chatImports } from './chat';

export const stories = pgTable('stories', {
  id: uuid('id').primaryKey().defaultRandom(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  coverImageUrl: varchar('cover_image_url', { length: 512 }),
  themeId: varchar('theme_id', { length: 100 }),
  sourceImportId: uuid('source_import_id').references(() => chatImports.id, { onDelete: 'set null' }),
  // participantSnapshot: immutable copy of the import's participant identity
  // mapping (originalName -> displayName, isCurrentUser, isSelected) captured at
  // story generation time. Prevents future renames from altering generated content.
  participantSnapshot: jsonb('participant_snapshot').default('{}').notNull(),
  // Honest generation status: GENERATING | READY | PARTIAL | FAILED.
  status: varchar('status', { length: 50 }).default('READY').notNull(),
  // Version lineage within a collection/import scope. V1, V2, ... Previous
  // versions are never destroyed; each regeneration increments this.
  version: integer('version').default(1).notNull(),
  // Generation metadata: source memory ids used, counts, ai provider/prompt
  // versions, and any per-chapter failures. Used for traceability + regeneration diff.
  generationMetadata: jsonb('generation_metadata').default('{}').notNull(),
  subtitle: text('subtitle'),
  // Tone and shape used by AI assist. The published reader does not expose these as controls.
  style: varchar('style', { length: 20 }).default('personal').notNull(),
  length: varchar('length', { length: 20 }).default('medium').notNull(),
  narrativePerspective: varchar('narrative_perspective', { length: 20 }).default('neutral').notNull(),
  ending: jsonb('ending').default({}).notNull(),
  // CURRENT is what readers see. DRAFT is private editing. VERSION is history. ARCHIVED is hidden.
  publication: varchar('publication', { length: 20 }).default('CURRENT').notNull(),
  lineageId: uuid('lineage_id'),
  basedOnId: uuid('based_on_id'),
  coverMediaId: varchar('cover_media_id', { length: 128 }),
  coverStorageKey: varchar('cover_storage_key', { length: 512 }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  archivedAt: timestamp('archived_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chapters = pgTable('chapters', {
  id: uuid('id').primaryKey().defaultRandom(),
  storyId: uuid('story_id').references(() => stories.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  // description: legacy short blurb (kept for back-compat). New reader uses narrative.
  description: text('description'),
  // summary: short chapter intro / setup line.
  summary: text('summary'),
  // narrative: the full multi-paragraph, source-grounded chapter prose (paragraphs
  // separated by blank lines). This is the real "story", not a one-line summary.
  narrative: text('narrative'),
  memoryIds: jsonb('memory_ids').default('[]').notNull(), // string[] of source Memory IDs
  mediaIds: jsonb('media_ids').default('[]').notNull(), // string[] of real media ids in this chapter's memories
  perspectiveIds: jsonb('perspective_ids').default('[]').notNull(), // string[] of visible perspective ids
  heroMediaId: varchar('hero_media_id', { length: 128 }),
  // photo | video | none. none means the chapter opens on the title, with no hero.
  heroKind: varchar('hero_kind', { length: 20 }).default('photo').notNull(),
  orderIndex: integer('order_index').notNull(),
});
