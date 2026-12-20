import crypto from 'crypto';
import path from 'path';
import { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { memories, userAddedMedia, chapters, stories, memoryPerspectives, memoryMedia } from '@memoryos/database/src/schema';
import { createStorageProvider } from '@memoryos/storage';
import { sendStoredMedia } from '../services/imageThumbnail';
import { buildManualMemory, presentMemory } from '../services/memoryExperience';
import { resolveMemoryVisibility } from '../services/preferencePolicy';
import { canUploadCollectionMedia } from '../services/collaborationRules';
import { replaceMemoryPeople, replaceMemoryTags } from '../services/memoryRelations';
import {
  acceptInvite,
  acceptOwnershipTransfer,
  addUserMedia,
  answerQuestion,
  assertCollectionAccess,
  assertOwnedMemoryAccess,
  canAccessMemory,
  changeMemberRole,
  createInvite,
  declineInvite,
  emitCollaborationEvent,
  getAccessibleCollectionIds,
  getCollectionHeader,
  getCollectionOverview,
  getCollectionSettings,
  updateCollectionSettings,
  updateCollectionCover,
  getHomeDashboard,
  getInviteForOwner,
  listCollectionsForUser,
  getInvitePreview,
  getOnThisDay,
  getPerspectivesForMemories,
  getTimeline,
  leaveCollection,
  listActivity,
  listMembers,
  listMemoryMedia,
  listNotifications,
  listPerspectives,
  listQuestions,
  markAllNotificationsRead,
  markNotificationRead,
  removeMember,
  requestOwnershipTransfer,
  revokeAllInvites,
  revokeInvite,
  setCollectionMute,
  upsertPerspective,
} from '../services/collaboration';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { canAddPerspective, notificationDeepLink } from '../services/collaborationRules';
import { listAttention } from '../services/socialCollaboration';
import { deleteCollection, getCollectionDeletionImpact } from '../services/collectionDeletion';
import { DeleteConfirmationSchema, UpdateCollectionSettingsSchema } from '@memoryos/schemas';
import {
  listStoryContributions,
  createStoryContribution,
  createStoryContributionMedia,
  updateStoryContribution,
  deleteStoryContribution,
  moderateStoryContribution,
  normalizeContributionType,
  resolveStoryMediaForViewer,
  type ContributionType,
  type ContributionVisibility,
} from '../services/storyContributions';

const MEDIA_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/media');
const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: MEDIA_STORAGE_DIR,
});
const APP_ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001';

async function requireUser(request: AuthenticatedRequest) {
  return resolveMemoryOsUser(request);
}

