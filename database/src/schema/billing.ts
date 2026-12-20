import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relationships } from './relationships';

export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  relationshipId: uuid('relationship_id').references(() => relationships.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  status: varchar('status', { length: 50 }).notNull(), // 'active', 'canceled', 'incomplete', 'past_due'
  stripeSubscriptionId: varchar('stripe_subscription_id', { length: 255 }).unique(),
  planId: varchar('plan_id', { length: 100 }).notNull(), // 'free' | 'premium'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
