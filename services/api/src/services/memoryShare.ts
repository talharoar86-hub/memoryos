import { randomBytes } from 'crypto';
import path from 'path';
import { and, eq } from 'drizzle-orm';
import { createStorageProvider } from '@memoryos/storage';
import { chatMedia, comments, memories, memoryMedia, memoryPerspectives, memoryShares, userAddedMedia, users, type MemoryShareRow, type UserPreferences } from '@memoryos/database/src/schema';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { assertCollectionAccess, canAccessMemory } from './collaboration';
import { normalizeRole } from './collaborationRules';
import { resolveOmittedShareVisibility } from './preferencePolicy';
import { presentMemory } from './memoryExperience';
import {
  buildShareDocument,
  canRevokeMemoryShare,
  classifyPublicShare,
  memberShareDecision,
  parseShareSelection,
  parseShareVisibility,
  publicShareHeroAllowed,
  sealPublicShareDocument,
  type ShareSelection,
  type ShareVisibility,
} from './memoryDetailContract';
import { thumbnailMediaPath } from './imageThumbnail';
import { pageEvidenceMessages } from './memoryDetailRead';

const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: path.join(__dirname, '../../../../temp/storage/media'),
});

type MemoryRow = typeof memories.$inferSelect;

async function shareSource(memory: MemoryRow, selection: ShareSelection, authorId: string) {
  const presented = presentMemory(memory as unknown as Record<string, unknown>);
  const location = presented.locationDetail as { latitude: number | null; longitude: number | null };
  const cover = await db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, memory.id)).limit(8);
  const chosen = cover.find((item) => item.isCover) || cover[0];
  const excerpts = selection.messages
    ? (await pageEvidenceMessages(memory, { limit: 5 })).data.flatMap((message) => {
      const text = message.messageText?.trim();
      return text ? [{ senderName: message.senderName, text: text.slice(0, 180) }] : [];
    })
    : [];
  return buildShareDocument({
    title: memory.title,
    date: memory.date,
    description: memory.description,
    place: typeof presented.place === 'string' ? presented.place : null,
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
    people: Array.isArray(presented.participantNames) ? presented.participantNames.map(String) : [],
    emotion: typeof presented.emotion === 'string' ? presented.emotion : null,
    tags: Array.isArray(memory.tags) ? memory.tags.map(String) : [],
    heroUrl: chosen?.chatMediaId
      ? thumbnailMediaPath(`/api/media/chat/${chosen.chatMediaId}`, chosen.mimeType, chosen.category)
      : (chosen?.url ? thumbnailMediaPath(chosen.url, chosen.mimeType, chosen.category) : null),
    confidenceLabel: typeof presented.confidenceLabel === 'string' ? presented.confidenceLabel : null,
    messageCount: typeof presented.evidenceCount === 'number' ? presented.evidenceCount : null,
    mediaCount: cover.length,
    excerpts,
    comments: selection.comments ? await commentLines(memory.id) : [],
    privateNotes: selection.privateNotes ? await privateNoteLines(memory.id, authorId) : [],
  }, selection);
}

async function commentLines(memoryId: string) {
  const rows = await db.select().from(comments).where(and(
    eq(comments.parentType, 'MEMORY'),
    eq(comments.parentId, memoryId),
    eq(comments.state, 'ACTIVE'),
  )).limit(20);
  return rows.map((row) => ({ authorName: 'Member', text: row.body.slice(0, 180) }));
}

async function privateNoteLines(memoryId: string, authorId: string) {
  const rows = await db.select().from(memoryPerspectives).where(and(
    eq(memoryPerspectives.memoryId, memoryId),
    eq(memoryPerspectives.userId, authorId),
    eq(memoryPerspectives.visibility, 'PRIVATE'),
  )).limit(10);
  return rows.map((row) => ({ authorName: 'You', text: row.body.slice(0, 180) }));
}

function shareUrl(row: MemoryShareRow): string | null {
  if (row.visibility !== 'link' && row.visibility !== 'external') return null;
  return `/share/${row.token}`;
}

