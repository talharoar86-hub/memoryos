import { FastifyInstance } from 'fastify';
import { eq, desc, sql, and, inArray } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { memories, stories, chapters, chatImports, chatParticipants } from '@memoryos/database/src/schema';
import { resolveNamesInText, type ParticipantIdentity } from '../services/identity';
import { notDeletedMemorySql } from './memoryExperience';
import { generateStoryForUser } from './storyGeneration';

async function getUser(request: AuthenticatedRequest) {
  return resolveMemoryOsUser(request);
}

async function verifyRelationshipOwnership(userId: string, relationshipId: string) {
  const { assertCollectionAccess } = await import('./collaboration');
  const { rel } = await assertCollectionAccess(userId, relationshipId);
  return rel;
}

const storyCardColumns = {
  id: stories.id,
  relationshipId: stories.relationshipId,
  title: stories.title,
  coverImageUrl: stories.coverImageUrl,
  status: stories.status,
  version: stories.version,
  publication: stories.publication,
  updatedAt: stories.updatedAt,
  archivedAt: stories.archivedAt,
  createdAt: stories.createdAt,
  chapterCount: sql<number>`(select count(*)::int from chapters where story_id = ${stories.id})`,
  sourceMemoryCount: sql<number>`coalesce((${stories.generationMetadata}->>'sourceMemoryCount')::int, 0)`,
};

export function storyRoutes(fastify: FastifyInstance) {
  fastify.get('/api/stories', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    try {
      const user = await getUser(request);
      const { getAccessibleCollectionIds } = await import('./collaboration');
      const query = request.query as { relationshipId?: string; publication?: string };
      const archivedOnly = query.publication === 'archived';
      const visibleStorySql = sql`${stories.publication} NOT IN ('DRAFT', 'ARCHIVED') AND NOT EXISTS (
        SELECT 1 FROM stories AS archived_story
        WHERE archived_story.lineage_id = ${stories.lineageId}
          AND archived_story.publication = 'ARCHIVED'
      )`;
      if (query.relationshipId) {
        await verifyRelationshipOwnership(user.id, query.relationshipId);
        const storyList = await db.select(storyCardColumns).from(stories).where(and(
          eq(stories.relationshipId, query.relationshipId),
          archivedOnly ? eq(stories.publication, 'ARCHIVED') : visibleStorySql,
        )).orderBy(archivedOnly ? desc(stories.archivedAt) : desc(stories.createdAt));
        return reply.send({ data: storyList, meta: { total: storyList.length } });
      }

      const relIds = await getAccessibleCollectionIds(user.id);
      if (relIds.length === 0) {
        return reply.send({ data: [], meta: { total: 0 } });
      }

      const storyList = await db.select(storyCardColumns).from(stories).where(and(
        inArray(stories.relationshipId, relIds),
        archivedOnly ? eq(stories.publication, 'ARCHIVED') : visibleStorySql,
      )).orderBy(archivedOnly ? desc(stories.archivedAt) : desc(stories.createdAt));
      return reply.send({ data: storyList, meta: { total: storyList.length } });
    } catch (err) {
      console.error('[stories] GET /api/stories error:', err);
      throw err;
    }
  });

  fastify.get('/api/stories/:id', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const story = await db.select().from(stories).where(eq(stories.id, id)).limit(1);
    if (story.length === 0) throw new AppError(404, 'Story not found', 'NOT_FOUND');

    await verifyRelationshipOwnership(user.id, story[0].relationshipId);

    return reply.send(story[0]);
  });

  fastify.get('/api/stories/:id/chapters', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const story = await db.select().from(stories).where(eq(stories.id, id)).limit(1);
    if (story.length === 0) throw new AppError(404, 'Story not found', 'NOT_FOUND');

    await verifyRelationshipOwnership(user.id, story[0].relationshipId);

    const chapterList = await db.select().from(chapters).where(eq(chapters.storyId, id)).orderBy(chapters.orderIndex);
    return reply.send({ data: chapterList, meta: { total: chapterList.length } });
  });

  // Source memory cards for a story: lightweight, name-corrected previews of the
  // real memories referenced by this story's chapters. Strictly collection-scoped
  // (every returned memory has relationshipId === story.relationshipId) and used
  // by the reader for "Based on N memories" highlights + Open Memory.
  fastify.get('/api/stories/:id/memories', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const story = await db.select().from(stories).where(eq(stories.id, id)).limit(1);
    if (story.length === 0) throw new AppError(404, 'Story not found', 'NOT_FOUND');
    await verifyRelationshipOwnership(user.id, story[0].relationshipId);

    const chapterRows = await db.select().from(chapters).where(eq(chapters.storyId, id));
    const memoryIds = Array.from(new Set(chapterRows.flatMap((c) => (c.memoryIds as string[]) || [])));
    if (memoryIds.length === 0) return reply.send({ data: [], meta: { total: 0 } });

    // Collection isolation: only memories that BOTH are referenced by the story
    // AND belong to this story's collection/relationship. No cross-collection leak.
    const memRows = await db.select().from(memories).where(and(
      inArray(memories.id, memoryIds),
      eq(memories.relationshipId, story[0].relationshipId),
      notDeletedMemorySql,
    ));

    // Resolve names via the same participant identities used at generation.
    const relImports = await db.select({ id: chatImports.id }).from(chatImports).where(eq(chatImports.relationshipId, story[0].relationshipId));
    const relImportIds = relImports.map((r) => r.id);
    const participants = relImportIds.length > 0
      ? await db.select().from(chatParticipants).where(inArray(chatParticipants.importId, relImportIds))
      : [];
    const identities = participants as ParticipantIdentity[];

    const data = memRows.map((m) => {
      const description = resolveNamesInText(m.description || '', identities);
      return {
        id: m.id,
        title: resolveNamesInText(m.title, identities),
        date: m.date,
        location: (m.location as any)?.name || null,
        snippet: description.length > 240 ? `${description.slice(0, 240).trim()}…` : description,
      };
    }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.post('/api/stories/generate', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const result = await generateStoryForUser(user, (request.body || {}) as Record<string, any>, request.log);
    return reply.status(result.statusCode).send(result.payload);
  });
}
