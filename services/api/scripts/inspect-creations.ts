import dotenv from 'dotenv';
import path from 'path';
import { studioCreations } from '@memoryos/database/src/schema';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

let db: any;
async function main() {
  db = (await import('../src/lib/db')).db;
  const rows = await db.select().from(studioCreations);
  for (const c of rows) {
    console.log(JSON.stringify({ id: c.id, userId: c.userId, tpl: c.templateId, src: c.sourceId, status: c.status, createdAt: String(c.createdAt) }));
  }
  await (db as any).$client?.end?.();
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e); process.exit(2); });
