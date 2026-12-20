import { describe, it, expect } from 'vitest';
import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';
import { eq } from 'drizzle-orm';
import { chatMessages } from '@memoryos/database/src/schema';
import { db } from '../src/lib/db';
import { insertChatMessagesBatched } from '../src/services/importPersistence';

dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_TEST;

describe.skipIf(!url)('import batched message persistence', () => {
  async function persistCount(count: number) {
    const sql = postgres(url as string, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
      ssl: url!.includes('supabase') ? 'require' : undefined,
    });
    const stamp = Date.now();
    const ownerId = crypto.randomUUID();
    const importId = crypto.randomUUID();
    try {
      await sql`INSERT INTO users (id, clerk_user_id, email, name, role) VALUES
        (${ownerId}, ${'clerk_imp_' + stamp + '_' + count}, ${`imp${stamp}${count}@example.com`}, 'Importer', 'USER')`;
      const rel = await sql`INSERT INTO relationships (user1_id, status, partner_name) VALUES (${ownerId}, 'PENDING', 'Import Batch') RETURNING id`;
      const collectionId = rel[0].id as string;
      await sql`INSERT INTO chat_imports (id, user_id, relationship_id, original_filename, file_type, file_size, status)
        VALUES (${importId}, ${ownerId}, ${collectionId}, 'batch.txt', 'TXT', 1, 'PARSING')`;

      const base = new Date('2024-01-01T00:00:00Z').getTime();
      const rows = Array.from({ length: count }, (_, i) => ({
        id: crypto.randomUUID(),
        importId,
        senderName: i % 2 === 0 ? 'Ada' : 'Ben',
        messageText: `msg ${i}`,
        sentAt: new Date(base + i * 1000),
        messageType: 'text',
        mediaReference: i === 0 ? 'photo.jpg' : null,
        replyReference: null,
        metadata: {},
      }));

      await insertChatMessagesBatched(rows, 500);
      const first = await sql`SELECT count(*)::int AS n FROM chat_messages WHERE import_id = ${importId}`;
      expect(first[0].n).toBe(count);
      const ordered = await sql`SELECT message_text FROM chat_messages WHERE import_id = ${importId} ORDER BY sent_at ASC LIMIT 3`;
      expect(ordered.map((r) => r.message_text)).toEqual(['msg 0', 'msg 1', 'msg 2']);
      const withMedia = await sql`SELECT media_reference FROM chat_messages WHERE import_id = ${importId} AND media_reference IS NOT NULL`;
      expect(withMedia[0].media_reference).toBe('photo.jpg');

      await db.delete(chatMessages).where(eq(chatMessages.importId, importId));
      await insertChatMessagesBatched(rows, 500);
      const retry = await sql`SELECT count(*)::int AS n FROM chat_messages WHERE import_id = ${importId}`;
      expect(retry[0].n).toBe(count);
    } finally {
      await sql`DELETE FROM users WHERE id = ${ownerId}`;
      await sql.end({ timeout: 5 });
    }
  }

  it('persists 1000 messages in batches and does not duplicate on retry', async () => {
    await persistCount(1000);
  }, 120000);

  it('persists 5000 messages in batches and does not duplicate on retry', async () => {
    await persistCount(5000);
  }, 180000);
});
