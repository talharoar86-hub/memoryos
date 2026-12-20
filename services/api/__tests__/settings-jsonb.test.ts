import { describe, it, expect } from 'vitest';
import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';
import { eq } from 'drizzle-orm';
import { db } from '../src/lib/db';
import { relationships } from '@memoryos/database/src/schema';

dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_TEST;

/**
 * Regression guard for the collection-settings data model.
 *
 * drizzle-orm 0.30's built-in jsonb column double-encodes writes through
 * postgres.js, storing a jsonb STRING instead of an object. The settings
 * columns now use a custom jsonbObject type; this test proves at the raw
 * storage level that a drizzle write lands as a real jsonb object and that
 * object keys survive a round-trip.
 */
describe.skipIf(!url)('settings jsonb storage (regression)', () => {
  it('stores drizzle .set() settings as a real jsonb object, not a string', async () => {
    const raw = postgres(url as string, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
      ssl: url!.includes('supabase') ? 'require' : undefined,
    });
    const ownerId = crypto.randomUUID();
    try {
      const stamp = Date.now();
      await raw`INSERT INTO users (id, clerk_user_id, email, name, role) VALUES (${ownerId}, ${'clerk_setjson_' + stamp}, ${`setjson${stamp}@example.com`}, 'Settings Jsonb', 'USER')`;
      const rel = await raw`INSERT INTO relationships (user1_id, status, partner_name) VALUES (${ownerId}, 'PENDING', 'Settings Jsonb') RETURNING id`;
      const collectionId = rel[0].id as string;

      await db
        .update(relationships)
        .set({ settings: { defaultVisibility: 'PRIVATE', aiDirectives: {} } })
        .where(eq(relationships.id, collectionId));

      const row = await raw`SELECT jsonb_typeof(settings) AS jt, settings::text AS raw FROM relationships WHERE id = ${collectionId}`;
      expect(row[0].jt).toBe('object');
      const parsed = JSON.parse(String(row[0].raw));
      expect(parsed.defaultVisibility).toBe('PRIVATE');
      expect(parsed.aiDirectives).toEqual({});
    } finally {
      await raw`DELETE FROM users WHERE id = ${ownerId}`;
      await raw.end({ timeout: 5 });
    }
  }, 60000);
});
