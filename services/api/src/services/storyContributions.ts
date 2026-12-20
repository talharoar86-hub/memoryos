import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { stories, chapters, memories, users, storyContributions } from '@memoryos/database/src/schema';
import { assertCollectionAccess, emitCollaborationEvent } from './collaboration';
import { canSuggestStory, displayNameFor } from './collaborationRules';

export type ContributionType = 'TEXT' | 'NOTE' | 'MEDIA' | 'PERSPECTIVE' | 'MEMORY' | 'PHOTO' | 'VOICE';
export type ContributionModeration = 'approve' | 'hide' | 'remove';
export type ContributionVisibility = 'SHARED' | 'PRIVATE';

type StoryRow = typeof stories.$inferSelect;
type ContributionRow = typeof storyContributions.$inferSelect;

function inferCategory(mime: string): string {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'file';
}

/**
 * Load a story and assert the user can access its collection. Story
 * collaboration is ALWAYS collection-scoped (collectionId === relationshipId).
 */
export async function assertStoryAccess(userId: string, storyId: string): Promise<StoryRow> {
  const rows = await db.select().from(stories).where(eq(stories.id, storyId)).limit(1);
  if (!rows.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
  await assertCollectionAccess(userId, rows[0].relationshipId);
  return rows[0];
}

// A contribution is visible if the viewer authored it, or it is SHARED.
export function normalizeContributionType(type: string | undefined): ContributionType {
  if (!type) return 'TEXT';
  switch (type) {
    case 'TEXT':
    case 'NOTE':
    case 'MEDIA':
    case 'PERSPECTIVE':
    case 'MEMORY':
    case 'PHOTO':
    case 'VOICE':
      return type;
    default:
      throw new AppError(422, 'Unknown contribution type', 'VALIDATION_ERROR');
  }
}

function canViewContribution(viewerUserId: string, c: { userId: string; visibility: string }): boolean {
  if (c.userId === viewerUserId) return true;
  return c.visibility === 'SHARED';
}

function shapeContribution(row: ContributionRow, viewerUserId: string, author: { name?: string | null; email?: string | null; avatarUrl?: string | null } | undefined) {
  return {
    id: row.id,
    storyId: row.storyId,
    chapterId: row.chapterId,
    userId: row.userId,
    type: row.type as ContributionType,
    content: row.content,
    visibility: row.visibility as ContributionVisibility,
    sourceMemoryId: row.sourceMemoryId,
    // Story-level user-added media. Provenance is explicitly "Added to Story".
    media: row.mediaStorageKey
      ? {
          url: `/api/story-media/${row.id}`,
          mimeType: row.mediaMimeType,
          category: row.mediaCategory,
          source: 'STORY_CONTRIBUTION' as const,
        }
      : null,
    status: row.status,
    isYou: row.userId === viewerUserId,
    displayName: displayNameFor(author || {}, row.userId === viewerUserId ? 'You' : 'Member'),
    avatarUrl: author?.avatarUrl || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * List all contributions for a story the viewer is allowed to see, in ONE
 * batched read (+ a single users lookup) — no N+1 per contribution.
 * PRIVATE contributions from other members are never returned.
 */
export async function listStoryContributions(userId: string, storyId: string, options?: { includeHidden?: boolean }) {
  const story = await assertStoryAccess(userId, storyId);
  const access = await assertCollectionAccess(userId, story.relationshipId);
  const isOwner = access.member.role === 'OWNER';
  const rows = await db.select().from(storyContributions).where(eq(storyContributions.storyId, storyId)).orderBy(desc(storyContributions.createdAt));

  const visible = rows.filter((r) => {
    if (r.status === 'DELETED') return false;
    if (!canViewContribution(userId, r)) return false;
    if (r.status === 'ACTIVE') return true;
    if (r.status === 'PENDING') return isOwner || r.userId === userId;
    if (r.status === 'HIDDEN') return Boolean(options?.includeHidden) && (isOwner || r.userId === userId);
    return false;
  });
  const userIds = Array.from(new Set(visible.map((r) => r.userId)));
  const userRows = userIds.length ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  return visible.map((r) => shapeContribution(r, userId, userMap.get(r.userId)));
}

/**
 * Validate that a chapter (if provided) belongs to this story, and that an
 * optional source memory belongs to the SAME collection (no cross-collection).
 */
async function validateChapterAndMemory(story: StoryRow, chapterId: string | null | undefined, sourceMemoryId: string | null | undefined) {
  if (chapterId) {
    const ch = await db.select().from(chapters).where(eq(chapters.id, chapterId)).limit(1);
    if (!ch.length || ch[0].storyId !== story.id) {
      throw new AppError(422, 'Chapter does not belong to this story', 'VALIDATION_ERROR');
    }
  }
  if (sourceMemoryId) {
    const mem = await db.select().from(memories).where(eq(memories.id, sourceMemoryId)).limit(1);
    if (!mem.length || mem[0].relationshipId !== story.relationshipId) {
      // Never allow a contribution in collection A to reference a memory in B.
      throw new AppError(422, 'Source memory is not in this collection', 'VALIDATION_ERROR');
    }
  }
}

async function emitContributionEvent(story: StoryRow, userId: string, contributionId: string, chapterId: string | null) {
  try {
    await emitCollaborationEvent({
      collectionId: story.relationshipId,
      actorUserId: userId,
      eventType: 'STORY_CONTRIBUTION_ADDED',
      entityType: 'STORY',
      entityId: story.id,
      metadata: { contributionId, chapterId },
    });
  } catch {
    // Activity is best-effort; never fail the contribution because of it.
  }
}

export async function createStoryContribution(
  userId: string,
  storyId: string,
  chapterId: string | null,
  input: { type: ContributionType; content: string; visibility: ContributionVisibility; sourceMemoryId?: string | null },
) {
  const story = await assertStoryAccess(userId, storyId);
  const access = await assertCollectionAccess(userId, story.relationshipId);
  if (!canSuggestStory(access.member.role, access.member.status)) {
    throw new AppError(403, 'You cannot add to this story', 'FORBIDDEN');
  }
  const type = normalizeContributionType(input.type);
  const content = (input.content || '').trim();
  if (type === 'MEMORY' && !input.sourceMemoryId) {
    throw new AppError(422, 'Choose a memory to add', 'VALIDATION_ERROR');
  }
  if (!content && type !== 'MEMORY') throw new AppError(422, 'Write something to add to this story', 'VALIDATION_ERROR');
  const visibility: ContributionVisibility = input.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED';

  await validateChapterAndMemory(story, chapterId, input.sourceMemoryId);

  const [row] = await db.insert(storyContributions).values({
    storyId,
    chapterId: chapterId || null,
    collectionId: story.relationshipId,
    userId,
    type,
    content,
    visibility,
    sourceMemoryId: input.sourceMemoryId || null,
  }).returning();

  await emitContributionEvent(story, userId, row.id, chapterId || null);
  return shapeContribution(row, userId, undefined);
}

export async function createStoryContributionMedia(
  userId: string,
  storyId: string,
  chapterId: string | null,
  input: {
    storageKey: string;
    mimeType: string;
    content?: string | null;
    visibility: ContributionVisibility;
    sourceMemoryId?: string | null;
  },
) {
  const story = await assertStoryAccess(userId, storyId);
  const access = await assertCollectionAccess(userId, story.relationshipId);
  if (!canSuggestStory(access.member.role, access.member.status)) {
    throw new AppError(403, 'You cannot add to this story', 'FORBIDDEN');
  }
  const visibility: ContributionVisibility = input.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED';
  await validateChapterAndMemory(story, chapterId, input.sourceMemoryId);

  const [row] = await db.insert(storyContributions).values({
    storyId,
    chapterId: chapterId || null,
    collectionId: story.relationshipId,
    userId,
    type: input.mimeType.startsWith('audio/') ? 'VOICE' : input.mimeType.startsWith('image/') ? 'PHOTO' : 'MEDIA',
    content: (input.content || '').trim() || null,
    visibility,
    sourceMemoryId: input.sourceMemoryId || null,
    mediaStorageKey: input.storageKey,
    mediaUrl: '/api/story-media/pending',
    mediaMimeType: input.mimeType,
    mediaCategory: inferCategory(input.mimeType),
  }).returning();

  await emitContributionEvent(story, userId, row.id, chapterId || null);
  return shapeContribution(row, userId, undefined);
}

export async function updateStoryContribution(
  userId: string,
  contributionId: string,
  input: { content?: string; visibility?: ContributionVisibility },
) {
  const rows = await db.select().from(storyContributions).where(eq(storyContributions.id, contributionId)).limit(1);
  if (!rows.length || rows[0].status === 'DELETED') throw new AppError(404, 'Contribution not found', 'NOT_FOUND');
  const row = rows[0];
  // Only the author may edit their own contribution (V1 rule).
  if (row.userId !== userId) throw new AppError(403, 'You can only edit your own contribution', 'FORBIDDEN');
  // Still require collection access (defence in depth).
  await assertCollectionAccess(userId, row.collectionId);

  const patch: Partial<ContributionRow> = { updatedAt: new Date() };
  if (typeof input.content === 'string') {
    const trimmed = input.content.trim();
    if (!trimmed && row.type !== 'MEDIA') throw new AppError(422, 'Content cannot be empty', 'VALIDATION_ERROR');
    patch.content = trimmed || null;
  }
  if (input.visibility === 'SHARED' || input.visibility === 'PRIVATE') {
    patch.visibility = input.visibility;
  }

  const [updated] = await db.update(storyContributions).set(patch).where(eq(storyContributions.id, contributionId)).returning();
  return shapeContribution(updated, userId, undefined);
}

export async function deleteStoryContribution(userId: string, contributionId: string) {
  const rows = await db.select().from(storyContributions).where(eq(storyContributions.id, contributionId)).limit(1);
  if (!rows.length || rows[0].status === 'DELETED') throw new AppError(404, 'Contribution not found', 'NOT_FOUND');
  const row = rows[0];
  if (row.userId !== userId) throw new AppError(403, 'You can only delete your own contribution', 'FORBIDDEN');
  await assertCollectionAccess(userId, row.collectionId);
  await db.update(storyContributions).set({ status: 'DELETED', updatedAt: new Date() }).where(eq(storyContributions.id, contributionId));
  return { id: contributionId, deleted: true };
}

export async function moderateStoryContribution(
  userId: string,
  contributionId: string,
  action: ContributionModeration,
) {
  const rows = await db.select().from(storyContributions).where(eq(storyContributions.id, contributionId)).limit(1);
  if (!rows.length || rows[0].status === 'DELETED') throw new AppError(404, 'Contribution not found', 'NOT_FOUND');
  const row = rows[0];
  const access = await assertCollectionAccess(userId, row.collectionId);
  const isOwner = access.member.role === 'OWNER';
  const isAuthor = row.userId === userId;
  if (!isOwner && !isAuthor) throw new AppError(403, 'You cannot change this contribution', 'FORBIDDEN');
  if (action === 'approve' && !isOwner) throw new AppError(403, 'Only the owner can approve a contribution', 'FORBIDDEN');

  const status = action === 'approve' ? 'ACTIVE' : action === 'hide' ? 'HIDDEN' : 'DELETED';
  const [updated] = await db.update(storyContributions).set({ status, updatedAt: new Date() }).where(eq(storyContributions.id, contributionId)).returning();
  if (status === 'DELETED') return { id: contributionId, deleted: true as const };
  return shapeContribution(updated, userId, undefined);
}

/**
 * For a media contribution, resolve the row after enforcing access + visibility.
 * Used by the media-serving route. Returns the row (with storageKey) or throws.
 */
export async function resolveStoryMediaForViewer(userId: string, contributionId: string): Promise<ContributionRow> {
  const rows = await db.select().from(storyContributions).where(eq(storyContributions.id, contributionId)).limit(1);
  if (!rows.length || rows[0].status === 'DELETED' || !rows[0].mediaStorageKey) {
    throw new AppError(404, 'Media not found', 'NOT_FOUND');
  }
  const row = rows[0];
  await assertCollectionAccess(userId, row.collectionId);
  if (!canViewContribution(userId, row)) {
    throw new AppError(403, 'You do not have access to this media', 'FORBIDDEN');
  }
  return row;
}

/**
 * SHARED, active TEXT/NOTE contributions for a story — server-internal input for
 * Story regeneration. PRIVATE contributions are NEVER included so they cannot
 * leak into shared AI narrative. Returns author display names for attribution.
 */
export async function getSharedContributionsForRegeneration(storyId: string) {
  const rows = await db.select().from(storyContributions).where(
    and(
      eq(storyContributions.storyId, storyId),
      eq(storyContributions.status, 'ACTIVE'),
      eq(storyContributions.visibility, 'SHARED'),
    ),
  );
  const textual = rows.filter((r) => (r.type === 'TEXT' || r.type === 'NOTE') && (r.content || '').trim());
  if (textual.length === 0) return [];
  const userIds = Array.from(new Set(textual.map((r) => r.userId)));
  const userRows = userIds.length ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));
  return textual.map((r) => ({
    type: r.type as 'TEXT' | 'NOTE',
    content: (r.content || '').trim(),
    author: displayNameFor(userMap.get(r.userId) || {}, 'Member'),
    sourceMemoryId: r.sourceMemoryId,
  }));
}
