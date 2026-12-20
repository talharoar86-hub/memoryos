import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { jsonbObject } from './jsonbObject';

export interface UserPreferences {
  theme?: 'system' | 'light' | 'dark';
  dateFormat?: string;
  emailWeeklyDigest?: boolean;
  emailActivity?: boolean;
  inAppNotifications?: boolean;
  defaultCollectionId?: string | null;
  defaultMemoryVisibility?: 'SHARED' | 'PRIVATE';
  defaultMemberPermission?: 'CONTRIBUTOR' | 'VIEWER' | 'ADMIN';
  defaultSharing?: 'INVITE_ONLY' | 'LINK_SHARING' | 'PUBLIC';
  aiTone?: 'warm' | 'nostalgic' | 'concise' | 'poetic';
  autoSuggestMemories?: boolean;
  [key: string]: unknown;
}

export const defaultUserPreferences: UserPreferences = {
  theme: 'system',
  dateFormat: 'MMM D, YYYY',
  emailWeeklyDigest: true,
  emailActivity: true,
  inAppNotifications: true,
  defaultCollectionId: null,
  defaultMemoryVisibility: 'SHARED',
  defaultMemberPermission: 'CONTRIBUTOR',
  defaultSharing: 'INVITE_ONLY',
  aiTone: 'warm',
  autoSuggestMemories: true,
};

const preferencesJsonb = jsonbObject<UserPreferences>();

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  clerkUserId: varchar('clerk_user_id', { length: 255 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 255 }),
  avatarUrl: varchar('avatar_url', { length: 512 }),
  bio: text('bio'),
  role: varchar('role', { length: 50 }).default('USER').notNull(),
  preferences: preferencesJsonb('preferences').default(defaultUserPreferences).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

