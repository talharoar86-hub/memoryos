import { FastifyInstance } from 'fastify';
import { eq, and, desc, inArray, sql } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { users, relationships, memories, memoryCandidates, chatParticipants } from '@memoryos/database/src/schema';
import { resolveNamesInText, buildParticipantSnapshot, type ParticipantIdentity } from '../services/identity';
import { persistMemorySourceLinks } from './persistMemoryLinks';
import { enqueueMemoryAnalysis } from './memoryAnalysis';
import { keptMemoryMetadata, normalizeConfidence } from './memoryExperience';
import { replaceMemoryPeople } from './memoryRelations';

async function getUser(request: AuthenticatedRequest) {
  return resolveMemoryOsUser(request);
}

async function verifyRelationshipOwnership(userId: string, relationshipId: string) {
  const { assertCollectionAccess } = await import('./collaboration');
  const { rel } = await assertCollectionAccess(userId, relationshipId);
  return rel;
}

async function verifyCandidateOwnership(userId: string, candidateId: string) {
  const candidate = await db.select().from(memoryCandidates).where(eq(memoryCandidates.id, candidateId)).limit(1);
  if (candidate.length === 0) throw new AppError(404, 'Memory candidate not found', 'NOT_FOUND');
  await verifyRelationshipOwnership(userId, candidate[0].relationshipId);
  return candidate[0];
}

async function isDuplicateMemory(relationshipId: string, title: string, date: Date | null): Promise<boolean> {
  const results = await db.select().from(memories).where(
    and(
      eq(memories.relationshipId, relationshipId),
      eq(memories.title, title)
    )
  );

  if (!date) return results.length > 0;
  return results.some(m => {
    const mDate = new Date(m.date);
    mDate.setHours(0, 0, 0, 0);
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    return mDate.getTime() === targetDate.getTime();
  });
}

