import { FastifyInstance } from 'fastify';
import { eq, and, or, sql, inArray } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { memories, users, relationships, chatImports, memoryMedia, memoryPeople, memoryTags, tags } from '@memoryos/database/src/schema';
import { assertCollectionAccess, canAccessMemory, getAccessibleCollectionIds, emitCollaborationEvent, listVisibleUserAddedMedia } from '../services/collaboration';
import { listMemoriesPage } from '../services/memoryList';
import { isUuid, parseMemoryListQuery } from '../services/memoryListQuery';
import { applyMemoryEdit, buildManualMemory, confidenceLevel, presentMemory } from '../services/memoryExperience';
import { resolveMemoryVisibility } from '../services/preferencePolicy';
import { replaceMemoryPeople, replaceMemoryTags } from '../services/memoryRelations';
import { evidenceSummary, loadAccessibleMemory, pageEvidenceMessages } from '../services/memoryDetailRead';

function derivePlatformFromImport(importRow: { originalFilename?: string | null; fileType?: string | null }): { sourcePlatform: string; source: string } {
  const filename = (importRow.originalFilename || '').toLowerCase();
  if (filename.includes('whatsapp')) return { sourcePlatform: 'WHATSAPP', source: 'WhatsApp' };
  if (filename.includes('messenger')) return { sourcePlatform: 'MESSENGER', source: 'Messenger' };
  if (filename.includes('instagram')) return { sourcePlatform: 'INSTAGRAM', source: 'Instagram' };
  if (filename.includes('telegram')) return { sourcePlatform: 'TELEGRAM', source: 'Telegram' };
  return { sourcePlatform: 'CHAT', source: 'Chat Import' };
}

function normalizeMemoryQuotes(quotes: unknown): Array<{ text: string; speaker: string; timestamp: string }> {
  if (Array.isArray(quotes)) {
    return quotes.flatMap((q) => normalizeMemoryQuotes(q));
  }
  if (typeof quotes === 'string' && quotes.trim()) {
    return [{ text: quotes, speaker: '', timestamp: '' }];
  }
  if (quotes && typeof quotes === 'object') {
    const o = quotes as { text?: unknown; quote?: unknown; speaker?: unknown; timestamp?: unknown };
    const text = String(o.text ?? o.quote ?? '').trim();
    if (!text) return [];
    return [{
      text,
      speaker: String(o.speaker ?? ''),
      timestamp: String(o.timestamp ?? ''),
    }];
  }
  return [];
}

/** SHARED memories are visible to collection members; PRIVATE stays with the owner. */
function isMemoryListedForViewer(userId: string, memory: { ownerId: string; visibility?: string | null }) {
  if (memory.ownerId === userId) return true;
  return memory.visibility !== 'PRIVATE';
}

function sortMemoryMedia<T>(media: T[]): T[] {
  return [...media].sort((a, b) => {
    const left = a as { isCover?: boolean | null; sortOrder?: number | null };
    const right = b as { isCover?: boolean | null; sortOrder?: number | null };
    const cover = Number(Boolean(right.isCover)) - Number(Boolean(left.isCover));
    if (cover !== 0) return cover;
    return Number(left.sortOrder || 0) - Number(right.sortOrder || 0);
  });
}

function mapMemoryRow(row: any) {
  const media = sortMemoryMedia(Array.isArray(row.media) ? row.media : []);
  const { media: _media, ...rest } = row;
  return presentMemory({ ...rest, quotes: normalizeMemoryQuotes(rest.quotes), media });
}

