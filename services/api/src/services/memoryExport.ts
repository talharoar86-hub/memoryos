import path from 'path';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { createStorageProvider } from '@memoryos/storage';
import { memories, memoryExports } from '@memoryos/database/src/schema';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { canAccessMemory } from './collaboration';
import {
  canDownloadExport,
  exportCreateDecision,
  exportEntitlements,
  parseExportTier,
  presentExportJob,
  type ExportTier,
} from './memoryDetailContract';

const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: path.join(__dirname, '../../../../temp/storage/media'),
});

type MemoryRow = typeof memories.$inferSelect;

function escapeXml(value: string): string {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jobView(row: typeof memoryExports.$inferSelect) {
  return presentExportJob({
    id: row.id,
    status: row.status,
    progress: row.progress,
    tier: row.tier,
    storageKey: row.storageKey,
    errorCode: row.errorCode,
  });
}

export function listExportEntitlements() {
  return exportEntitlements();
}

export async function createExportJob(userId: string, memory: MemoryRow, body: Record<string, unknown>) {
  let tier: ExportTier;
  try {
    tier = parseExportTier(body.tier);
  } catch (err) {
    throw new AppError(400, (err as Error).message, 'VALIDATION_ERROR');
  }
  if (body.format != null && body.format !== 'image') {
    throw new AppError(400, 'Only image export is available', 'VALIDATION_ERROR');
  }
  const decision = exportCreateDecision(tier);
  if (!decision.create) {
    throw new AppError(403, 'Premium export is not available', 'PREMIUM_EXPORT_NOT_AVAILABLE', {
      available: false,
      reason: decision.reason,
      tier: decision.tier,
    });
  }
  const inserted = await db.insert(memoryExports).values({
    memoryId: memory.id,
    userId,
    tier: decision.tier,
    format: decision.format,
    status: decision.status,
    progress: decision.progress,
    updatedAt: new Date(),
  }).returning();
  enqueueExport(inserted[0].id);
  return jobView(inserted[0]);
}

export function enqueueExport(jobId: string) {
  setTimeout(() => {
    void processExport(jobId);
  }, 0);
}

async function processExport(jobId: string) {
  const claimed = await db.update(memoryExports).set({
    status: 'processing',
    progress: 25,
    updatedAt: new Date(),
  }).where(and(eq(memoryExports.id, jobId), eq(memoryExports.status, 'queued'))).returning();
  const job = claimed[0];
  if (!job) return;
  try {
    const mem = await db.select().from(memories).where(eq(memories.id, job.memoryId)).limit(1);
    if (!mem.length || mem[0].deletedAt) throw new Error('missing');
    const title = escapeXml(mem[0].title.slice(0, 80));
    const story = escapeXml((mem[0].description || '').slice(0, 280));
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960">
  <rect width="720" height="960" fill="#FFF9F7"/>
  <text x="48" y="120" fill="#3B1F38" font-size="40" font-family="Georgia, serif">${title}</text>
  <text x="48" y="180" fill="#524C42" font-size="22" font-family="Georgia, serif">${story}</text>
  <circle cx="56" cy="900" r="6" fill="#E89AAE"/>
  <text x="72" y="906" fill="#3B1F38" font-size="16" font-family="Georgia, serif">MemoryOS</text>
</svg>`;
    await db.update(memoryExports).set({ progress: 70, updatedAt: new Date() }).where(eq(memoryExports.id, jobId));
    const png = await sharp(Buffer.from(svg)).png({ quality: 70 }).toBuffer();
    const key = `exports/${job.userId}/${job.id}.png`;
    await storageProvider.upload({
      filename: 'memory.png',
      mimeType: 'image/png',
      size: png.length,
      buffer: png,
    }, key);
    await db.update(memoryExports).set({
      status: 'ready',
      progress: 100,
      storageKey: key,
      updatedAt: new Date(),
    }).where(eq(memoryExports.id, jobId));
  } catch {
    await db.update(memoryExports).set({
      status: 'failed',
      errorCode: 'EXPORT_FAILED',
      updatedAt: new Date(),
    }).where(eq(memoryExports.id, jobId));
  }
}

export async function readExportJob(userId: string, jobId: string) {
  const rows = await db.select().from(memoryExports).where(eq(memoryExports.id, jobId)).limit(1);
  if (!rows.length) throw new AppError(404, 'Export not found', 'NOT_FOUND');
  const job = rows[0];
  const mem = await db.select().from(memories).where(eq(memories.id, job.memoryId)).limit(1);
  if (!mem.length || mem[0].deletedAt || !(await canAccessMemory(userId, mem[0])) || job.userId !== userId) {
    throw new AppError(404, 'Export not found', 'NOT_FOUND');
  }
  if (job.status === 'processing' && Date.now() - job.updatedAt.getTime() > 2 * 60 * 1000) {
    const failed = await db.update(memoryExports).set({
      status: 'failed',
      errorCode: 'EXPORT_FAILED',
      updatedAt: new Date(),
    }).where(eq(memoryExports.id, jobId)).returning();
    return jobView(failed[0]);
  }
  return jobView(job);
}

export async function readExportFile(userId: string, jobId: string) {
  const rows = await db.select().from(memoryExports).where(eq(memoryExports.id, jobId)).limit(1);
  const job = rows[0];
  if (!job) throw new AppError(404, 'Export not found', 'NOT_FOUND');
  const mem = await db.select().from(memories).where(eq(memories.id, job.memoryId)).limit(1);
  const memoryAccessible = mem.length > 0 && !mem[0].deletedAt && await canAccessMemory(userId, mem[0]);
  if (!canDownloadExport({
    jobUserId: job.userId,
    requesterId: userId,
    status: job.status,
    storageKey: job.storageKey,
    memoryAccessible,
  }) || !job.storageKey) {
    throw new AppError(404, 'Export not found', 'NOT_FOUND');
  }
  const buf = await storageProvider.retrieve(job.storageKey);
  if (!buf) throw new AppError(404, 'Export file not found', 'NOT_FOUND');
  return buf;
}
