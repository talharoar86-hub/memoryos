import dotenv from 'dotenv';
import path from 'path';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';
import sharp from 'sharp';
import fs from 'fs';
import {
  studioTemplates,
  studioThemes,
  studioCreations,
  studioGenerationJobs,
  users,
  memories,
  memoryMedia,
} from '@memoryos/database/src/schema';
import { getTemplateById, getActiveThemes, mapSourceToTemplatePayload } from '@memoryos/studio-engine';
import { LocalStorageProvider } from '../../../packages/storage/src/local';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

// Mirror the worker's storage root: <repo>/temp/storage/studio
const STUDIO_STORAGE_DIR = path.join(process.cwd(), '..', 'temp', 'storage', 'studio');
const storage = new LocalStorageProvider(STUDIO_STORAGE_DIR);

const out: string[] = [];
let failed = false;
function rec(name: string, pass: boolean, detail = '') {
  out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!pass) failed = true;
}

const withTimeout = <T,>(p: Promise<T>, ms: number, label: string): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`timeout: ${label}`)), ms))]);

const STUDIO_ROOTS = [
  path.join(process.cwd(), 'temp', 'storage', 'studio'),
  path.join(process.cwd(), '..', 'temp', 'storage', 'studio'),
  path.join(process.cwd(), '..', '..', 'temp', 'storage', 'studio'),
  'D:\\Memoral\\temp\\storage\\studio',
];

function findFile(roots: string[], creationId: string, suffix: string): string | null {
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const stack = [root];
    while (stack.length) {
      const dir = stack.pop()!;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (p.includes(creationId) && e.name.endsWith(suffix)) return p;
      }
    }
  }
  return null;
}

let db: any;
let processGenerationJob: any;

async function makePhotoDataUri(): Promise<{ uri: string; len: number }> {
  const buf = await sharp({ create: { width: 12, height: 12, channels: 3, background: { r: 200, g: 80, b: 120 } } })
    .png()
    .toBuffer();
  return { uri: `data:image/png;base64,${buf.toString('base64')}`, len: buf.length };
}

async function findRealMemory() {
  const rows = await db.select().from(memories).limit(500);
  const withPhoto = rows.filter(
    (m: any) => m.title && m.date && Array.isArray(m.quotes) && m.quotes[0]?.text && Array.isArray(m.media) && m.media[0]?.url
  );
  rec('real-memory:with-photo-count', true, `${withPhoto.length}/${rows.length} memories have a photo`);
  return withPhoto[0] || rows.find((m: any) => m.title && m.date && Array.isArray(m.quotes) && m.quotes[0]?.text) || rows[0];
}

async function runOne(templateId: string, memory: any, user: any, themeId: string) {
  const template = getTemplateById(templateId)!;
  const inputSnapshot = mapSourceToTemplatePayload({
    templateId,
    sourceType: 'MEMORY',
    sourceId: memory.id,
    memory,
  });

  const creationId = crypto.randomUUID();
  const jobId = crypto.randomUUID();

  await db.insert(studioCreations).values({
    id: creationId,
    userId: user.id,
    relationshipId: memory.relationshipId || null,
    templateId,
    themeId,
    sourceType: 'MEMORY',
    sourceId: memory.id,
    inputSnapshot,
    outputType: 'IMAGE',
    status: 'QUEUED',
    metadata: { templateName: template.name, themeId },
  });

  await db.insert(studioGenerationJobs).values({
    id: jobId,
    creationId,
    status: 'QUEUED',
    provider: 'studio-engine',
    payload: { templateId, themeId, sourceType: 'MEMORY', sourceId: memory.id, inputSnapshot },
  });

  await withTimeout(processGenerationJob(creationId, jobId), 90000, `render ${templateId}`);

  const [creation] = await db.select().from(studioCreations).where(eq(studioCreations.id, creationId)).limit(1);
  const [job] = await db.select().from(studioGenerationJobs).where(eq(studioGenerationJobs.id, jobId)).limit(1);

  const okStatus = creation.status === 'COMPLETED' && job.status === 'COMPLETED';
  const hasUrls = !!creation.outputUrl && !!creation.thumbnailUrl;

  const outPath = findFile(STUDIO_ROOTS, creationId, '-output.png');
  const thumbPath = findFile(STUDIO_ROOTS, creationId, '-thumb.png');
  const size = outPath ? fs.statSync(outPath).size : 0;
  const thumbSize = thumbPath ? fs.statSync(thumbPath).size : 0;

  let pngOk = false;
  let dim = '';
  if (size > 0) {
    const meta = await sharp(fs.readFileSync(outPath)).metadata();
    pngOk = meta.format === 'png' && meta.width! > 0 && meta.height! > 0;
    dim = `${meta.width}x${meta.height}`;
  }

  rec(
    `db-e2e:${templateId}`,
    okStatus && hasUrls && size > 0 && thumbSize > 0 && pngOk,
    `status=${creation.status} job=${job.status} png=${size}B thumb=${thumbSize}B ${dim} owner=${creation.userId === user.id}`
  );

  return { creationId, jobId, outPath, thumbPath };
}

