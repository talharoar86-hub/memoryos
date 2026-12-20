import { FastifyInstance } from 'fastify';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { isUuid } from '../services/memoryListQuery';
import {
  aiUnderstanding,
  evidenceSummary,
  listMemoryPeople,
  listMemoryViewerMedia,
  listRelatedMemories,
  loadAccessibleMemory,
  memoryInsights,
  pageEvidenceMessages,
} from '../services/memoryDetailRead';
import { enqueueMemoryAnalysis } from '../services/memoryAnalysis';
import { createMemoryShare, previewMemoryShare, readPublicShare, readPublicShareHero, readShareForMember, revokeMemoryShare } from '../services/memoryShare';
import { sendStoredMedia } from '../services/imageThumbnail';
import { createExportJob, listExportEntitlements, readExportFile, readExportJob } from '../services/memoryExport';

function bodyOf(request: AuthenticatedRequest): Record<string, unknown> {
  return request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {};
}

function queryOf(request: AuthenticatedRequest): Record<string, unknown> {
  return request.query && typeof request.query === 'object' ? request.query as Record<string, unknown> : {};
}

export async function memoryDetailRoutes(fastify: FastifyInstance) {
  // Linked evidence messages. The imported transcript is not this route.
  fastify.get('/api/memories/:id/evidence/messages', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await pageEvidenceMessages(memory, queryOf(request)));
  });

  fastify.get('/api/memories/:id/media', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { user, memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await listMemoryViewerMedia(user.id, memory.id));
  });

  fastify.get('/api/memories/:id/related', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await listRelatedMemories(memory));
  });

  fastify.get('/api/memories/:id/people', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { user, memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await listMemoryPeople(user.id, memory));
  });

  fastify.get('/api/memories/:id/ai-understanding', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(aiUnderstanding(memory));
  });

  fastify.post('/api/memories/:id/ai-analysis', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.status(202).send(await enqueueMemoryAnalysis(memory));
  });

  fastify.get('/api/memories/:id/insights', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(memoryInsights(memory));
  });

  fastify.post('/api/memories/:id/share-preview', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { user, memory } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await previewMemoryShare(user.id, memory, bodyOf(request)));
  });

  fastify.post('/api/memories/:id/share', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { user, memory } = await loadAccessibleMemory(request.clerkUserId, id);
    const created = await createMemoryShare(user.id, memory, bodyOf(request));
    return reply.status(201).send(created);
  });

  fastify.get('/api/memories/:id/shares/:shareId', async (request: AuthenticatedRequest, reply) => {
    const { id, shareId } = request.params as { id: string; shareId: string };
    if (!isUuid(shareId)) throw new AppError(404, 'Share not found', 'NOT_FOUND');
    const { user } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await readShareForMember(user.id, id, shareId));
  });

  fastify.post('/api/memories/:id/shares/:shareId/revoke', async (request: AuthenticatedRequest, reply) => {
    const { id, shareId } = request.params as { id: string; shareId: string };
    if (!isUuid(shareId)) throw new AppError(404, 'Share not found', 'NOT_FOUND');
    const { user } = await loadAccessibleMemory(request.clerkUserId, id);
    return reply.send(await revokeMemoryShare(user.id, id, shareId));
  });

  fastify.get('/api/shares/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    return reply.send(await readPublicShare(token));
  });

  fastify.get('/api/shares/:token/hero', async (request, reply) => {
    const { token } = request.params as { token: string };
    const hero = await readPublicShareHero(token);
    return sendStoredMedia(reply, hero.buffer, {
      mimeType: hero.mimeType,
      category: hero.category,
      cacheKey: `share-hero:${token}`,
      width: 400,
      cacheControl: 'private, no-store',
    });
  });

  fastify.get('/api/exports/entitlements', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    return reply.send(listExportEntitlements());
  });

  fastify.post('/api/memories/:id/exports', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { user, memory } = await loadAccessibleMemory(request.clerkUserId, id);
    const job = await createExportJob(user.id, memory, bodyOf(request));
    return reply.status(202).send(job);
  });

  fastify.get('/api/exports/:jobId', async (request: AuthenticatedRequest, reply) => {
    const { jobId } = request.params as { jobId: string };
    if (!isUuid(jobId)) throw new AppError(404, 'Export not found', 'NOT_FOUND');
    const user = await resolveMemoryOsUser(request);
    return reply.send(await readExportJob(user.id, jobId));
  });

  fastify.get('/api/exports/:jobId/file', async (request: AuthenticatedRequest, reply) => {
    const { jobId } = request.params as { jobId: string };
    if (!isUuid(jobId)) throw new AppError(404, 'Export not found', 'NOT_FOUND');
    const user = await resolveMemoryOsUser(request);
    const file = await readExportFile(user.id, jobId);
    reply.header('Content-Type', 'image/png');
    reply.header('Cache-Control', 'private, no-store');
    reply.header('Content-Disposition', 'attachment; filename="memory.png"');
    return reply.send(file);
  });
}