function shareError(state: 'expired' | 'revoked' | 'unavailable'): AppError {
  switch (state) {
    case 'expired':
      return new AppError(410, 'This share has expired.', 'SHARE_EXPIRED', { state });
    case 'revoked':
      return new AppError(410, 'This share was revoked.', 'SHARE_REVOKED', { state });
    case 'unavailable':
      return new AppError(404, 'This share is unavailable.', 'SHARE_UNAVAILABLE', { state });
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}

export async function createMemoryShare(userId: string, memory: MemoryRow, body: Record<string, unknown>) {
  let visibility: ShareVisibility;
  let selection: ShareSelection;
  try {
    if (body.visibility === undefined || body.visibility === null || body.visibility === '') {
      const [owner] = await db.select({ preferences: users.preferences }).from(users).where(eq(users.id, userId)).limit(1);
      visibility = resolveOmittedShareVisibility((owner?.preferences as UserPreferences | null)?.defaultSharing);
    } else {
      visibility = parseShareVisibility(body.visibility);
    }
    selection = parseShareSelection(body.selection ?? body.content);
  } catch (err) {
    throw new AppError(400, (err as Error).message, 'VALIDATION_ERROR');
  }
  const preview = await shareSource(memory, selection, userId);
  const expiresAt = visibility === 'link' || visibility === 'external'
    ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    : null;
  const inserted = await db.insert(memoryShares).values({
    memoryId: memory.id,
    createdBy: userId,
    visibility,
    token: randomBytes(24).toString('base64url'),
    selection,
    expiresAt,
    updatedAt: new Date(),
  }).returning();
  const row = inserted[0];
  return {
    shareId: row.id,
    visibility: row.visibility,
    shareUrl: shareUrl(row),
    expiresAt: row.expiresAt,
    preview,
    imageStatus: 'not_generated' as const,
    jobId: null,
  };
}

export async function previewMemoryShare(userId: string, memory: MemoryRow, body: Record<string, unknown>) {
  let selection: ShareSelection;
  try {
    selection = parseShareSelection(body.selection ?? body.content);
  } catch (err) {
    throw new AppError(400, (err as Error).message, 'VALIDATION_ERROR');
  }
  return shareSource(memory, selection, userId);
}

export async function readShareForMember(userId: string, memoryId: string, shareId: string) {
  const rows = await db.select().from(memoryShares).where(and(
    eq(memoryShares.id, shareId),
    eq(memoryShares.memoryId, memoryId),
  )).limit(1);
  if (!rows.length) throw shareError('unavailable');
  const share = rows[0];
  const mem = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  const memoryAccessible = mem.length > 0 && await canAccessMemory(userId, mem[0]);
  const visibility = parseShareVisibility(share.visibility);
  const decision = memberShareDecision({
    visibility,
    createdBy: share.createdBy,
    requesterId: userId,
    memoryAccessible,
    revoked: Boolean(share.revokedAt),
    expired: Boolean(share.expiresAt && share.expiresAt.getTime() < Date.now()),
  });
  if (decision === 'unavailable') throw shareError('unavailable');
  if (decision === 'forbidden') throw new AppError(403, 'You do not have access to this share', 'FORBIDDEN');
  const selection = parseShareSelection(share.selection);
  return {
    shareId: share.id,
    visibility: share.visibility,
    shareUrl: shareUrl(share),
    expiresAt: share.expiresAt,
    preview: await shareSource(mem[0], selection, share.createdBy),
    imageStatus: 'not_generated' as const,
    jobId: null,
  };
}

export async function revokeMemoryShare(userId: string, memoryId: string, shareId: string) {
  const rows = await db.select().from(memoryShares).where(and(
    eq(memoryShares.id, shareId),
    eq(memoryShares.memoryId, memoryId),
  )).limit(1);
  if (!rows.length) throw shareError('unavailable');
  const share = rows[0];
  const mem = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!mem.length || mem[0].deletedAt) throw shareError('unavailable');
  let allowed = false;
  if (mem[0].relationshipId) {
    try {
      const access = await assertCollectionAccess(userId, mem[0].relationshipId);
      allowed = canRevokeMemoryShare({
        requesterId: userId,
        createdBy: share.createdBy,
        memoryOwnerId: mem[0].ownerId,
        requesterRole: normalizeRole(access.member.role),
        requesterHasCollectionAccess: true,
      });
    } catch {
      allowed = false;
    }
  } else {
    allowed = userId === share.createdBy || userId === mem[0].ownerId;
  }
  if (!allowed) {
    throw new AppError(403, 'You do not have access to this share', 'FORBIDDEN');
  }
  if (!share.revokedAt) {
    await db.update(memoryShares).set({ revokedAt: new Date(), updatedAt: new Date() }).where(eq(memoryShares.id, share.id));
  }
  return { shareId: share.id, revoked: true };
}

