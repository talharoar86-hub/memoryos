import dotenv from 'dotenv';
import path from 'path';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';
import fs from 'fs';
import { studioCreations, studioGenerationJobs, users, memories } from '@memoryos/database/src/schema';
import { getTemplateById, getActiveThemes, mapSourceToTemplatePayload } from '@memoryos/studio-engine';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

let db: any;
let processGenerationJob: any;

async function main() {
  db = (await import('../src/lib/db')).db;
  processGenerationJob = (await import('../src/studio/renderer-worker')).processGenerationJob;

  const mem = (await db.select().from(memories).limit(300)).find(
    (m: any) => m.title && m.date && Array.isArray(m.quotes) && m.quotes[0]?.text
  );
  const [user] = await db.select().from(users).where(eq(users.id, mem.ownerId)).limit(1);

  const id = 'anniversary-card';
  const tpl = getTemplateById(id)!;
  const themeId = (tpl.themeId as string) || getActiveThemes()[0].id;
  const payload = mapSourceToTemplatePayload({ templateId: id, sourceType: 'MEMORY', sourceId: mem.id, memory: mem });
  const creationId = crypto.randomUUID();
  const jobId = crypto.randomUUID();
  await db.insert(studioCreations).values({ id: creationId, userId: user.id, relationshipId: mem.relationshipId || null, templateId: id, themeId, sourceType: 'MEMORY', sourceId: mem.id, inputSnapshot: payload, outputType: 'IMAGE', status: 'QUEUED', metadata: {} });
  await db.insert(studioGenerationJobs).values({ id: jobId, creationId, status: 'QUEUED', provider: 'studio-engine', payload: { templateId: id, themeId, sourceType: 'MEMORY', sourceId: mem.id, inputSnapshot: payload } });

  await processGenerationJob(creationId, jobId);

  const [c] = await db.select().from(studioCreations).where(eq(studioCreations.id, creationId)).limit(1);
  console.log('STATUS', c.status, 'outputUrl', c.outputUrl, 'meta', JSON.stringify(c.metadata));
  const key = (c.outputUrl || '').replace('/api/studio/output/', '');
  const abs = path.join(process.cwd(), '..', 'temp', 'storage', 'studio', key);
  console.log('ABS', abs, 'exists', fs.existsSync(abs));
  if (fs.existsSync(abs)) {
    const buf = fs.readFileSync(abs);
    console.log('SIZE', buf.length, 'HEX', buf.slice(0, 16).toString('hex'));
  }
  // cleanup
  await db.delete(studioGenerationJobs).where(eq(studioGenerationJobs.creationId, creationId));
  await db.delete(studioCreations).where(eq(studioCreations.id, creationId));
  if (fs.existsSync(abs)) fs.unlinkSync(abs);
  await (db as any).$client?.end?.();
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e); process.exit(2); });
