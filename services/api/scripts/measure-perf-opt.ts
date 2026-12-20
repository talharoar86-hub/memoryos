import dotenv from 'dotenv';
import path from 'path';
import postgres from 'postgres';

dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  const url = process.env.DATABASE_URL as string;
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    ssl: url.includes('supabase') ? 'require' : undefined,
  });

  const indexes = await sql`
    SELECT indexname, tablename
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN (
        'relationships_user1_idx',
        'relationships_user2_idx',
        'memories_relationship_updated_at_idx',
        'chat_imports_relationship_idx',
        'chat_messages_import_sent_at_idx'
      )
    ORDER BY tablename, indexname
  `;
  console.log('INDEXES', JSON.stringify(indexes, null, 2));

  const collectionId = '1b193721-074a-4bfe-afde-5aa9f9e8e9e1';
  const rel = await sql`SELECT user1_id FROM relationships WHERE id = ${collectionId} LIMIT 1`;
  const userId = rel[0]?.user1_id as string | undefined;
  console.log('MEASURE_USER', userId);

  const imports = await sql`SELECT id FROM chat_imports WHERE relationship_id = ${collectionId}`;
  const importIds = imports.map((r) => r.id);
  if (importIds.length) {
    const now = new Date();
    const y = now.getFullYear() - 1;
    const month = now.getMonth();
    const day = now.getDate();
    const start = new Date(y, month, day, 0, 0, 0, 0);
    const end = new Date(y, month, day + 1, 0, 0, 0, 0);
    const explain = await sql.unsafe(
      `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
       SELECT DATE(sent_at) AS day, COUNT(*)::int AS n
       FROM chat_messages
       WHERE import_id = ANY($1::uuid[])
         AND sent_at >= $2 AND sent_at < $3
       GROUP BY DATE(sent_at)
       ORDER BY day DESC
       LIMIT 5`,
      [importIds, start, end],
    );
    console.log('EXPLAIN_OTD');
    for (const row of explain) {
      console.log(Object.values(row)[0]);
    }
  }

  await sql.end({ timeout: 5 });

  if (!userId) return;

  const { getHomeDashboard, listCollectionsForUser, getCollectionOverview } = await import('../src/services/collaboration');

  async function time(label: string, fn: () => Promise<unknown>) {
    const times: number[] = [];
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now();
      const result = await fn();
      const ms = Date.now() - t0;
      times.push(ms);
      const keys = result && typeof result === 'object' ? Object.keys(result as object) : [];
      console.log(`${label} run${i + 1}=${ms}ms keys=${keys.join(',')}`);
    }
    const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
    console.log(`${label} fastest=${Math.min(...times)} avg=${avg} slowest=${Math.max(...times)}`);
  }

  await time('home', () => getHomeDashboard(userId));
  await time('collections', () => listCollectionsForUser(userId));
  await time('collection_detail', () => getCollectionOverview(userId, collectionId));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