async function main() {
  const dbMod = await import('../src/lib/db');
  db = dbMod.db;
  const workerMod = await import('../src/studio/renderer-worker');
  processGenerationJob = workerMod.processGenerationJob;

  const memory = await findRealMemory();
  if (!memory) {
    rec('real-memory', false, 'no memory in DB');
    console.log(out.join('\n'));
    process.exit(1);
  }
  const [user] = await db.select().from(users).where(eq(users.id, memory.ownerId)).limit(1);
  rec('real-auth-user', !!user, user ? `clerkUserId=${user.clerkUserId}` : 'no user for memory owner');
  rec('real-memory', !!memory && !!memory.title, `title="${String(memory.title).slice(0, 40)}" hasPhoto=${!!(Array.isArray(memory.media) && memory.media[0]?.url)}`);

  const [tplRow] = await db.select().from(studioTemplates).where(eq(studioTemplates.id, 'minimal-love-poster')).limit(1);
  rec('template-db:minimal-love-poster', !!tplRow && tplRow.isActive && (tplRow.sourceTypes as string[]).includes('MEMORY'), `active=${tplRow?.isActive}`);
  const [themeRow] = await db.select().from(studioThemes).where(eq(studioThemes.id, (tplRow?.themeId as string) || 'minimal')).limit(1);
  rec('theme-db', !!themeRow && themeRow.isActive, themeRow?.id || 'none');

  const allUsers = await db.select({ id: users.id }).from(users).limit(10);
  rec('ownership:multi-user', allUsers.length >= 2, `${allUsers.length} users`);

  // Temporary photo-bearing memory (real text + local placeholder image) so photo-requiring
  // templates can be exercised end-to-end. Deleted at the end of the run.
  const { uri: photoUri } = await makePhotoDataUri();
  const photoMemoryId = crypto.randomUUID();
  await db.insert(memories).values({
    id: photoMemoryId,
    ownerId: user.id,
    relationshipId: memory.relationshipId || null,
    source: 'MANUAL',
    title: memory.title,
    description: memory.description || null,
    date: memory.date,
    location: memory.location || null,
    tags: Array.isArray(memory.tags) ? memory.tags : [],
    quotes: Array.isArray(memory.quotes) ? memory.quotes : [],
    metadata: memory.metadata || {},
    visibility: 'PRIVATE',
  } as any);
  await db.insert(memoryMedia).values({
    id: crypto.randomUUID(),
    memoryId: photoMemoryId,
    url: photoUri,
    mimeType: 'image/png',
    category: null,
    sizeBytes: photoUri.length,
  } as any);
  const photoMemory = (await db.select().from(memories).where(eq(memories.id, photoMemoryId)).limit(1))[0];

  const created: { creationId: string; jobId: string; outPath: string | null; thumbPath: string | null; memoryId?: string }[] = [];

  // First four renderers
  const plan: { id: string; mem: any }[] = [
    { id: 'minimal-love-poster', mem: photoMemory },
    { id: 'anniversary-card', mem: memory },
    { id: 'minimal-quote-wallpaper', mem: memory },
    { id: 'instagram-story', mem: photoMemory },
    { id: 'cinematic-anniversary', mem: photoMemory },
  ];

  for (const { id, mem } of plan) {
    try {
      const [t] = await db.select().from(studioTemplates).where(eq(studioTemplates.id, id)).limit(1);
      const themeId = (t?.themeId as string) || getActiveThemes()[0].id;
      const r = await runOne(id, mem, user, themeId);
      created.push({ ...r, memoryId: mem.id === photoMemoryId ? photoMemoryId : undefined });
    } catch (e: any) {
      rec(`db-e2e:${id}`, false, e?.message || String(e));
    }
  }

  // Task 15: Delete one creation, verify rows gone + memory intact
  try {
    const target = created[0];
    if (target) {
      if (target.outPath) fs.unlinkSync(target.outPath);
      if (target.thumbPath) fs.unlinkSync(target.thumbPath);
      await db.delete(studioGenerationJobs).where(eq(studioGenerationJobs.creationId, target.creationId));
      await db.delete(studioCreations).where(eq(studioCreations.id, target.creationId));

      const [c] = await db.select().from(studioCreations).where(eq(studioCreations.id, target.creationId)).limit(1);
      const [j] = await db.select().from(studioGenerationJobs).where(eq(studioGenerationJobs.id, target.creationId)).limit(1);
      const memAfter = await db.select().from(memories).where(eq(memories.id, memory.id)).limit(1);
      const fileGone = target.outPath ? !fs.existsSync(target.outPath) : true;
      rec('delete-creation', !c && !j && memAfter.length === 1 && fileGone, `creationGone=${!c} jobGone=${!j} memoryIntact=${memAfter.length === 1} fileGone=${fileGone}`);
      created.shift();
    } else {
      rec('delete-creation', false, 'no creation to delete');
    }
  } catch (e: any) {
    rec('delete-creation', false, e?.message || String(e));
  }

  // Cleanup remaining creations + the temporary photo memory
  for (const c of created) {
    if (c.outPath) fs.unlinkSync(c.outPath);
    if (c.thumbPath) fs.unlinkSync(c.thumbPath);
    await db.delete(studioGenerationJobs).where(eq(studioGenerationJobs.creationId, c.creationId)).catch(() => {});
    await db.delete(studioCreations).where(eq(studioCreations.id, c.creationId)).catch(() => {});
    if (c.memoryId) {
      await db.delete(memoryMedia).where(eq(memoryMedia.memoryId, c.memoryId)).catch(() => {});
      await db.delete(memories).where(eq(memories.id, c.memoryId)).catch(() => {});
    }
  }
  // ensure the temp photo memory is removed even if unused
  await db.delete(memoryMedia).where(eq(memoryMedia.memoryId, photoMemoryId)).catch(() => {});
  await db.delete(memories).where(eq(memories.id, photoMemoryId)).catch(() => {});

  console.log('\n=== STUDIO REAL-DB E2E ===');
  console.log(out.join('\n'));
  console.log(`\n${failed ? 'SOME CHECKS FAILED' : 'ALL REAL-DB CHECKS PASSED'}`);
  try { await (db as any).$client?.end?.(); } catch {}
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('HARNESS ERROR', e);
  process.exit(2);
});