async function openPublicShare(token: string) {
  if (!token || token.length > 128 || token.includes('/') || token.includes('\\')) {
    throw shareError('unavailable');
  }
  const rows = await db.select().from(memoryShares).where(eq(memoryShares.token, token)).limit(1);
  const share = rows[0];
  const mem = share
    ? (await db.select().from(memories).where(eq(memories.id, share.memoryId)).limit(1))[0]
    : undefined;
  const state = classifyPublicShare({
    found: Boolean(share),
    visibility: share?.visibility,
    expiresAt: share?.expiresAt,
    revokedAt: share?.revokedAt,
    memoryDeleted: !mem || Boolean(mem.deletedAt),
  });
  if (state !== 'available' || !share || !mem) throw shareError(state === 'available' ? 'unavailable' : state);
  return { share, memory: mem };
}

export async function readPublicShare(token: string) {
  const opened = await openPublicShare(token);
  const selection = parseShareSelection(opened.share.selection);
  const preview = sealPublicShareDocument(
    await shareSource(opened.memory, selection, opened.share.createdBy),
    opened.share.token,
  );
  return {
    state: 'available' as const,
    preview,
    expiresAt: opened.share.expiresAt,
  };
}

const USER_MEDIA_PATH = /^\/api\/user-media\/([0-9a-f-]{36})$/i;

async function coverBytes(memoryId: string) {
  const covers = await db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, memoryId)).limit(8);
  const cover = covers.find((item) => item.isCover) || covers[0];
  if (!cover) return null;
  if (cover.chatMediaId) {
    const media = (await db.select().from(chatMedia).where(eq(chatMedia.id, cover.chatMediaId)).limit(1))[0];
    if (!media?.storageReference) return null;
    const buffer = await storageProvider.retrieve(media.storageReference);
    if (!buffer) return null;
    return { buffer, mimeType: media.mimeType, category: media.mediaType };
  }
  const userMediaId = cover.url?.match(USER_MEDIA_PATH)?.[1];
  if (!userMediaId) return null;
  const added = (await db.select().from(userAddedMedia).where(and(
    eq(userAddedMedia.id, userMediaId),
    eq(userAddedMedia.memoryId, memoryId),
  )).limit(1))[0];
  if (!added?.storageKey) return null;
  if (added.perspectiveId) {
    const perspective = (await db.select().from(memoryPerspectives).where(eq(memoryPerspectives.id, added.perspectiveId)).limit(1))[0];
    if (perspective?.visibility === 'PRIVATE') return null;
  }
  const buffer = await storageProvider.retrieve(added.storageKey);
  if (!buffer) return null;
  return { buffer, mimeType: added.mimeType, category: added.category };
}

export async function readPublicShareHero(token: string) {
  const opened = await openPublicShare(token);
  const selection = parseShareSelection(opened.share.selection);
  const file = selection.hero ? await coverBytes(opened.memory.id) : null;
  if (!publicShareHeroAllowed({
    state: 'available',
    heroSelected: selection.hero,
    mediaBelongsToMemory: Boolean(file),
  }) || !file) {
    throw shareError('unavailable');
  }
  return file;
}
