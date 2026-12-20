import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { db } from '../lib/db';
import { studioCreations, studioGenerationJobs, studioTemplates, studioThemes, memories, stories, wrapped, memoryMedia } from '@memoryos/database/src/schema';
import { eq, and } from 'drizzle-orm';
import { StudioRenderer, type StudioTemplate, type StudioTheme } from '@memoryos/studio-engine';
import { createStorageProvider, type UploadedFile } from '@memoryos/storage';
import { mapSourceToTemplatePayload, validateRequiredFields } from '@memoryos/studio-engine';
import { extractParticipantSnapshot } from '../services/identity';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/studio');

if (!fs.existsSync(STUDIO_STORAGE_DIR)) {
  fs.mkdirSync(STUDIO_STORAGE_DIR, { recursive: true });
}

const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: STUDIO_STORAGE_DIR,
});
const renderer = new StudioRenderer();

function toStudioTemplate(row: typeof studioTemplates.$inferSelect): StudioTemplate {
  return {
    ...row,
    templateId: row.id,
    category: row.category as StudioTemplate['category'],
    type: row.type as StudioTemplate['type'],
    templateDefinition: (row.templateDefinition as Record<string, any>) || {},
    requiredFields: (row.requiredFields as string[]) || [],
    optionalFields: (row.optionalFields as string[]) || [],
    sourceTypes: (row.sourceTypes as StudioTemplate['sourceTypes']) || [],
    currency: row.currency || 'USD',
    discountPercent: row.discountPercent ?? 0,
    createdAt: row.createdAt ?? new Date(),
    updatedAt: row.updatedAt ?? new Date(),
  };
}

function toStudioTheme(row: typeof studioThemes.$inferSelect): StudioTheme {
  return {
    ...row,
    colors: (row.colors as Record<string, any>) || {},
    typography: (row.typography as Record<string, any>) || {},
    spacing: (row.spacing as Record<string, any>) || {},
    borderRadius: (row.borderRadius as Record<string, any>) || {},
    effects: (row.effects as Record<string, any>) || {},
    animation: (row.animation as Record<string, any>) || {},
    config: (row.config as Record<string, any>) || {},
    createdAt: row.createdAt ?? new Date(),
    updatedAt: row.updatedAt ?? new Date(),
  };
}

