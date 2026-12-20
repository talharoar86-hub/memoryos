import { describe, it, expect } from 'vitest';
import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';
import {
  getCollectionSettings,
  updateCollectionSettings,
} from '../src/services/collaboration';

dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_TEST;

describe.skipIf(!url)('collection settings authorization e2e', () => {
  it('enforces owner-only mutation, member readability, DB persistence and historical integrity', async () => {
    const sql = postgres(url as string, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
      ssl: url!.includes('supabase') ? 'require' : undefined,
    });
    const ownerId = crypto.randomUUID();
    const memberId = crypto.randomUUID();
    const outsiderId = crypto.randomUUID();
    const stamp = Date.now();
    try {
      await sql`INSERT INTO users (id, clerk_user_id, email, name, role) VALUES
        (${ownerId}, ${'clerk_set_owner_' + stamp}, ${`setowner${stamp}@example.com`}, 'Settings Owner', 'USER'),
        (${memberId}, ${'clerk_set_member_' + stamp}, ${`setmember${stamp}@example.com`}, 'Settings Member', 'USER'),
        (${outsiderId}, ${'clerk_set_out_' + stamp}, ${`setout${stamp}@example.com`}, 'Settings Outsider', 'USER')`;

      const rel = await sql`INSERT INTO relationships (user1_id, status, partner_name, description) VALUES (${ownerId}, 'PENDING', 'Our Settings Story', 'original description') RETURNING id`;
      const collectionId = rel[0].id as string;

      await sql`INSERT INTO collection_members (collection_id, user_id, role, status, display_name) VALUES
        (${collectionId}, ${ownerId}, 'OWNER', 'ACTIVE', 'Settings Owner'),
        (${collectionId}, ${memberId}, 'MEMBER', 'ACTIVE', 'Settings Member')`;

      // Historical content created BEFORE any settings change must stay intact.
      const mem = await sql`INSERT INTO memories (owner_id, relationship_id, source, title, date, tags, quotes, metadata, visibility)
        VALUES (${ownerId}, ${collectionId}, 'MANUAL', 'Historical Memory', now(), '[]'::jsonb, '[]'::jsonb, '{}'::jsonb, 'SHARED')
        RETURNING id, title, source, source_import_id`;
      const memoryId = mem[0].id as string;
      const before = mem[0];

      // 1. Any active member can READ settings.
      const memberView = await getCollectionSettings(memberId, collectionId);
      expect(memberView.id).toBe(collectionId);
      expect(memberView.isOwner).toBe(false);
      expect(memberView.role).toBe('MEMBER');
      expect(memberView.settings.defaultVisibility).toBe('SHARED');

      // 2. A normal member CANNOT execute the owner-only mutation.
      await expect(
        updateCollectionSettings(memberId, collectionId, {
          title: 'Hijacked Title',
          settings: { defaultVisibility: 'PRIVATE' },
        }),
      ).rejects.toMatchObject({ statusCode: 403 });

      // 3. A non-member CANNOT even reach the settings (authorized server-side).
      await expect(
        getCollectionSettings(outsiderId, collectionId),
      ).rejects.toMatchObject({ statusCode: 403 });
      await expect(
        updateCollectionSettings(outsiderId, collectionId, { title: 'Outsider Write' }),
      ).rejects.toMatchObject({ statusCode: 403 });

      // 4. The owner CAN update; settings merge must preserve unrelated keys.
      const updated = await updateCollectionSettings(ownerId, collectionId, {
        settings: { defaultVisibility: 'PRIVATE' },
      });
      expect(updated.isOwner).toBe(true);
      expect(updated.settings.defaultVisibility).toBe('PRIVATE');

      // 5. Server-side persistence: re-read straight from the database.
      const persisted = await getCollectionSettings(ownerId, collectionId);
      expect(persisted.settings.defaultVisibility).toBe('PRIVATE');
      const dbRow = await sql`SELECT settings, updated_at FROM relationships WHERE id = ${collectionId}`;
      expect((dbRow[0].settings as any).defaultVisibility).toBe('PRIVATE');
      expect((dbRow[0].settings as any).allowMemberInvites).toBe(false); // merge preserved default
      expect((dbRow[0].settings as any).allowMemberStoryContributions).toBe(true);
      expect(dbRow[0].updated_at).toBeTruthy();

      // 6. Changing defaults did NOT rewrite historical content.
      const after = await sql`SELECT id, title, source, source_import_id, owner_id, relationship_id FROM memories WHERE id = ${memoryId}`;
      expect(after[0].title).toBe(before.title);
      expect(after[0].source).toBe(before.source);
      expect(after[0].source_import_id).toBeNull(); // manual memory invariant
      expect(after[0].relationship_id).toBe(collectionId); // collectionId === relationshipId invariant
      expect(after[0].owner_id).toBe(ownerId);

      // 7. Failed attempts by member/outsider wrote nothing.
      const notHijacked = await sql`SELECT partner_name, settings FROM relationships WHERE id = ${collectionId}`;
      expect(notHijacked[0].partner_name).toBe('Our Settings Story');
      expect((notHijacked[0].settings as any).defaultVisibility).toBe('PRIVATE');
    } finally {
      await sql`DELETE FROM users WHERE id IN (${ownerId}, ${memberId}, ${outsiderId})`;
      await sql.end({ timeout: 5 });
    }
  }, 60000);
});