export function memoryCandidateRoutes(fastify: FastifyInstance) {
  fastify.get('/api/memory-candidates', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);

    const query = request.query as Record<string, string | undefined>;
    const whereClauses = [
      sql`EXISTS (
        SELECT 1 FROM relationships
        WHERE relationships.id = memory_candidates.relationship_id
        AND (relationships.user1_id = ${user.id} OR relationships.user2_id = ${user.id})
      )`,
    ];

    if (query.relationshipId) {
      whereClauses.push(eq(memoryCandidates.relationshipId, query.relationshipId));
    }
    if (query.importId) {
      whereClauses.push(eq(memoryCandidates.importId, query.importId));
    }
    if (query.status) {
      whereClauses.push(eq(memoryCandidates.status, query.status));
    }

    const candidates = await db.select()
      .from(memoryCandidates)
      .where(and(...whereClauses))
      .orderBy(desc(memoryCandidates.createdAt));

    return reply.send({ data: candidates, meta: { total: candidates.length } });
  });

  fastify.get('/api/memory-candidates/:id', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const candidate = await verifyCandidateOwnership(user.id, id);
    return reply.send(candidate);
  });

  fastify.post('/api/memory-candidates/:id/keep', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const candidate = await verifyCandidateOwnership(user.id, id);

    if (candidate.status !== 'PENDING') {
      return reply.send(candidate);
    }

    // Load the import-scoped participant identity mapping and resolve any
    // names in the candidate through it. This guarantees kept memories use the
    // confirmed chat-participant display names — never relationship names — and
    // never AI-invented full names.
    const participants = await db
      .select()
      .from(chatParticipants)
      .where(eq(chatParticipants.importId, candidate.importId));
    const identities = participants as ParticipantIdentity[];
    const resolvedTitle = resolveNamesInText(candidate.title, identities);
    const resolvedDescription = resolveNamesInText(candidate.description, identities);
    const resolvedQuote = candidate.quote
      ? [{ text: resolveNamesInText(candidate.quote, identities), speaker: '', timestamp: '' }]
      : [];

    // Capture an immutable snapshot of the identity mapping at keep time so
    // the memory is decoupled from future renames.
    const participantSnapshot = buildParticipantSnapshot({ importId: candidate.importId }, identities);

    const result = await db.transaction(async (tx) => {
      const claimed = await tx.update(memoryCandidates)
        .set({ status: 'KEPT', updatedAt: new Date() })
        .where(and(
          eq(memoryCandidates.id, id),
          eq(memoryCandidates.status, 'PENDING')
        ))
        .returning();

      if (claimed.length === 0) {
        const current = await tx.select().from(memoryCandidates).where(eq(memoryCandidates.id, id)).limit(1);
        return { status: 'already_processed' as const, candidate: current[0] };
      }

      const duplicate = await isDuplicateMemory(candidate.relationshipId, resolvedTitle, candidate.eventDate);
      if (duplicate) {
        await tx.update(memoryCandidates)
          .set({ status: 'PENDING', updatedAt: new Date() })
          .where(eq(memoryCandidates.id, id));
        throw new AppError(409, 'A memory with this title and date already exists', 'DUPLICATE_MEMORY');
      }

      const memoryId = crypto.randomUUID();
      const aiMetadata = candidate.aiMetadata || {};
      const sourceMessageIds = candidate.sourceMessageIds || [];
      const mediaIds = candidate.mediaIds || [];

      const newMemory = {
        id: memoryId,
        ownerId: user.id,
        relationshipId: candidate.relationshipId,
        source: 'AI' as const,
        sourceImportId: candidate.importId,
        title: resolvedTitle,
        description: resolvedDescription,
        date: candidate.eventDate || new Date(),
        location: candidate.location || null,
        tags: [],
        quotes: resolvedQuote,
        metadata: keptMemoryMetadata({
          aiMetadata,
          sourceMessageIds: sourceMessageIds as string[],
          mediaIds: mediaIds as string[],
          importId: candidate.importId,
          participantSnapshot,
          confidence: candidate.confidence,
          title: resolvedTitle,
          description: resolvedDescription,
          hasEventDate: Boolean(candidate.eventDate),
          hasLocation: Boolean(candidate.location),
        }),
        visibility: 'PRIVATE' as const,
        sourceMessageIds,
        datePrecision: candidate.eventDate ? 'day' : 'unknown',
        confidence: normalizeConfidence(candidate.confidence),
        status: 'saved',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await tx.insert(memories).values(newMemory);
      const names = Array.isArray((participantSnapshot as { participants?: Array<{ displayName?: string }> }).participants)
        ? (participantSnapshot as { participants: Array<{ displayName?: string }> }).participants
        : [];
      await replaceMemoryPeople(tx, memoryId, names.map((person) => ({
        displayName: person.displayName || '',
        origin: 'ai' as const,
        verified: false,
      })));

      await persistMemorySourceLinks(tx, {
        memoryId,
        importId: candidate.importId,
        sourceMessageIds: sourceMessageIds as string[],
        mediaIds: mediaIds as string[],
      });

      const updated = await tx.update(memoryCandidates)
        .set({ status: 'KEPT', updatedAt: new Date() })
        .where(eq(memoryCandidates.id, id))
        .returning();

      return { status: 'created' as const, candidate: updated[0], memoryId };
    });

    if (result.status === 'already_processed') {
      return reply.send(result.candidate);
    }

    if (result.status === 'created' && result.memoryId) {
      const created = await db.select().from(memories).where(eq(memories.id, result.memoryId)).limit(1);
      if (created[0]) void enqueueMemoryAnalysis(created[0]).catch(() => undefined);
    }

    if (result.memoryId && candidate.relationshipId) {
      const { emitCollaborationEvent } = await import('./collaboration');
      await emitCollaborationEvent({
        collectionId: candidate.relationshipId,
        actorUserId: user.id,
        eventType: 'MEMORY_KEPT',
        entityType: 'MEMORY',
        entityId: result.memoryId,
      });
    }

    return reply.send(result.candidate);
  });

  fastify.post('/api/memory-candidates/:id/hide', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const candidate = await verifyCandidateOwnership(user.id, id);

    if (candidate.status !== 'PENDING') {
      return reply.send(candidate);
    }

    const updated = await db.update(memoryCandidates)
      .set({ status: 'HIDDEN', updatedAt: new Date() })
      .where(and(
        eq(memoryCandidates.id, id),
        eq(memoryCandidates.status, 'PENDING')
      ))
      .returning();

    return reply.send(updated[0] || candidate);
  });

  // Keep All: atomically keep all PENDING candidates for an import
  fastify.post('/api/memory-candidates/keep-all', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const body = request.body as { importId?: string; relationshipId?: string };

    if (!body.importId) throw new AppError(400, 'importId is required', 'BAD_REQUEST');

    // Verify ownership via the import's relationship
    const candidates = await db.select().from(memoryCandidates)
      .where(and(
        eq(memoryCandidates.importId, body.importId),
        eq(memoryCandidates.status, 'PENDING')
      ));

    if (candidates.length === 0) {
      return reply.send({ kept: 0, message: 'No pending candidates found' });
    }

    // Verify ownership of at least one candidate
    if (candidates.length > 0) {
      await verifyCandidateOwnership(user.id, candidates[0].id);
    }

    const participants = await db
      .select()
      .from(chatParticipants)
      .where(eq(chatParticipants.importId, body.importId));
    const identities = participants as ParticipantIdentity[];
    const participantSnapshot = buildParticipantSnapshot({ importId: body.importId }, identities);

    const result = await db.transaction(async (tx) => {
      let keptCount = 0;
      const createdIds: string[] = [];
      const errors: string[] = [];

      for (const candidate of candidates) {
        try {
          // Claim the candidate atomically
          const claimed = await tx.update(memoryCandidates)
            .set({ status: 'KEPT', updatedAt: new Date() })
            .where(and(
              eq(memoryCandidates.id, candidate.id),
              eq(memoryCandidates.status, 'PENDING')
            ))
            .returning();

          if (claimed.length === 0) continue;

          // Check for duplicate memory
          const existing = await tx.select().from(memories).where(
            and(
              eq(memories.relationshipId, candidate.relationshipId),
              eq(memories.title, candidate.title)
            )
          );

          if (existing.length > 0) {
            const eventDate = candidate.eventDate;
            if (eventDate) {
              const existingDate = new Date(existing[0].date);
              existingDate.setHours(0, 0, 0, 0);
              const targetDate = new Date(eventDate);
              targetDate.setHours(0, 0, 0, 0);
              if (existingDate.getTime() === targetDate.getTime()) {
                continue; // Skip duplicate
              }
            }
          }

          // Create the memory
          const memoryId = crypto.randomUUID();
          const sourceMessageIds = candidate.sourceMessageIds || [];
          const mediaIds = candidate.mediaIds || [];
          const resolvedTitle = resolveNamesInText(candidate.title, identities);
          const resolvedDescription = resolveNamesInText(candidate.description, identities);
          const resolvedQuote = candidate.quote
            ? [{ text: resolveNamesInText(candidate.quote, identities), speaker: '', timestamp: '' }]
            : [];

          await tx.insert(memories).values({
            id: memoryId,
            ownerId: user.id,
            relationshipId: candidate.relationshipId,
            source: 'AI',
            sourceImportId: candidate.importId,
            title: resolvedTitle,
            description: resolvedDescription,
            date: candidate.eventDate || new Date(),
            location: candidate.location || null,
            tags: [],
            quotes: resolvedQuote,
            metadata: keptMemoryMetadata({
              aiMetadata: candidate.aiMetadata,
              sourceMessageIds: sourceMessageIds as string[],
              mediaIds: mediaIds as string[],
              importId: candidate.importId,
              participantSnapshot,
              confidence: candidate.confidence,
              title: resolvedTitle,
              description: resolvedDescription,
              hasEventDate: Boolean(candidate.eventDate),
              hasLocation: Boolean(candidate.location),
            }),
            visibility: 'PRIVATE',
            sourceMessageIds,
            datePrecision: candidate.eventDate ? 'day' : 'unknown',
            confidence: normalizeConfidence(candidate.confidence),
            status: 'saved',
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          const names = Array.isArray((participantSnapshot as { participants?: Array<{ displayName?: string }> }).participants)
            ? (participantSnapshot as { participants: Array<{ displayName?: string }> }).participants
            : [];
          await replaceMemoryPeople(tx, memoryId, names.map((person) => ({
            displayName: person.displayName || '',
            origin: 'ai' as const,
            verified: false,
          })));

          await persistMemorySourceLinks(tx, {
            memoryId,
            importId: candidate.importId,
            sourceMessageIds: sourceMessageIds as string[],
            mediaIds: mediaIds as string[],
          });

          createdIds.push(memoryId);
          keptCount++;
        } catch (err) {
          errors.push(`Failed to keep candidate ${candidate.id}: ${(err as Error).message}`);
        }
      }

      return { keptCount, errors, createdIds };
    });

    if (result.createdIds.length > 0) {
      const created = await db.select().from(memories).where(inArray(memories.id, result.createdIds));
      for (const memory of created) void enqueueMemoryAnalysis(memory).catch(() => undefined);
    }

    return reply.send({
      kept: result.keptCount,
      total: candidates.length,
      errors: result.errors.length > 0 ? result.errors : undefined,
    });
  });

  fastify.delete('/api/memory-candidates/:id', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    await verifyCandidateOwnership(user.id, id);

    await db.delete(memoryCandidates).where(eq(memoryCandidates.id, id));
    return reply.status(204).send(undefined);
  });
}


