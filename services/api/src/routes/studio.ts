import { FastifyInstance } from 'fastify';
import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import {
  studioTemplates,
  studioThemes,
  studioCreations,
  studioGenerationJobs,
  users,
  memories,
  stories,
  wrapped,
  memoryMedia,
} from '@memoryos/database/src/schema';
import {
  getTemplateById,
  getActiveThemes,
  mapSourceToTemplatePayload,
  validateTemplateSourceCompatibility,
  validateRequiredFields,
} from '@memoryos/studio-engine';
import { extractParticipantSnapshot } from '../services/identity';
import { StudioGenerateRequestSchema, StudioCreationStatusSchema, StudioJobStatusSchema } from '@memoryos/schemas';
import { processGenerationJob } from '../studio/renderer-worker';
import { resolveStudioOutputPath, studioOutputDecision } from '../services/studioAccess';
import { assertCollectionAccess } from '../services/collaboration';
import { canAddPerspective } from '../services/collaborationRules';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/studio');

function mapDbTemplateToApi(row: typeof studioTemplates.$inferSelect): any {
  return {
    templateId: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: row.category,
    type: row.type,
    thumbnailUrl: row.thumbnailUrl,
    previewUrl: row.previewUrl,
    themeId: row.themeId,
    schemaVersion: row.schemaVersion,
    templateDefinition: row.templateDefinition,
    requiredFields: row.requiredFields,
    optionalFields: row.optionalFields,
    sourceTypes: row.sourceTypes,
    isFree: row.isFree,
    isPremium: row.isPremium,
    price: row.price,
    currency: row.currency,
    discountPercent: row.discountPercent,
    finalPrice: row.finalPrice,
    isNew: row.isNew,
    isPopular: row.isPopular,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapDbThemeToApi(row: typeof studioThemes.$inferSelect): any {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    previewUrl: row.previewUrl,
    typography: row.typography,
    colors: row.colors,
    spacing: row.spacing,
    effects: row.effects,
    borderRadius: row.borderRadius,
    animation: row.animation,
    config: row.config,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function readStudioOutput(storageRoot: string, key: string): { contentType: string; buffer: Buffer } | null {
  const fullPath = resolveStudioOutputPath(storageRoot, key);
  if (!fullPath || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return null;
  }
  const ext = path.extname(fullPath).toLowerCase();
  const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.svg' ? 'image/svg+xml' : 'application/octet-stream';
  const buffer = fs.readFileSync(fullPath);
  return { contentType, buffer };
}

function decodeStudioKey(raw: string): string {
  let key = raw;
  for (let i = 0; i < 3; i += 1) {
    try {
      const decoded = decodeURIComponent(key);
      if (decoded === key) break;
      key = decoded;
    } catch {
      throw new AppError(400, 'Invalid studio file path', 'VALIDATION_ERROR');
    }
  }
  return key;
}

async function loadMemoryWithMedia(id: string): Promise<any | null> {
  const [mem] = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
  if (!mem) return null;
  const mediaRows = await db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, mem.id));
  return {
    ...mem,
    media: mediaRows.map((m) => ({
      id: m.id,
      url: m.url,
      mimeType: m.mimeType,
      category: m.category,
      sizeBytes: m.sizeBytes ?? null,
      createdAt: m.createdAt ? (m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt) : new Date().toISOString(),
    })),
  };
}

export async function studioRoutes(fastify: FastifyInstance, options: { storageRoot?: string } = {}) {
  const storageRoot = options.storageRoot ?? STUDIO_STORAGE_DIR;
  fastify.get('/api/studio/templates', async (request: AuthenticatedRequest, reply) => {
    const query = request.query as Record<string, string | undefined>;

    const whereClauses = [eq(studioTemplates.isActive, true)];

    if (query.category && query.category !== 'All') {
      const category = query.category.toUpperCase();
      whereClauses.push(eq(studioTemplates.category, category));
    }

    if (query.type) {
      const type = query.type.toUpperCase();
      whereClauses.push(eq(studioTemplates.type, type));
    }

    if (query.premium === 'true') {
      whereClauses.push(eq(studioTemplates.isPremium, true));
    } else if (query.premium === 'false') {
      whereClauses.push(eq(studioTemplates.isPremium, false));
    }

    if (query.free === 'true') {
      whereClauses.push(eq(studioTemplates.isFree, true));
    }

    if (query.theme) {
      whereClauses.push(eq(studioTemplates.themeId, query.theme));
    }

    let templates = await db.select().from(studioTemplates).where(and(...whereClauses));

    if (query.search) {
      const searchLower = query.search.toLowerCase();
      templates = templates.filter(
        (t) =>
          t.name.toLowerCase().includes(searchLower) ||
          (t.description && t.description.toLowerCase().includes(searchLower))
      );
    }

    const sort = query.sort || 'sortOrder';
    const sortDir = query.sortDir === 'desc' ? 'desc' : 'asc';

    templates.sort((a, b) => {
      switch (sort) {
        case 'name':
          return sortDir === 'desc' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name);
        case 'createdAt':
          return sortDir === 'desc'
            ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'sortOrder':
        default:
          return sortDir === 'desc' ? b.sortOrder - a.sortOrder : a.sortOrder - b.sortOrder;
      }
    });

    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(query.limit || '20', 10) || 20));
    const start = (page - 1) * limit;
    const paginated = templates.slice(start, start + limit).map(mapDbTemplateToApi);

    return reply.send({
      data: paginated,
      meta: {
        total: templates.length,
        page,
        limit,
      },
    });
  });

  fastify.get('/api/studio/templates/:id', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const [template] = await db.select().from(studioTemplates).where(eq(studioTemplates.id, id)).limit(1);

    if (!template || !template.isActive) {
      throw new AppError(404, 'Template not found', 'NOT_FOUND');
    }

    return reply.send(mapDbTemplateToApi(template));
  });

  fastify.get('/api/studio/themes', async (_request: AuthenticatedRequest, reply) => {
    const themes = await db.select().from(studioThemes).where(eq(studioThemes.isActive, true));
    return reply.send({
      data: themes.map(mapDbThemeToApi),
      meta: { total: themes.length },
    });
  });

  fastify.get('/api/studio/themes/:id', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const [theme] = await db.select().from(studioThemes).where(eq(studioThemes.id, id)).limit(1);

    if (!theme || !theme.isActive) {
      throw new AppError(404, 'Theme not found', 'NOT_FOUND');
    }

    return reply.send(mapDbThemeToApi(theme));
  });

  fastify.get('/api/studio/categories', async (_request: AuthenticatedRequest, reply) => {
    const templates = await db.select({ category: studioTemplates.category }).from(studioTemplates).where(eq(studioTemplates.isActive, true));
    const categories = [...new Set(templates.map((t) => t.category))].sort();
    return reply.send({
      data: ['All', ...categories],
      meta: { total: categories.length + 1 },
    });
  });

  fastify.get('/api/studio/output/*', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const url = (request.url as string).split('?')[0].replace(/^\/api\/studio\/output\//, '');
    const key = decodeStudioKey(url);
    if (!resolveStudioOutputPath(storageRoot, key)) {
      throw new AppError(400, 'Invalid studio file path', 'VALIDATION_ERROR');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      throw new AppError(404, 'User not found', 'NOT_FOUND');
    }

    let creation = await db.select().from(studioCreations).where(eq(studioCreations.outputUrl, `/api/studio/output/${key}`)).limit(1);
    if (creation.length === 0) {
      creation = await db.select().from(studioCreations).where(eq(studioCreations.thumbnailUrl, `/api/studio/output/${key}`)).limit(1);
    }

    const decision = studioOutputDecision(creation[0], userResult[0].id);
    if (decision === 'missing') {
      throw new AppError(404, 'File not found', 'NOT_FOUND');
    }
    if (decision === 'forbidden') {
      throw new AppError(403, 'You do not have access to this file', 'FORBIDDEN');
    }

    const file = readStudioOutput(storageRoot, key);
    if (!file) {
      throw new AppError(404, 'File not found', 'NOT_FOUND');
    }

    return reply.header('Content-Type', file.contentType).send(file.buffer);
  });

  fastify.get('/api/studio/creations', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      return reply.send({ data: [], meta: { total: 0 } });
    }

    const query = request.query as Record<string, string | undefined>;
    const whereClauses = [eq(studioCreations.userId, userResult[0].id)];

    if (query.status) {
      const status = StudioCreationStatusSchema.parse(query.status);
      whereClauses.push(eq(studioCreations.status, status));
    }

    if (query.relationshipId) {
      whereClauses.push(eq(studioCreations.relationshipId, query.relationshipId));
    }

    const creations = await db
      .select()
      .from(studioCreations)
      .where(and(...whereClauses))
      .orderBy(desc(studioCreations.createdAt));

    return reply.send({
      data: creations,
      meta: { total: creations.length },
    });
  });

  fastify.get('/api/studio/creations/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const creation = await db.select().from(studioCreations).where(eq(studioCreations.id, id)).limit(1);

    if (creation.length === 0) {
      throw new AppError(404, 'Creation not found', 'NOT_FOUND');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0 || creation[0].userId !== userResult[0].id) {
      throw new AppError(403, 'You do not have access to this creation', 'FORBIDDEN');
    }

    return reply.send(creation[0]);
  });

  fastify.post('/api/studio/generate', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const body = request.body as Record<string, any>;
    const validated = StudioGenerateRequestSchema.parse(body);

    const template = getTemplateById(validated.templateId);
    if (!template) {
      throw new AppError(404, 'Template not found', 'NOT_FOUND');
    }

    if (!template.isActive) {
      throw new AppError(409, 'Template is not available', 'TEMPLATE_INACTIVE');
    }

    const { studioRenderer, RENDERER_NOT_AVAILABLE } = await import('@memoryos/studio-engine');
    if (!studioRenderer.supportsTemplate(validated.templateId)) {
      throw new AppError(422, `Renderer not available yet for template: ${validated.templateId}`, RENDERER_NOT_AVAILABLE);
    }

    if (!validateTemplateSourceCompatibility(template, validated.sourceType)) {
      throw new AppError(422, `Template does not support source type: ${validated.sourceType}`, 'UNSUPPORTED_SOURCE_TYPE');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      throw new AppError(404, 'User not found', 'NOT_FOUND');
    }

    let sourceData: any = null;
    switch (validated.sourceType) {
      case 'MEMORY': {
        const memory = await db.select().from(memories).where(eq(memories.id, validated.sourceId)).limit(1);
        if (memory.length === 0) {
          throw new AppError(404, 'Memory not found', 'NOT_FOUND');
        }
        if (memory[0].ownerId !== userResult[0].id) {
          throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
        }
        if (memory[0].relationshipId) {
          await assertCollectionAccess(userResult[0].id, memory[0].relationshipId);
        }
        sourceData = await loadMemoryWithMedia(validated.sourceId);
        break;
      }
      case 'STORY': {
        const story = await db.select().from(stories).where(eq(stories.id, validated.sourceId)).limit(1);
        if (story.length === 0) {
          throw new AppError(404, 'Story not found', 'NOT_FOUND');
        }
        const access = await assertCollectionAccess(userResult[0].id, story[0].relationshipId);
        if (!canAddPerspective(access.member.role, access.member.status)) {
          throw new AppError(403, 'You do not have access to this story', 'FORBIDDEN');
        }
        sourceData = story[0];
        break;
      }
      case 'WRAPPED': {
        const w = await db.select().from(wrapped).where(eq(wrapped.id, validated.sourceId)).limit(1);
        if (w.length === 0) {
          throw new AppError(404, 'Wrapped not found', 'NOT_FOUND');
        }
        if (w[0].userId !== userResult[0].id) {
          throw new AppError(403, 'You do not have access to this wrapped', 'FORBIDDEN');
        }
        if (w[0].relationshipId) {
          await assertCollectionAccess(userResult[0].id, w[0].relationshipId);
        }
        sourceData = w[0];
        break;
      }
      case 'MANUAL':
        sourceData = {};
        break;
    }

    const inputSnapshot = mapSourceToTemplatePayload({
      templateId: validated.templateId,
      sourceType: validated.sourceType,
      sourceId: validated.sourceId,
      memory: validated.sourceType === 'MEMORY' ? sourceData : undefined,
      story: validated.sourceType === 'STORY' ? sourceData : undefined,
      wrapped: validated.sourceType === 'WRAPPED' ? sourceData : undefined,
    });

    // Attach the source's immutable participant identity snapshot so the rendered
    // asset resolves people through the canonical chat-participant mapping (never
    // relationship names) and so renames post-generation cannot leak in.
    const sourceSnapshot = extractParticipantSnapshot(validated.sourceType, sourceData);
    if (sourceSnapshot) {
      (inputSnapshot as Record<string, any>).participantSnapshot = sourceSnapshot;
    }

    const validation = validateRequiredFields(inputSnapshot, template);
    if (!validation.valid) {
      throw new AppError(422, `Missing required fields: ${validation.missing.join(', ')}`, 'MISSING_REQUIRED_FIELDS');
    }

    const creationId = crypto.randomUUID();
    const jobId = crypto.randomUUID();

    const creation = await db.insert(studioCreations).values({
      id: creationId,
      userId: userResult[0].id,
      relationshipId: sourceData?.relationshipId || null,
      templateId: validated.templateId,
      themeId: validated.themeId || null,
      sourceType: validated.sourceType,
      sourceId: validated.sourceId,
      inputSnapshot,
      outputType: 'IMAGE',
      status: 'QUEUED',
      metadata: {
        templateName: template.name,
        themeId: validated.themeId,
      },
    }).returning();

    if (creation[0]?.relationshipId) {
      const { emitCollaborationEvent } = await import('../services/collaboration');
      await emitCollaborationEvent({
        collectionId: creation[0].relationshipId,
        actorUserId: userResult[0].id,
        eventType: 'STUDIO_CREATED',
        entityType: 'STUDIO',
        entityId: creationId,
      });
    }

    await db.insert(studioGenerationJobs).values({
      id: jobId,
      creationId,
      status: 'QUEUED',
      provider: 'studio-engine',
      payload: {
        templateId: validated.templateId,
        themeId: validated.themeId,
        sourceType: validated.sourceType,
        sourceId: validated.sourceId,
        inputSnapshot,
      },
    }).returning();

    try {
      await processGenerationJob(creationId, jobId);
      const [updatedCreation] = await db.select().from(studioCreations).where(eq(studioCreations.id, creationId)).limit(1);
      const [updatedJob] = await db.select().from(studioGenerationJobs).where(eq(studioGenerationJobs.id, jobId)).limit(1);
      return reply.status(201).send({
        creation: updatedCreation,
        job: updatedJob,
      });
    } catch (error) {
      const [failedCreation] = await db.select().from(studioCreations).where(eq(studioCreations.id, creationId)).limit(1);
      const [failedJob] = await db.select().from(studioGenerationJobs).where(eq(studioGenerationJobs.id, jobId)).limit(1);
      return reply.status(201).send({
        creation: failedCreation,
        job: failedJob,
      });
    }
  });

  fastify.get('/api/studio/preview', async (request: AuthenticatedRequest, reply) => {
    const query = request.query as Record<string, string | undefined>;
    const templateId = query.templateId;
    const themeId = query.themeId;
    const sourceType = query.sourceType;
    const sourceId = query.sourceId;

    if (!templateId || !sourceType || !sourceId) {
      throw new AppError(400, 'Missing required params', 'BAD_REQUEST');
    }

    const template = getTemplateById(templateId);
    if (!template) {
      throw new AppError(404, 'Template not found', 'NOT_FOUND');
    }

    const theme = themeId ? (await db.select().from(studioThemes).where(eq(studioThemes.id, themeId)).limit(1))[0] : null;
    const activeThemes = await db.select().from(studioThemes).where(eq(studioThemes.isActive, true));
    const fallbackTheme = activeThemes[0] || getActiveThemes()[0];
    const selectedTheme = theme || fallbackTheme;
    if (!selectedTheme) {
      throw new AppError(404, 'No active theme found', 'NOT_FOUND');
    }

    const studioTheme = {
      ...selectedTheme,
      colors: (selectedTheme.colors as Record<string, any>) || {},
      typography: (selectedTheme.typography as Record<string, any>) || {},
      spacing: (selectedTheme.spacing as Record<string, any>) || {},
      borderRadius: (selectedTheme.borderRadius as Record<string, any>) || {},
      effects: (selectedTheme.effects as Record<string, any>) || {},
      animation: (selectedTheme.animation as Record<string, any>) || {},
      config: (selectedTheme.config as Record<string, any>) || {},
      createdAt: selectedTheme.createdAt ?? new Date(),
      updatedAt: selectedTheme.updatedAt ?? new Date(),
    };

    let sourceData: any = null;
    switch (sourceType) {
      case 'MEMORY': {
        const memory = await db.select().from(memories).where(eq(memories.id, sourceId)).limit(1);
        if (memory.length > 0) sourceData = await loadMemoryWithMedia(sourceId);
        break;
      }
      case 'STORY': {
        const story = await db.select().from(stories).where(eq(stories.id, sourceId)).limit(1);
        if (story.length > 0) sourceData = story[0];
        break;
      }
      case 'WRAPPED': {
        const w = await db.select().from(wrapped).where(eq(wrapped.id, sourceId)).limit(1);
        if (w.length > 0) sourceData = w[0];
        break;
      }
    }

    const payload = mapSourceToTemplatePayload({
      templateId,
      sourceType: sourceType as any,
      sourceId,
      memory: sourceType === 'MEMORY' ? sourceData : undefined,
      story: sourceType === 'STORY' ? sourceData : undefined,
      wrapped: sourceType === 'WRAPPED' ? sourceData : undefined,
    });

    const { studioRenderer, RENDERER_NOT_AVAILABLE } = await import('@memoryos/studio-engine');

    if (!studioRenderer.supportsTemplate(templateId)) {
      throw new AppError(422, `Renderer not available yet for template: ${templateId}`, RENDERER_NOT_AVAILABLE);
    }

    const svg = studioRenderer.render(template as any, studioTheme as any, payload).svg;

    return reply.type('image/svg+xml').send(svg);
  });

  fastify.get('/api/studio/jobs/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const job = await db.select().from(studioGenerationJobs).where(eq(studioGenerationJobs.id, id)).limit(1);

    if (job.length === 0) {
      throw new AppError(404, 'Job not found', 'NOT_FOUND');
    }

    const creation = await db.select().from(studioCreations).where(eq(studioCreations.id, job[0].creationId)).limit(1);
    if (creation.length > 0) {
      const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
      if (userResult.length === 0 || creation[0].userId !== userResult[0].id) {
        throw new AppError(403, 'You do not have access to this job', 'FORBIDDEN');
      }
    }

    return reply.send(job[0]);
  });

  fastify.delete('/api/studio/creations/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      throw new AppError(404, 'User not found', 'NOT_FOUND');
    }

    const creation = await db.select().from(studioCreations).where(eq(studioCreations.id, id)).limit(1);
    if (creation.length === 0) {
      throw new AppError(404, 'Creation not found', 'NOT_FOUND');
    }

    if (creation[0].userId !== userResult[0].id) {
      throw new AppError(403, 'You do not have access to this creation', 'FORBIDDEN');
    }

    if (creation[0].outputUrl) {
      const outKey = creation[0].outputUrl.replace('/api/studio/output/', '');
      const thumbKey = creation[0].thumbnailUrl?.replace('/api/studio/output/', '') || '';
      const outputPath = resolveStudioOutputPath(STUDIO_STORAGE_DIR, outKey);
      const thumbnailPath = thumbKey ? resolveStudioOutputPath(STUDIO_STORAGE_DIR, thumbKey) : null;
      if (outputPath) {
        try { await fs.promises.unlink(outputPath); } catch { /* already gone */ }
      }
      if (thumbnailPath) {
        try { await fs.promises.unlink(thumbnailPath); } catch { /* already gone */ }
      }
    }

    await db.delete(studioGenerationJobs).where(eq(studioGenerationJobs.creationId, id));
    await db.delete(studioCreations).where(eq(studioCreations.id, id));

    return reply.status(204).send(undefined);
  });
}
