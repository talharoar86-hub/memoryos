import dotenv from 'dotenv';
import path from 'path';
import { eq, or } from 'drizzle-orm';
import { studioCreations, memories, memoryMedia } from '@memoryos/database/src/schema';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

let db: any;

async function main() {
  db = (await import('../src/lib/db')).db;
  // leftover test creations (status COMPLETED/FAILED/QUEUED but no real relationship)
  const creations = await db.select().from(studioCreations);
  const testCreations = creations.filter((c: any) => c.sourceId === 'talha-test' || (c.metadata && JSON.stringify(c.metadata).includes('verify')));
  // leftover temp photo memories (title copied from real memory but source MANUAL and owner has media we added)
  const mediaRows = await db.select().from(memoryMedia);
  console.log('TOTAL creations', creations.length, 'TOTAL memory_media', mediaRows.length);
  console.log('LEFTOVER test creations', testCreations.length);
  // show any creations with status not FINAL? just list statuses
  const byStatus: Record<string, number> = {};
  for (const c of creations) byStatus[c.status] = (byStatus[c.status] || 0) + 1;
  console.log('creations by status', JSON.stringify(byStatus));
  await (db as any).$client?.end?.();
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e); process.exit(2); });
