import { describe, it, expect } from 'vitest';
import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';
import {
  assertCollectionAccess,
  getCollectionOverview,
  getHomeDashboard,
  getOnThisDayForVerifiedCollection,
  listCollectionsForUser,
} from '../src/services/collaboration';

dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_TEST;

describe.skipIf(!url)('collaboration real-data e2e', () => {
  it('persists membership, perspective, activity, and notification', async () => {
    const sql = postgres(url as string, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
      ssl: url!.includes('supabase') ? 'require' : undefined,
    });
    try {
      const ownerId = crypto.randomUUID();
      const memberId = crypto.randomUUID();
      const outsiderId = crypto.randomUUID();
      const stamp = Date.now();

      await sql`INSERT INTO users (id, clerk_user_id, email, name, role) VALUES
        (${ownerId}, ${'clerk_owner_' + stamp}, ${`owner${stamp}@example.com`}, 'Owner A', 'USER'),
        (${memberId}, ${'clerk_member_' + stamp}, ${`member${stamp}@example.com`}, 'Member B', 'USER'),
        (${outsiderId}, ${'clerk_out_' + stamp}, ${`out${stamp}@example.com`}, 'Outsider C', 'USER')`;

      const rel = await sql`INSERT INTO relationships (user1_id, status, partner_name) VALUES (${ownerId}, 'PENDING', 'Our Story') RETURNING id`;
      const collectionId = rel[0].id as string;

      await sql`INSERT INTO collection_members (collection_id, user_id, role, status, display_name) VALUES
        (${collectionId}, ${ownerId}, 'OWNER', 'ACTIVE', 'Owner A')`;

      const token = `tok_${stamp}_${crypto.randomUUID().replace(/-/g, '')}`;
      const expires = new Date(Date.now() + 86400000);
      await sql`INSERT INTO collection_invites (collection_id, inviter_user_id, token, status, expires_at) VALUES
        (${collectionId}, ${ownerId}, ${token}, 'PENDING', ${expires})`;

      await sql`INSERT INTO collection_members (collection_id, user_id, role, status, display_name) VALUES
        (${collectionId}, ${memberId}, 'MEMBER', 'ACTIVE', 'Member B')`;
      await sql`UPDATE collection_invites SET status = 'ACCEPTED', accepted_by_user_id = ${memberId}, accepted_at = now() WHERE token = ${token}`;

      const mem = await sql`INSERT INTO memories (owner_id, relationship_id, source, title, date, tags, quotes, metadata, visibility)
        VALUES (${ownerId}, ${collectionId}, 'MANUAL', ${'Our First Trip'}, now(), '[]'::jsonb, '[]'::jsonb, '{}'::jsonb, 'SHARED')
        RETURNING id`;
      const memoryId = mem[0].id as string;

      await sql`INSERT INTO memory_perspectives (memory_id, user_id, body, visibility) VALUES
        (${memoryId}, ${memberId}, ${'I was actually more nervous than excited'}, 'SHARED'),
        (${memoryId}, ${ownerId}, ${'private note'}, 'PRIVATE')`;

      await sql`INSERT INTO activity_events (collection_id, actor_user_id, event_type, entity_type, entity_id)
        VALUES (${collectionId}, ${memberId}, 'PERSPECTIVE_ADDED', 'MEMORY', ${memoryId})`;
      await sql`INSERT INTO notifications (recipient_user_id, actor_user_id, type, entity_type, entity_id, collection_id)
        VALUES (${ownerId}, ${memberId}, 'PERSPECTIVE_ADDED', 'MEMORY', ${memoryId}, ${collectionId})`;

      const members = await sql`SELECT user_id, role, status FROM collection_members WHERE collection_id = ${collectionId} AND status = 'ACTIVE'`;
      expect(members.length).toBe(2);

      const visibleToMember = await sql`SELECT body, visibility FROM memory_perspectives WHERE memory_id = ${memoryId} AND (visibility = 'SHARED' OR user_id = ${memberId})`;
      expect(visibleToMember.some((r) => r.body === 'private note')).toBe(false);
      expect(visibleToMember.some((r) => String(r.body).includes('nervous'))).toBe(true);

      const outsiderAccess = await sql`SELECT 1 FROM collection_members WHERE collection_id = ${collectionId} AND user_id = ${outsiderId} AND status = 'ACTIVE'`;
      expect(outsiderAccess.length).toBe(0);

      const activity = await sql`SELECT event_type FROM activity_events WHERE collection_id = ${collectionId}`;
      expect(activity.some((r) => r.event_type === 'PERSPECTIVE_ADDED')).toBe(true);

      const notes = await sql`SELECT type FROM notifications WHERE recipient_user_id = ${ownerId}`;
      expect(notes.length).toBeGreaterThan(0);

      const expiredToken = 'exp_' + token;
      await sql`INSERT INTO collection_invites (collection_id, inviter_user_id, token, status, expires_at) VALUES
        (${collectionId}, ${ownerId}, ${expiredToken}, 'PENDING', now() - interval '1 day')`;
      const expired = await sql`SELECT (expires_at < now()) AS is_expired FROM collection_invites WHERE token = ${expiredToken}`;
      expect(Boolean(expired[0].is_expired)).toBe(true);
    } finally {
      await sql.end({ timeout: 5 });
    }
  }, 30000);

  it('owner can load home/collections/detail; outsider is rejected', async () => {
    const sql = postgres(url as string, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
      ssl: url!.includes('supabase') ? 'require' : undefined,
    });
    const stamp = Date.now();
    const ownerId = crypto.randomUUID();
    const outsiderId = crypto.randomUUID();
    try {
      await sql`INSERT INTO users (id, clerk_user_id, email, name, role) VALUES
        (${ownerId}, ${'clerk_p3_owner_' + stamp}, ${`p3o${stamp}@example.com`}, 'Owner P3', 'USER'),
        (${outsiderId}, ${'clerk_p3_out_' + stamp}, ${`p3x${stamp}@example.com`}, 'Outsider P3', 'USER')`;
      const rel = await sql`INSERT INTO relationships (user1_id, status, partner_name) VALUES (${ownerId}, 'PENDING', 'Perf Collection') RETURNING id`;
      const collectionId = rel[0].id as string;
      await sql`INSERT INTO collection_members (collection_id, user_id, role, status, display_name) VALUES
        (${collectionId}, ${ownerId}, 'OWNER', 'ACTIVE', 'Owner P3')`;
      await sql`INSERT INTO memories (owner_id, relationship_id, source, title, date, tags, quotes, metadata, visibility)
        VALUES (${ownerId}, ${collectionId}, 'MANUAL', ${'Perf Memory'}, now(), '[]'::jsonb, '[]'::jsonb, '{}'::jsonb, 'SHARED')`;

      const overview = await getCollectionOverview(ownerId, collectionId);
      expect(overview.id).toBe(collectionId);
      expect(overview.memoryCount).toBeGreaterThanOrEqual(1);
      expect(overview.recentMemories.length).toBeGreaterThanOrEqual(1);
      expect(overview.onThisDay).toBeUndefined();

      const collections = await listCollectionsForUser(ownerId);
      expect(collections.some((c) => c.id === collectionId)).toBe(true);
      expect(collections[0]).toHaveProperty('memoryCount');
      expect(collections[0]).not.toHaveProperty('quotes');

      const home = await getHomeDashboard(ownerId);
      expect(home.collectionCount).toBeGreaterThanOrEqual(1);
      expect(home.collections.length).toBeGreaterThanOrEqual(1);

      await expect(assertCollectionAccess(outsiderId, collectionId)).rejects.toMatchObject({ statusCode: 403 });
    } finally {
      await sql`DELETE FROM users WHERE id IN (${ownerId}, ${outsiderId})`;
      await sql.end({ timeout: 5 });
    }
  }, 60000);

  it('On This Day keeps calendar-day matches after the range rewrite', async () => {
    const sql = postgres(url as string, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
      ssl: url!.includes('supabase') ? 'require' : undefined,
    });
    const stamp = Date.now();
    const ownerId = crypto.randomUUID();
    const importId = crypto.randomUUID();
    const now = new Date();
    const prior = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 15, 0, 0);
    try {
      await sql`INSERT INTO users (id, clerk_user_id, email, name, role) VALUES
        (${ownerId}, ${'clerk_otd_' + stamp}, ${`otd${stamp}@example.com`}, 'OTD', 'USER')`;
      const rel = await sql`INSERT INTO relationships (user1_id, status, partner_name) VALUES (${ownerId}, 'PENDING', 'OTD') RETURNING id`;
      const collectionId = rel[0].id as string;
      await sql`INSERT INTO collection_members (collection_id, user_id, role, status, display_name) VALUES
        (${collectionId}, ${ownerId}, 'OWNER', 'ACTIVE', 'OTD')`;
      await sql`INSERT INTO memories (owner_id, relationship_id, source, title, date, tags, quotes, metadata, visibility)
        VALUES (${ownerId}, ${collectionId}, 'MANUAL', ${'Same Day Last Year'}, ${prior}, '[]'::jsonb, '[]'::jsonb, '{}'::jsonb, 'SHARED')`;
      await sql`INSERT INTO chat_imports (id, user_id, relationship_id, original_filename, file_type, file_size, status)
        VALUES (${importId}, ${ownerId}, ${collectionId}, 'chat.txt', 'TXT', 1, 'READY')`;
      await sql`INSERT INTO chat_messages (import_id, sender_name, message_text, sent_at, message_type)
        VALUES (${importId}, 'Ada', 'hello on this day', ${prior}, 'text')`;

      const result = await getOnThisDayForVerifiedCollection(collectionId, now);
      expect(result.memories.some((m) => m.title === 'Same Day Last Year')).toBe(true);
      expect(result.conversationDays.some((d) => Number(d.messageCount) >= 1)).toBe(true);
      expect(result.hasContent).toBe(true);
    } finally {
      await sql`DELETE FROM users WHERE id = ${ownerId}`;
      await sql.end({ timeout: 5 });
    }
  }, 60000);
});