export async function processGenerationJob(creationId: string, jobId: string): Promise<void> {
  const [creation] = await db.select().from(studioCreations).where(eq(studioCreations.id, creationId)).limit(1);
  if (!creation) {
    throw new Error(`Creation ${creationId} not found`);
  }

  await db.update(studioGenerationJobs).set({ status: 'PROCESSING', startedAt: new Date() }).where(eq(studioGenerationJobs.id, jobId));
  await db.update(studioCreations).set({ status: 'PROCESSING' }).where(eq(studioCreations.id, creationId));

  try {
    const [templateRow] = await db.select().from(studioTemplates).where(eq(studioTemplates.id, creation.templateId)).limit(1);
    if (!templateRow) {
      throw new Error(`Template ${creation.templateId} not found`);
    }

    if (!creation.themeId) {
      throw new Error('Theme not selected for creation');
    }

    const [themeRow] = await db.select().from(studioThemes).where(eq(studioThemes.id, creation.themeId)).limit(1);
    if (!themeRow) {
      throw new Error(`Theme ${creation.themeId} not found`);
    }

    const template = toStudioTemplate(templateRow);
    const theme = toStudioTheme(themeRow);

    let sourceData: any = null;
    switch (creation.sourceType) {
      case 'MEMORY': {
        const [memory] = await db.select().from(memories).where(eq(memories.id, creation.sourceId)).limit(1);
        if (!memory) throw new Error(`Memory ${creation.sourceId} not found`);
        const mediaRows = await db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, memory.id));
        sourceData = {
          ...memory,
          media: mediaRows.map((m) => ({
            id: m.id,
            url: m.url,
            mimeType: m.mimeType,
            category: m.category,
            sizeBytes: m.sizeBytes ?? null,
            createdAt: m.createdAt ? (m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt) : new Date().toISOString(),
          })),
        };
        break;
      }
      case 'STORY': {
        const [story] = await db.select().from(stories).where(eq(stories.id, creation.sourceId)).limit(1);
        if (!story) throw new Error(`Story ${creation.sourceId} not found`);
        sourceData = story;
        break;
      }
      case 'WRAPPED': {
        const [w] = await db.select().from(wrapped).where(eq(wrapped.id, creation.sourceId)).limit(1);
        if (!w) throw new Error(`Wrapped ${creation.sourceId} not found`);
        sourceData = w;
        break;
      }
      default:
        sourceData = {};
    }

    const payload = mapSourceToTemplatePayload({
      templateId: creation.templateId,
      sourceType: creation.sourceType as any,
      sourceId: creation.sourceId,
      memory: creation.sourceType === 'MEMORY' ? sourceData : undefined,
      story: creation.sourceType === 'STORY' ? sourceData : undefined,
      wrapped: creation.sourceType === 'WRAPPED' ? sourceData : undefined,
    });

    // Surface the source's immutable participant identity snapshot to the
    // renderer so any person name resolves through the canonical chat mapping.
    const sourceSnapshot = extractParticipantSnapshot(creation.sourceType as any, sourceData);
    if (sourceSnapshot) {
      (payload as Record<string, any>).participantSnapshot = sourceSnapshot;
    }

    const validation = validateRequiredFields(payload, template);
    if (!validation.valid) {
      throw new Error(`Missing required fields: ${validation.missing.join(', ')}`);
    }

    const imageAssets: Record<string, string> = {};
    const heroImage = payload.heroImage as string | undefined;
    if (heroImage && heroImage.startsWith('http')) {
      try {
        const response = await fetch(heroImage);
        if (response.ok) {
          const buffer = Buffer.from(await response.arrayBuffer());
          imageAssets.heroImage = `data:${response.headers.get('content-type') || 'image/jpeg'};base64,${buffer.toString('base64')}`;
        }
      } catch {
        // ignore fetch errors, renderer will show placeholder
      }
    } else if (heroImage && heroImage.startsWith('data:')) {
      imageAssets.heroImage = heroImage;
    }

    const result = renderer.renderImage(template, theme, payload, imageAssets);

    const pngBuffer = await sharp(Buffer.from(result.svg))
      .png()
      .toBuffer();

    const thumbnailBuffer = await sharp(pngBuffer)
      .resize(400, 500, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();

    const userId = creation.userId;
    const timestamp = Date.now();
    const outputKey = `${userId}/${creationId}/${timestamp}-output.png`;
    const thumbnailKey = `${userId}/${creationId}/${timestamp}-thumb.png`;

    const outputFile: UploadedFile = {
      filename: `creation-${creationId}.png`,
      mimeType: 'image/png',
      size: pngBuffer.length,
      buffer: pngBuffer,
    };

    const thumbnailFile: UploadedFile = {
      filename: `creation-${creationId}-thumb.png`,
      mimeType: 'image/png',
      size: thumbnailBuffer.length,
      buffer: thumbnailBuffer,
    };

    const [outputObj] = await Promise.all([
      storageProvider.upload(outputFile, outputKey),
      storageProvider.upload(thumbnailFile, thumbnailKey),
    ]);

    const baseUrl = process.env.STUDIO_OUTPUT_URL || '/api/studio/output';
    const outputUrl = `${baseUrl}/${outputKey}`;
    const thumbnailUrl = `${baseUrl}/${thumbnailKey}`;

    const existingMetadata = (creation.metadata as Record<string, any>) || {};
    await db.update(studioCreations).set({
      status: 'COMPLETED',
      outputUrl,
      thumbnailUrl,
      outputType: 'IMAGE',
      metadata: {
        ...existingMetadata,
        rendererKey: template.templateId,
        width: result.width,
        height: result.height,
      },
    }).where(eq(studioCreations.id, creationId));

    await db.update(studioGenerationJobs).set({
      status: 'COMPLETED',
      result: {
        outputUrl,
        thumbnailUrl,
        width: result.width,
        height: result.height,
        size: pngBuffer.length,
      },
      completedAt: new Date(),
    }).where(eq(studioGenerationJobs.id, jobId));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorCode = error instanceof Error ? error.message.slice(0, 100) : 'RENDER_ERROR';

    await db.update(studioCreations).set({
      status: 'FAILED',
      errorCode,
      errorMessage,
    }).where(eq(studioCreations.id, creationId));

    await db.update(studioGenerationJobs).set({
      status: 'FAILED',
      errorCode,
      errorMessage,
      completedAt: new Date(),
    }).where(eq(studioGenerationJobs.id, jobId));

    throw error;
  }
}
