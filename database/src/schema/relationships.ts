import { pgTable, uuid, varchar, text, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { jsonbObject } from './jsonbObject';

export interface CollectionSettings {
  defaultVisibility?: 'SHARED' | 'PRIVATE';
  allowMemberInvites?: boolean;
  allowMemberStoryContributions?: boolean;
  allowMemberMediaUploads?: boolean;
  editorCanInvite?: boolean;
  contributorCanRequest?: boolean;
  contributorCanCreatePolls?: boolean;
  viewerCanComment?: boolean;
  viewerCanVote?: boolean;
  exportIncludeComments?: boolean;
  exportIncludeEvidence?: boolean;
  pendingTransfer?: { toUserId: string; fromUserId: string; requestedAt: string } | null;
  aiDirectives?: {
    toneOverride?: string;
    customPromptRules?: string[];
  };
  category?: 'couple' | 'family' | 'friends' | 'trips' | 'personal' | 'custom';
  categoryLabel?: string;
  [key: string]: unknown;
}

export const defaultCollectionSettings: CollectionSettings = {
  defaultVisibility: 'SHARED',
  allowMemberInvites: false,
  allowMemberStoryContributions: true,
  allowMemberMediaUploads: true,
  editorCanInvite: true,
  contributorCanRequest: false,
  contributorCanCreatePolls: false,
  viewerCanComment: false,
  viewerCanVote: false,
  exportIncludeComments: false,
  exportIncludeEvidence: false,
  aiDirectives: {},
};

const settingsJsonb = jsonbObject<CollectionSettings>();

export const relationships = pgTable('relationships', {
  id: uuid('id').primaryKey().defaultRandom(),
  user1Id: uuid('user1_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  user2Id: uuid('user2_id').references(() => users.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 50 }).default('PENDING').notNull(),
  partnerName: varchar('partner_name', { length: 255 }),
  description: text('description'),
  coverImageUrl: varchar('cover_image_url', { length: 512 }),
  anniversaryDate: timestamp('anniversary_date'),
  settings: settingsJsonb('settings').default(defaultCollectionSettings).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  user1Idx: index('relationships_user1_idx').on(table.user1Id),
  user2Idx: index('relationships_user2_idx').on(table.user2Id),
}));