export async function memoryRoutes(fastify: FastifyInstance) {
  // ── Collection list ────────────────────────────────────────────
  fastify.get('/api/memories/collections', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      return reply.send({ data: [], meta: { total: 0 } });
    }
    const userId = userResult[0].id;
    const collectionIds = await getAccessibleCollectionIds(userId);
    const accessSql = collectionIds.length
      ? sql`(m.owner_id = ${userId} OR m.relationship_id IN (${sql.join(collectionIds.map((cid) => sql`${cid}`), sql`, `)}))`
      : sql`m.owner_id = ${userId}`;

    const importGroups = await db.execute(sql`
      SELECT
        m.source_import_id AS "importId",
        ci.created_at AS "importCreatedAt",
        ci.completed_at AS "importCompletedAt",
        ci.original_filename AS "filename",
        ci.file_type AS "fileType",
        count(*)::int AS "memoryCount",
        count(*) FILTER (WHERE m.source = 'AI')::int AS "keptMemoryCount"
      FROM memories m
      JOIN chat_imports ci ON ci.id = m.source_import_id
      WHERE ${accessSql} AND m.source_import_id IS NOT NULL
      GROUP BY m.source_import_id, ci.created_at, ci.completed_at, ci.original_filename, ci.file_type
      ORDER BY COALESCE(ci.completed_at, ci.created_at) DESC
    `) as any[];

    const collections: Array<{
      id: string;
      type: string;
      sourcePlatform: string | null;
      source: string;
      sourceType: string;
      date: string | null;
      filename: string | null;
      memoryCount: number;
      keptMemoryCount: number;
    }> = importGroups.map((row) => {
      const { sourcePlatform, source } = derivePlatformFromImport(row);
      const dateValue = row.importCompletedAt || row.importCreatedAt;
      return {
        id: row.importId,
        type: 'IMPORT',
        sourcePlatform,
        source,
        sourceType: 'IMPORT',
        date: dateValue,
        filename: row.filename,
        memoryCount: Number(row.memoryCount),
        keptMemoryCount: Number(row.keptMemoryCount || 0),
      };
    });

    const manualResult = await db.execute(sql`
      SELECT count(*)::int AS "memoryCount"
      FROM memories
      WHERE owner_id = ${userId} AND source_import_id IS NULL
    `) as any[];
    const manualCount = Number(manualResult[0]?.memoryCount || 0);
    if (manualCount > 0) {
      collections.push({
        id: 'manual',
        type: 'MANUAL',
        sourcePlatform: null,
        source: 'Manual',
        sourceType: 'MANUAL',
        date: null,
        filename: null,
        memoryCount: manualCount,
        keptMemoryCount: manualCount,
      });
    }

    return reply.send({ data: collections, meta: { total: collections.length } });
  });

  // ── Collection detail ──────────────────────────────────────────
  fastify.get('/api/memories/collections/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }
    const { id } = request.params as { id: string };
    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      throw new AppError(404, 'Collection not found', 'NOT_FOUND');
    }
    const userId = userResult[0].id;

    if (id === 'manual') {
      const rows = await db.select().from(memories).where(and(eq(memories.ownerId, userId), sql`${memories.sourceImportId} IS NULL`));
      const data = rows.map(mapMemoryRow);
      return reply.send({ data, meta: { total: data.length } });
    }

    const importRow = await db.select().from(chatImports).where(eq(chatImports.id, id)).limit(1);
    if (importRow.length === 0) {
      throw new AppError(404, 'Collection not found', 'NOT_FOUND');
    }
    if (importRow[0].userId !== userId) {
      if (!(await canAccessMemory(userId, { ownerId: importRow[0].userId, relationshipId: importRow[0].relationshipId }))) {
        throw new AppError(403, 'You do not have access to this collection', 'FORBIDDEN');
      }
    }

    const rows = await db.select().from(memories).where(eq(memories.sourceImportId, id));
    const memoryIds = rows.map((r) => r.id);
    const mediaRows = memoryIds.length
      ? await db.select().from(memoryMedia).where(sql`${memoryMedia.memoryId} IN ${memoryIds}`)
      : [];
    const mediaByMemory = new Map<string, any[]>();
    for (const m of mediaRows) {
      const list = mediaByMemory.get(m.memoryId) || [];
      list.push(m);
      mediaByMemory.set(m.memoryId, list);
    }
    const data = rows.map((r) => mapMemoryRow({ ...r, media: mediaByMemory.get(r.id) || [] }));
    return reply.send({ data, meta: { total: data.length } });
  });

  // ── Related source messages for a memory ──────────────────────
  fastify.get('/api/memories/:id/related-messages', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    const query = (request.query && typeof request.query === 'object') ? request.query as Record<string, unknown> : {};
    return reply.send(await pageEvidenceMessages(memory, query));
  });

  // ── Favorite toggle (real persistence) ─────────────────────────
  fastify.patch('/api/memories/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }
    const { id } = request.params as { id: string };
    const body = request.body as Record<string, unknown>;
    const hasFavorite = typeof body.isFavorite === 'boolean';
    const hasArchived = typeof body.isArchived === 'boolean';
    if (!hasFavorite && !hasArchived) {
      throw new AppError(422, 'isFavorite or isArchived boolean is required', 'VALIDATION_ERROR');
    }

    const existing = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (existing.length === 0) {
      throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    }
    const memory = existing[0];
    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0 || !(await canAccessMemory(userResult[0].id, memory))) {
      throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
    }

    const metadata = (memory.metadata && typeof memory.metadata === 'object')
      ? { ...(memory.metadata as Record<string, unknown>) }
      : {};
    if (hasArchived) {
      metadata.archived = body.isArchived;
      if (memory.ownerId !== userResult[0].id) {
        throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
      }
    }
    const updated = await db.update(memories).set({
      ...(hasFavorite ? { isFavorite: body.isFavorite as boolean } : {}),
      ...(hasArchived ? {
        metadata,
        archivedAt: body.isArchived ? new Date() : null,
        status: body.isArchived ? 'archived' : 'saved',
      } : {}),
      updatedAt: new Date(),
    }).where(eq(memories.id, id)).returning();

    return reply.send(mapMemoryRow(updated[0]));
  });

  fastify.get('/api/memories', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    const query = (request.query && typeof request.query === 'object') ? request.query as Record<string, unknown> : {};
    const parsed = parseMemoryListQuery(query);
    const rawRelationshipId = typeof query.relationshipId === 'string' ? query.relationshipId.trim() : '';
    if (rawRelationshipId && !isUuid(rawRelationshipId)) {
      throw new AppError(422, 'Invalid collection', 'VALIDATION_ERROR');
    }

    if (userResult.length === 0) {
      if (parsed.paginate) {
        return reply.send({ data: [], meta: { total: 0, nextCursor: null, hasMore: false, years: [] } });
      }
      return reply.send({ data: [], meta: { total: 0 } });
    }

    if (parsed.paginate) {
      if (parsed.relationshipId) {
        await assertCollectionAccess(userResult[0].id, parsed.relationshipId);
      }
      const collectionIds = parsed.relationshipId
        ? []
        : await getAccessibleCollectionIds(userResult[0].id);
      const page = await listMemoriesPage(userResult[0].id, collectionIds, parsed);
      return reply.send({
        data: page.data.map((row) => mapMemoryRow(row)),
        meta: page.meta,
      });
    }

    if (parsed.relationshipId) {
      await assertCollectionAccess(userResult[0].id, parsed.relationshipId);
      const scoped = await db.select().from(memories).where(eq(memories.relationshipId, parsed.relationshipId));
      const visible = scoped.filter((row) => isMemoryListedForViewer(userResult[0].id, row)).map(mapMemoryRow);
      return reply.send({ data: visible, meta: { total: visible.length } });
    }

    const collectionIds = await getAccessibleCollectionIds(userResult[0].id);
    const userMemories = collectionIds.length
      ? await db.select().from(memories).where(or(eq(memories.ownerId, userResult[0].id), inArray(memories.relationshipId, collectionIds)))
      : await db.select().from(memories).where(eq(memories.ownerId, userResult[0].id));
    return reply.send({ data: userMemories, meta: { total: userMemories.length } });
  });

  fastify.get('/api/relationships/:id/memories', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      return reply.send({ data: [], meta: { total: 0 } });
    }

    const relationship = await db.select().from(relationships).where(eq(relationships.id, id)).limit(1);
    if (relationship.length === 0) {
      return reply.send({ data: [], meta: { total: 0 } });
    }

    await assertCollectionAccess(userResult[0].id, id);
    const query = (request.query && typeof request.query === 'object') ? request.query as Record<string, unknown> : {};
    const parsed = parseMemoryListQuery({ ...query, relationshipId: id, limit: query.limit ?? '24' });
    const page = await listMemoriesPage(userResult[0].id, [], parsed);
    return reply.send({
      data: page.data.map((row) => mapMemoryRow(row)),
      meta: page.meta,
    });
  });

  fastify.get('/api/memories/:id', async (request: AuthenticatedRequest, reply) => {
    const { id } = request.params as { id: string };
    const dbMemory = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (dbMemory.length === 0) {
      throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    }

    const memory = dbMemory[0];
    if (memory.deletedAt) {
      throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    }

    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0 || !(await canAccessMemory(userResult[0].id, memory))) {
      throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
    }

    const mediaRows = await db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, id));
    const hydrated = mediaRows.map((m) => ({
      id: m.id,
      url: m.chatMediaId ? `/api/media/chat/${m.chatMediaId}` : m.url,
      mimeType: m.mimeType,
      category: m.category,
      sizeBytes: m.sizeBytes,
      source: m.chatMediaId ? 'IMPORTED' : (m.source || 'IMPORTED'),
      sortOrder: m.sortOrder,
      isCover: m.isCover,
      createdAt: m.createdAt,
    }));
    const peopleRows = await db.select().from(memoryPeople).where(eq(memoryPeople.memoryId, id));
    const linkedPeople = peopleRows.map((person) => person.displayName.trim()).filter(Boolean);
    const tagRows = await db
      .select({ name: tags.name })
      .from(memoryTags)
      .innerJoin(tags, eq(memoryTags.tagId, tags.id))
      .where(eq(memoryTags.memoryId, id));
    const linkedTags = tagRows.map((tag) => tag.name.trim()).filter(Boolean);
    const visibleAdded = await listVisibleUserAddedMedia(userResult[0].id, id);
    const userAdded = visibleAdded.map((m, index) => ({
      id: m.id,
      url: m.url,
      mimeType: m.mimeType,
      category: m.category,
      sizeBytes: m.sizeBytes,
      source: 'USER_ADDED',
      sortOrder: mediaRows.length + index,
      isCover: false,
      createdAt: m.createdAt,
    }));
    const meta = (memory.metadata || {}) as Record<string, any>;
    const snapshotParticipants = Array.isArray(meta.participantSnapshot?.participants)
      ? meta.participantSnapshot.participants
      : [];
    const participantNames = linkedPeople.length > 0
      ? linkedPeople
      : snapshotParticipants
        .map((p: { displayName?: string }) => (p.displayName || '').trim())
        .filter(Boolean);
    const memoryTagsList = linkedTags.length > 0
      ? linkedTags
      : (Array.isArray(memory.tags) ? memory.tags.map((tag) => String(tag)) : []);

    // Collection identity for the Memory Detail header (collectionId === relationshipId).
    let collectionName: string | null = null;
    if (memory.relationshipId) {
      const rel = await db.select().from(relationships).where(eq(relationships.id, memory.relationshipId)).limit(1);
      if (rel.length > 0) collectionName = rel[0].partnerName || 'Our Story';
    }

    const media = sortMemoryMedia([...hydrated, ...userAdded]);
    return reply.send(presentMemory({
      ...memory,
      tags: memoryTagsList,
      quotes: normalizeMemoryQuotes(memory.quotes),
      media,
      mediaSummary: {
        count: media.length,
        hasCover: media.some((item) => Boolean((item as { isCover?: boolean | null }).isCover)),
      },
      collectionName,
    }));
  });

  fastify.post('/api/relationships/:id/memories', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const body = request.body as Record<string, unknown>;

    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0) {
      throw new AppError(404, 'User not found', 'NOT_FOUND');
    }

    const relationship = await db.select().from(relationships).where(eq(relationships.id, id)).limit(1);
    if (relationship.length === 0) {
      throw new AppError(404, 'Relationship not found', 'NOT_FOUND');
    }

    await assertCollectionAccess(userResult[0].id, id);

    try {
      const defaultVisibility = resolveMemoryVisibility({
        requested: body.visibility,
        userDefault: userResult[0].preferences?.defaultMemoryVisibility,
        collectionDefault: relationship[0].settings?.defaultVisibility,
      });
      const built = buildManualMemory({
        ownerId: userResult[0].id,
        relationshipId: id,
        body,
        defaultVisibility,
      });
      const inserted = await db.transaction(async (tx) => {
        const rows = await tx.insert(memories).values({
          ...built.values,
          id: crypto.randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
        }).returning();
        await replaceMemoryPeople(tx, rows[0].id, built.people.map((displayName) => ({
          displayName,
          origin: 'user' as const,
          verified: true,
        })));
        await replaceMemoryTags(tx, rows[0].id, built.tags, 'user');
        return rows;
      });
      await emitCollaborationEvent({
        collectionId: id,
        actorUserId: userResult[0].id,
        eventType: 'MEMORY_UPDATED',
        entityType: 'MEMORY',
        entityId: inserted[0].id,
        metadata: { title: inserted[0].title },
      });
      return reply.status(201).send(inserted[0]);
    } catch (err) {
      throw new AppError(400, (err as Error).message, 'VALIDATION_ERROR');
    }
  });

  fastify.put('/api/memories/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const body = request.body as Record<string, unknown>;

    const existing = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (existing.length === 0) {
      throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    }

    const memory = existing[0];
    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0 || memory.ownerId !== userResult[0].id) {
      throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
    }

    let edited: ReturnType<typeof applyMemoryEdit>;
    try {
      edited = applyMemoryEdit(memory, body);
    } catch (err) {
      throw new AppError(400, (err as Error).message, 'VALIDATION_ERROR');
    }
    const updated = await db.transaction(async (tx) => {
      const rows = await tx.update(memories).set(edited.patch).where(eq(memories.id, id)).returning();
      const origin = memory.source === 'AI' ? 'ai' as const : 'user' as const;
      if (edited.people) {
        await replaceMemoryPeople(tx, id, edited.people.map((displayName) => ({
          displayName,
          origin,
          verified: true,
        })));
      }
      if (Array.isArray(edited.tags)) {
        await replaceMemoryTags(tx, id, edited.tags as string[], origin);
      }
      return rows[0];
    });

    return reply.send(mapMemoryRow(updated));
  });

  fastify.delete('/api/memories/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) {
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const { id } = request.params as { id: string };
    const existing = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (existing.length === 0) {
      throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    }

    const memory = existing[0];
    const userResult = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
    if (userResult.length === 0 || memory.ownerId !== userResult[0].id) {
      throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
    }

    await db.update(memories).set({
      deletedAt: new Date(),
      status: 'deleted',
      updatedAt: new Date(),
    }).where(eq(memories.id, id));
    return reply.status(204).send();
  });

  fastify.get('/api/memories/:id/evidence', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const { id } = request.params as { id: string };
    const { memory } = await loadAccessibleMemory(request.clerkUserId, id);
    const query = (request.query && typeof request.query === 'object') ? request.query as Record<string, unknown> : {};
    return reply.send(await evidenceSummary(memory, query));
  });
}
