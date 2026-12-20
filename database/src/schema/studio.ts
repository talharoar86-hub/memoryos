import { pgTable, uuid, varchar, text, timestamp, jsonb, boolean, integer, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relationships } from './relationships';

export const studioThemes = pgTable('studio_themes', {
  id: varchar('id', { length: 100 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  previewUrl: varchar('preview_url', { length: 512 }),
  typography: jsonb('typography').notNull().default({}),
  colors: jsonb('colors').notNull().default({}),
  spacing: jsonb('spacing').notNull().default({}),
  effects: jsonb('effects').notNull().default({}),
  borderRadius: jsonb('border_radius').notNull().default({}),
  animation: jsonb('animation').notNull().default({}),
  config: jsonb('config').notNull().default({}),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  activeIdx: index('studio_themes_active_idx').on(table.isActive),
}));

export const studioTemplates = pgTable('studio_templates', {
  id: varchar('id', { length: 100 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  description: text('description'),
  category: varchar('category', { length: 50 }).notNull(),
  type: varchar('type', { length: 50 }).notNull(),
  thumbnailUrl: varchar('thumbnail_url', { length: 512 }),
  previewUrl: varchar('preview_url', { length: 512 }),
  themeId: varchar('theme_id', { length: 100 }).references(() => studioThemes.id),
  schemaVersion: integer('schema_version').default(1).notNull(),
  templateDefinition: jsonb('template_definition').notNull(),
  requiredFields: jsonb('required_fields').notNull().default([]),
  optionalFields: jsonb('optional_fields').notNull().default([]),
  sourceTypes: jsonb('source_types').notNull().default([]),
  isFree: boolean('is_free').default(true).notNull(),
  isPremium: boolean('is_premium').default(false).notNull(),
  price: integer('price'),
  currency: varchar('currency', { length: 3 }).default('USD'),
  discountPercent: integer('discount_percent').default(0),
  finalPrice: integer('final_price'),
  isNew: boolean('is_new').default(false).notNull(),
  isPopular: boolean('is_popular').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  categoryIdx: index('studio_templates_category_idx').on(table.category),
  activeIdx: index('studio_templates_active_idx').on(table.isActive),
  premiumIdx: index('studio_templates_premium_idx').on(table.isPremium),
  typeIdx: index('studio_templates_type_idx').on(table.type),
}));

export const studioCreations = pgTable('studio_creations', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }),
  templateId: varchar('template_id', { length: 100 }).references(() => studioTemplates.id, { onDelete: 'restrict' }).notNull(),
  themeId: varchar('theme_id', { length: 100 }).references(() => studioThemes.id, { onDelete: 'restrict' }),
  sourceType: varchar('source_type', { length: 50 }).notNull(),
  sourceId: varchar('source_id', { length: 100 }).notNull(),
  inputSnapshot: jsonb('input_snapshot').notNull(),
  outputType: varchar('output_type', { length: 50 }).default('IMAGE').notNull(),
  status: varchar('status', { length: 50 }).default('QUEUED').notNull(),
  outputUrl: varchar('output_url', { length: 512 }),
  thumbnailUrl: varchar('thumbnail_url', { length: 512 }),
  metadata: jsonb('metadata').notNull().default({}),
  errorCode: varchar('error_code', { length: 100 }),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('studio_creations_user_idx').on(table.userId),
  relationshipIdx: index('studio_creations_relationship_idx').on(table.relationshipId),
  statusIdx: index('studio_creations_status_idx').on(table.status),
  createdAtIdx: index('studio_creations_created_at_idx').on(table.createdAt),
}));

export const studioGenerationJobs = pgTable('studio_generation_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  creationId: uuid('creation_id').references(() => studioCreations.id, { onDelete: 'cascade' }).notNull(),
  status: varchar('status', { length: 50 }).default('QUEUED').notNull(),
  provider: varchar('provider', { length: 100 }),
  payload: jsonb('payload').notNull().default({}),
  result: jsonb('result'),
  errorCode: varchar('error_code', { length: 100 }),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  creationIdx: index('studio_generation_jobs_creation_idx').on(table.creationId),
  statusIdx: index('studio_generation_jobs_status_idx').on(table.status),
}));
