import dotenv from 'dotenv';
import path from 'path';
import { eq, inArray } from 'drizzle-orm';
import { studioCreations, studioGenerationJobs, memories, memoryMedia } from '@memoryos/database/src/schema';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

let db: any;
async function main() {
  db = (await import('../src/lib/db')).db;

  const creationIds = [
    '29267b9f-b33f-4672-befd-4e5baa227497',
    '66787883-27be-467c-a93b-f98cbb625135',
    'f3edfd59-0720-40a5-8c3a-f7ef69005333',
    'b7abd773-6595-4971-89cc-d78664a20b43',
    'e204142a-f247-426d-9c5f-4f2a61df5a60',
    'd1d82925-c13c-4130-9801-9a6b46cbb123',
    'df1d3033-2e80-4741-807b-2a5ed5f3fbed',
    'd2341f1c-1db6-4949-8fdf-7489d219b78d',
    '612f4dd3-4f22-4ec5-aae1-efe4efa110b1',
    '497963bd-e90d-42af-b46d-1b7347c60e92',
  ];
  // orphan photo memories created by crashed runs (NOT the real memory)
  const orphanMemories = ['4cce6b8d-453e-45a2-b684-083c60996484', '73abf925-4445-490c-92ee-b11d2b58bde0'];

  await db.delete(studioGenerationJobs).where(inArray(studioGenerationJobs.creationId, creationIds));
  await db.delete(studioCreations).where(inArray(studioCreations.id, creationIds));
  await db.delete(memoryMedia).where(inArray(memoryMedia.memoryId, orphanMemories));
  await db.delete(memories).where(inArray(memories.id, orphanMemories));

  const remaining = await db.select().from(studioCreations);
  console.log('remaining creations', remaining.length);
  const mem = await db.select().from(memories).where(eq(memories.id, 'b0289dee-951e-475d-a057-1e281f55a7dd')).limit(1);
  console.log('real memory intact', mem.length === 1, mem[0]?.title);
  await (db as any).$client?.end?.();
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e); process.exit(2); });