export async function collaborationRoutes(fastify: FastifyInstance) {
  fastify.get('/api/invites/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    return reply.send(await getInvitePreview(token));
  });

  fastify.post('/api/invites/:token/accept', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { token } = request.params as { token: string };
    return reply.send(await acceptInvite(user.id, token));
  });

  fastify.post('/api/invites/:token/decline', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { token } = request.params as { token: string };
    return reply.send(await declineInvite(user.id, token));
  });

  fastify.get('/api/home', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const home = await getHomeDashboard(user.id);
    return reply.send({ ...home, attention: await listAttention(user.id) });
  });

  fastify.get('/api/collections', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const data = await listCollectionsForUser(user.id);
    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.get('/api/collections/:id/header', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getCollectionHeader(user.id, id));
  });

  fastify.get('/api/collections/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getCollectionOverview(user.id, id));
  });

  fastify.get('/api/collections/:id/overview', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const overview = await getCollectionOverview(user.id, id);
    return reply.send(overview);
  });

  fastify.get('/api/collections/:id/settings', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const settings = await getCollectionSettings(user.id, id);
    return reply.send(settings);
  });

  fastify.patch('/api/collections/:id/settings', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };

    const parseResult = UpdateCollectionSettingsSchema.safeParse(request.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      throw new AppError(400, firstIssue?.message || 'Invalid collection settings payload', 'VALIDATION_ERROR');
    }

    const updated = await updateCollectionSettings(user.id, id, parseResult.data);
    return reply.send(updated);
  });

  fastify.post('/api/collections/:id/cover', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };

    const file = await request.file();
    if (!file) throw new AppError(422, 'An image file is required', 'VALIDATION_ERROR');

    const buffer = await file.toBuffer();
    const ext = path.extname(file.filename || '') || '.jpg';
    const key = `collections/${id}/cover/${crypto.randomUUID()}${ext}`;

    await storageProvider.upload({
      filename: file.filename,
      buffer,
      size: buffer.length,
      mimeType: file.mimetype,
    }, key);

    const coverImageUrl = `/api/collection-cover/${key.split('/').map(encodeURIComponent).join('/')}`;
    const updated = await updateCollectionCover(user.id, id, coverImageUrl);

    return reply.status(200).send(updated);
  });

  // ── Danger Zone: collection deletion ─────────────────────────────────────

  /**
   * Calculated impact of deleting this collection, read from the real FK graph.
   * Readable by any active member; `viewer.canDelete` is only true for the owner.
   */
  fastify.get('/api/collections/:id/deletion-impact', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getCollectionDeletionImpact(user.id, id));
  });

  /**
   * Permanently deletes a collection the caller really owns, after an explicit
   * `DELETE` confirmation. Members and outsiders are rejected — they can leave
   * the collection instead, they cannot destroy it for everyone.
   */
  fastify.delete('/api/collections/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };

    const parseResult = DeleteConfirmationSchema.safeParse(request.body ?? {});
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      throw new AppError(400, firstIssue?.message || 'Type DELETE to confirm', 'VALIDATION_ERROR');
    }

    const result = await deleteCollection(user.id, id, parseResult.data.confirmation);
    return reply.status(200).send(result);
  });

  fastify.get('/api/collections/:id/members', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const access = await assertCollectionAccess(user.id, id);
    const data = await listMembers(id, access.members);
    return reply.send({ data, meta: { total: data.length }, currentRole: access.member.role });
  });

  fastify.post('/api/collections/:id/invites', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const body = (request.body || {}) as { role?: string; note?: string; inviteeUserId?: string };
    const invite = await createInvite(user.id, id, APP_ORIGIN, body);
    return reply.status(201).send(invite);
  });

  fastify.get('/api/collections/:id/invites', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getInviteForOwner(user.id, id, APP_ORIGIN));
  });

  fastify.post('/api/collections/:id/invites/:inviteId/revoke', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, inviteId } = request.params as { id: string; inviteId: string };
    return reply.send(await revokeInvite(user.id, id, inviteId));
  });

  fastify.post('/api/collections/:id/invites/revoke-all', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await revokeAllInvites(user.id, id));
  });

  fastify.patch('/api/collections/:id/members/:memberUserId', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, memberUserId } = request.params as { id: string; memberUserId: string };
    const role = (request.body as { role?: string })?.role || '';
    return reply.send(await changeMemberRole(user.id, id, memberUserId, role));
  });

  fastify.post('/api/collections/:id/transfer', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const targetUserId = (request.body as { targetUserId?: string })?.targetUserId || '';
    return reply.send(await requestOwnershipTransfer(user.id, id, targetUserId));
  });

  fastify.post('/api/collections/:id/transfer/accept', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await acceptOwnershipTransfer(user.id, id));
  });

  fastify.patch('/api/collections/:id/notifications', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const muteRoutine = (request.body as { muteRoutine?: boolean })?.muteRoutine === true;
    return reply.send(await setCollectionMute(user.id, id, muteRoutine));
  });

  fastify.post('/api/collections/:id/members/:memberUserId/remove', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, memberUserId } = request.params as { id: string; memberUserId: string };
    await removeMember(user.id, id, memberUserId);
    return reply.status(204).send();
  });

  fastify.delete('/api/collections/:id/members/:memberUserId', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, memberUserId } = request.params as { id: string; memberUserId: string };
    await removeMember(user.id, id, memberUserId);
    return reply.status(204).send();
  });

  fastify.post('/api/collections/:id/leave', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    await leaveCollection(user.id, id);
    return reply.status(204).send();
  });

  fastify.get('/api/collections/:id/activity', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const data = await listActivity(user.id, id);
    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.get('/api/collections/:id/timeline', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const filter = ((request.query as { filter?: string }).filter || 'All');
    const data = await getTimeline(user.id, id, filter);
    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.get('/api/collections/:id/on-this-day', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getOnThisDay(user.id, id));
  });

  fastify.post('/api/collections/:id/memories', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const access = await assertCollectionAccess(user.id, id);
    if (!canAddPerspective(access.member.role, access.member.status)) {
      throw new AppError(403, 'You cannot add memories to this collection', 'FORBIDDEN');
    }
    const body = request.body as Record<string, unknown>;
    let built: ReturnType<typeof buildManualMemory>;
    try {
      const defaultVisibility = resolveMemoryVisibility({
        requested: body.visibility,
        userDefault: user.preferences?.defaultMemoryVisibility,
        collectionDefault: access.rel.settings?.defaultVisibility,
      });
      built = buildManualMemory({ ownerId: user.id, relationshipId: id, body, defaultVisibility });
    } catch (err) {
      throw new AppError(400, (err as Error).message, 'VALIDATION_ERROR');
    }
    const inserted = await db.transaction(async (tx) => {
      const rows = await tx.insert(memories).values(built.values).returning();
      await replaceMemoryPeople(tx, rows[0].id, built.people.map((displayName) => ({
        displayName,
        origin: 'user' as const,
        verified: true,
      })));
      await replaceMemoryTags(tx, rows[0].id, built.tags, 'user');
      return rows[0];
    });
    if (built.yourSide) {
      const sideVisibility = built.values.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED';
      await upsertPerspective(user.id, inserted.id, built.yourSide, sideVisibility);
    }
    await emitCollaborationEvent({
      collectionId: id,
      actorUserId: user.id,
      eventType: 'MEMORY_UPDATED',
      entityType: 'MEMORY',
      entityId: inserted.id,
      metadata: { title: inserted.title },
    });
    return reply.status(201).send(presentMemory(inserted as unknown as Record<string, unknown>));
  });

  fastify.get('/api/memories/:id/perspectives', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const data = await listPerspectives(user.id, id);
    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.post('/api/memories/:id/perspectives', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const body = request.body as { body?: string; visibility?: string; perspectiveId?: string | null; expectedVersion?: number | null };
    const visibility = body.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED';
    const saved = await upsertPerspective(user.id, id, body.body || '', visibility, body.perspectiveId || null, body.expectedVersion);
    return reply.status(201).send(saved);
  });

  fastify.get('/api/memories/:id/collaboration-media', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await listMemoryMedia(user.id, id));
  });

  fastify.post('/api/memories/:id/media', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const memoryRows = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (!memoryRows.length || memoryRows[0].deletedAt) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    if (!(await canAccessMemory(user.id, memoryRows[0]))) {
      throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
    }
    if (memoryRows[0].relationshipId) {
      const access = await assertCollectionAccess(user.id, memoryRows[0].relationshipId);
      if (!canUploadCollectionMedia(access.member.role, access.member.status, access.rel.settings?.allowMemberMediaUploads)) {
        throw new AppError(403, 'Media uploads are turned off for members of this collection', 'FORBIDDEN');
      }
    }
    const file = await request.file();
    if (!file) throw new AppError(422, 'A file is required', 'VALIDATION_ERROR');
    const buffer = await file.toBuffer();
    const ext = path.extname(file.filename || '') || '.bin';
    const key = `user/${user.id}/${id}/${crypto.randomUUID()}${ext}`;
    await storageProvider.upload({
      filename: file.filename,
      buffer,
      size: buffer.length,
      mimeType: file.mimetype,
    }, key);
    const requestedPerspectiveId = (request.query as { perspectiveId?: string }).perspectiveId;
    const persp = requestedPerspectiveId
      ? await db.select().from(memoryPerspectives).where(and(
        eq(memoryPerspectives.id, requestedPerspectiveId),
        eq(memoryPerspectives.memoryId, id),
        eq(memoryPerspectives.userId, user.id),
      )).limit(1).then((rows) => rows[0])
      : await db.select().from(memoryPerspectives).where(and(
        eq(memoryPerspectives.memoryId, id),
        eq(memoryPerspectives.userId, user.id),
      )).limit(1).then((rows) => rows[0]);
    const saved = await addUserMedia(user.id, id, {
      url: `/api/user-media/pending`,
      mimeType: file.mimetype,
      sizeBytes: buffer.length,
      storageKey: key,
      perspectiveId: persp?.id || null,
    });
    return reply.status(201).send({ ...saved, url: `/api/user-media/${saved.id}` });
  });

  // Detach media from a memory. Imported chat assets stay in the original import.
  fastify.delete('/api/memories/:id/media/:mediaId', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, mediaId } = request.params as { id: string; mediaId: string };
    const source = (request.query as { source?: string }).source === 'user' ? 'user' : 'memory';
    const memoryRows = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    await assertOwnedMemoryAccess(user.id, memoryRows[0]);
    if (source === 'user') {
      const rows = await db.select().from(userAddedMedia).where(and(eq(userAddedMedia.id, mediaId), eq(userAddedMedia.memoryId, id))).limit(1);
      if (!rows.length) throw new AppError(404, 'Media not found', 'NOT_FOUND');
      await db.delete(userAddedMedia).where(eq(userAddedMedia.id, mediaId));
      return reply.status(204).send();
    }
    const rows = await db.select().from(memoryMedia).where(and(eq(memoryMedia.id, mediaId), eq(memoryMedia.memoryId, id))).limit(1);
    if (!rows.length) throw new AppError(404, 'Media not found', 'NOT_FOUND');
    await db.delete(memoryMedia).where(eq(memoryMedia.id, mediaId));
    return reply.status(204).send();
  });

  // Cover is an existing memory_media flag. This does not change the Memory write contract.
  fastify.patch('/api/memories/:id/media/:mediaId/cover', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, mediaId } = request.params as { id: string; mediaId: string };
    const memoryRows = await db.select().from(memories).where(eq(memories.id, id)).limit(1);
    if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    await assertOwnedMemoryAccess(user.id, memoryRows[0]);
    const rows = await db.select().from(memoryMedia).where(and(eq(memoryMedia.id, mediaId), eq(memoryMedia.memoryId, id))).limit(1);
    if (!rows.length) throw new AppError(404, 'Media not found', 'NOT_FOUND');
    await db.update(memoryMedia).set({ isCover: false }).where(eq(memoryMedia.memoryId, id));
    await db.update(memoryMedia).set({ isCover: true }).where(eq(memoryMedia.id, mediaId));
    return reply.send({ ok: true });
  });

  fastify.get('/api/user-media/:mediaId', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { mediaId } = request.params as { mediaId: string };
    const rows = await db.select().from(userAddedMedia).where(eq(userAddedMedia.id, mediaId)).limit(1);
    if (!rows.length) throw new AppError(404, 'Media not found', 'NOT_FOUND');
    const memoryRows = await db.select().from(memories).where(eq(memories.id, rows[0].memoryId)).limit(1);
    if (!memoryRows.length || !(await canAccessMemory(user.id, memoryRows[0]))) {
      throw new AppError(403, 'You do not have access to this media', 'FORBIDDEN');
    }
    if (rows[0].perspectiveId) {
      const persp = await db.select().from(memoryPerspectives).where(eq(memoryPerspectives.id, rows[0].perspectiveId)).limit(1);
      if (persp[0]?.visibility === 'PRIVATE' && persp[0].userId !== user.id) {
        throw new AppError(403, 'You do not have access to this media', 'FORBIDDEN');
      }
    }
    const buf = await storageProvider.retrieve(rows[0].storageKey);
    if (!buf) throw new AppError(404, 'Media file not found', 'NOT_FOUND');
    const width = Number((request.query as { w?: string }).w || 0);
    return sendStoredMedia(reply, buf, {
      mimeType: rows[0].mimeType,
      category: rows[0].category,
      cacheKey: `${rows[0].id}:${rows[0].createdAt.toISOString()}`,
      width,
    });
  });

  fastify.get('/api/memories/:id/questions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const data = await listQuestions(user.id, id);
    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.post('/api/memories/:id/questions/:questionId/answers', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, questionId } = request.params as { id: string; questionId: string };
    const body = request.body as { answer?: string };
    const saved = await answerQuestion(user.id, id, questionId, body.answer || '');
    return reply.status(201).send(saved);
  });

  fastify.get('/api/stories/:id/perspectives', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const story = await db.select().from(stories).where(eq(stories.id, id)).limit(1);
    if (!story.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
    await assertCollectionAccess(user.id, story[0].relationshipId);
    const chapterRows = await db.select().from(chapters).where(eq(chapters.storyId, id));
    const memoryIds = Array.from(new Set(chapterRows.flatMap((c) => (c.memoryIds as string[]) || [])));
    const data = await getPerspectivesForMemories(user.id, memoryIds);
    return reply.send({ data, meta: { total: data.length } });
  });

  // Real media for a story, grouped by the memory it belongs to. Only media
  // from THIS story's chapters' memories — never fabricated, never cross-collection.
  fastify.get('/api/stories/:id/media', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const story = await db.select().from(stories).where(eq(stories.id, id)).limit(1);
    if (!story.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
    await assertCollectionAccess(user.id, story[0].relationshipId);
    const chapterRows = await db.select().from(chapters).where(eq(chapters.storyId, id));
    const memoryIds = Array.from(new Set(chapterRows.flatMap((c) => (c.memoryIds as string[]) || [])));
    const data: Array<{ memoryId: string; media: any[] }> = [];
    for (const memoryId of memoryIds) {
      try {
        const { imported, userAdded } = await listMemoryMedia(user.id, memoryId);
        const media = [...imported, ...userAdded];
        if (media.length > 0) data.push({ memoryId, media });
      } catch {
        // Skip memories the viewer can't access (permission-filtered).
      }
    }
    return reply.send({ data, meta: { total: data.length } });
  });

  // -------------------------------------------------------------------------
  // STORY COLLABORATION (Story Contributions) — distinct from Memory
  // perspectives. Chapter-level, collection-scoped, shared/private. All access
  // is enforced server-side.
  // -------------------------------------------------------------------------
  fastify.get('/api/stories/:storyId/contributions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { storyId } = request.params as { storyId: string };
    const includeHidden = (request.query as { includeHidden?: string }).includeHidden === '1';
    const data = await listStoryContributions(user.id, storyId, { includeHidden });
    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.post('/api/stories/:storyId/chapters/:chapterId/contributions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { storyId, chapterId } = request.params as { storyId: string; chapterId: string };
    const body = request.body as { type?: string; content?: string; visibility?: string; sourceMemoryId?: string | null };
    const type = normalizeContributionType(body.type);
    const visibility: ContributionVisibility = body.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED';
    const saved = await createStoryContribution(user.id, storyId, chapterId, {
      type,
      content: body.content || '',
      visibility,
      sourceMemoryId: body.sourceMemoryId || null,
    });
    return reply.status(201).send(saved);
  });

  // Story-level user-added media contribution (multipart). Provenance stays
  // "Added to Story" — never converted into chat_media.
  fastify.post('/api/stories/:storyId/chapters/:chapterId/contributions/media', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { storyId, chapterId } = request.params as { storyId: string; chapterId: string };
    const query = request.query as { visibility?: string; sourceMemoryId?: string; content?: string };
    const file = await request.file();
    if (!file) throw new AppError(422, 'A file is required', 'VALIDATION_ERROR');
    const buffer = await file.toBuffer();
    const ext = path.extname(file.filename || '') || '.bin';
    const key = `story/${user.id}/${storyId}/${crypto.randomUUID()}${ext}`;
    await storageProvider.upload({
      filename: file.filename,
      buffer,
      size: buffer.length,
      mimeType: file.mimetype,
    }, key);
    const visibility: ContributionVisibility = query.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED';
    const saved = await createStoryContributionMedia(user.id, storyId, chapterId, {
      storageKey: key,
      mimeType: file.mimetype,
      content: query.content || null,
      visibility,
      sourceMemoryId: query.sourceMemoryId || null,
    });
    return reply.status(201).send(saved);
  });

  fastify.patch('/api/story-contributions/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const body = request.body as { content?: string; visibility?: string };
    const visibility = body.visibility === 'PRIVATE' ? 'PRIVATE' : body.visibility === 'SHARED' ? 'SHARED' : undefined;
    const saved = await updateStoryContribution(user.id, id, {
      content: body.content,
      visibility: visibility as ContributionVisibility | undefined,
    });
    return reply.send(saved);
  });

  fastify.delete('/api/story-contributions/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    await deleteStoryContribution(user.id, id);
    return reply.status(204).send();
  });

  fastify.post('/api/story-contributions/:id/moderate', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const action = (request.body as { action?: string })?.action;
    if (action !== 'approve' && action !== 'hide' && action !== 'remove') {
      throw new AppError(422, 'Unknown contribution action', 'VALIDATION_ERROR');
    }
    const saved = await moderateStoryContribution(user.id, id, action);
    return reply.send(saved);
  });

  // Serve Story-contribution media with collection + visibility access checks.
  fastify.get('/api/story-media/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const row = await resolveStoryMediaForViewer(user.id, id);
    const buf = await storageProvider.retrieve(row.mediaStorageKey as string);
    if (!buf) throw new AppError(404, 'Media file not found', 'NOT_FOUND');
    reply.header('Content-Type', row.mediaMimeType || 'application/octet-stream');
    return reply.send(buf);
  });

  fastify.get('/api/notifications', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const result = await listNotifications(user.id);
    return reply.send({
      unreadCount: result.unreadCount,
      data: result.data.map((n) => ({
        ...n,
        href: notificationDeepLink(n.type, n.entityId, (n as { collectionId?: string | null }).collectionId, (n as { anchor?: string | null }).anchor, n.entityType),
      })),
      meta: { total: result.data.length, unreadCount: result.unreadCount },
    });
  });

  fastify.post('/api/notifications/:id/read', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await markNotificationRead(user.id, id));
  });

  fastify.post('/api/notifications/read-all', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    return reply.send(await markAllNotificationsRead(user.id));
  });

  fastify.get('/api/me/collections', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const ids = await getAccessibleCollectionIds(user.id);
    return reply.send({ data: ids, meta: { total: ids.length } });
  });
}
