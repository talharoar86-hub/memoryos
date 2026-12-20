import crypto from 'crypto';
import path from 'path';
import { FastifyInstance } from 'fastify';
import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm';
import { createStorageProvider } from '@memoryos/storage';
import {
  chapters,
  chatImports,
  chatParticipants,
  collectionInvites,
  memories,
  memoryMedia,
  memoryPeople,
  stories,
  storyContributions,
  userAddedMedia,
} from '@memoryos/database/src/schema';
import type { CollectionSettings } from '@memoryos/database/src/schema';
import { db } from '../lib/db';
import { loadGenerationTone } from './generationTone';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { assertCollectionAccess } from './collaboration';
import { canPublishStory, canReviewSuggestions } from './collaborationRules';
import { assertStoryAccess, listStoryContributions } from './storyContributions';
import { generateStoryForUser, getStoryAIRouter } from './storyGeneration';
import { resolveNamesInText, type ParticipantIdentity } from './identity';
import { notDeletedMemorySql } from './memoryExperience';

const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: path.join(__dirname, '../../../../temp/storage/media'),
});

type StoryRow = typeof stories.$inferSelect;
type ChapterRow = typeof chapters.$inferSelect;
type AssistAction = 'rewrite' | 'warmer' | 'concise' | 'expand' | 'playful' | 'romantic' | 'regenerate' | 'custom';
type HeroKind = 'photo' | 'video' | 'none';
type StoryStyle = 'personal' | 'warm' | 'romantic' | 'funny' | 'minimal';
type StoryLength = 'short' | 'medium' | 'detailed';
type StoryVoice = 'neutral' | 'first_person' | 'our_story';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asId(value: unknown): string | null {
  return typeof value === 'string' && UUID_RE.test(value) ? value : null;
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function parseStyle(value: unknown): StoryStyle | null {
  switch (value) {
    case 'personal':
    case 'warm':
    case 'romantic':
    case 'funny':
    case 'minimal':
      return value;
    default:
      return null;
  }
}

function parseLength(value: unknown): StoryLength | null {
  switch (value) {
    case 'short':
    case 'medium':
    case 'detailed':
      return value;
    default:
      return null;
  }
}

function parseVoice(value: unknown): StoryVoice | null {
  switch (value) {
    case 'neutral':
    case 'first_person':
    case 'our_story':
      return value;
    default:
      return null;
  }
}

function parseHero(value: unknown): HeroKind | null {
  switch (value) {
    case 'photo':
    case 'video':
    case 'none':
      return value;
    default:
      return null;
  }
}

function parseAction(value: unknown): AssistAction {
  switch (value) {
    case 'rewrite':
    case 'warmer':
    case 'concise':
    case 'expand':
    case 'playful':
    case 'romantic':
    case 'regenerate':
    case 'custom':
      return value;
    default:
      throw new AppError(422, 'Unknown writing action', 'VALIDATION_ERROR');
  }
}

async function requireUser(request: AuthenticatedRequest) {
  if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
  return resolveMemoryOsUser(request);
}

async function editorAccess(userId: string, storyId: string) {
  const story = await assertStoryAccess(userId, storyId);
  const access = await assertCollectionAccess(userId, story.relationshipId);
  const canEdit = canPublishStory(access.member.role, access.member.status);
  return {
    story,
    access,
    canEdit,
    canModerate: access.member.role === 'OWNER',
    canReviewSuggestions: canReviewSuggestions(access.member.role, access.member.status),
    canDelete: access.member.role === 'OWNER',
  };
}

function lineageOf(story: StoryRow): string {
  return story.lineageId || story.id;
}

async function findDraft(lineageId: string): Promise<StoryRow | null> {
  const rows = await db.select().from(stories).where(and(
    eq(stories.lineageId, lineageId),
    eq(stories.publication, 'DRAFT'),
  )).limit(1);
  return rows[0] || null;
}

async function cloneStoryAsDraft(source: StoryRow, userId: string): Promise<StoryRow> {
  const lineageId = lineageOf(source);
  try {
    return await db.transaction(async (tx) => {
      if (!source.lineageId) {
        await tx.update(stories).set({ lineageId }).where(eq(stories.id, source.id));
      }
      const existing = await tx.select().from(stories).where(and(
        eq(stories.lineageId, lineageId),
        eq(stories.publication, 'DRAFT'),
      )).limit(1);
      if (existing[0]) return existing[0];

      const versions = await tx.select({ version: stories.version }).from(stories).where(eq(stories.lineageId, lineageId));
      const nextVersion = versions.reduce((max, row) => Math.max(max, row.version || 0), 0) + 1;
      const draftId = crypto.randomUUID();
      const [draft] = await tx.insert(stories).values({
        id: draftId,
        relationshipId: source.relationshipId,
        userId,
        title: source.title,
        subtitle: source.subtitle,
        coverImageUrl: source.coverImageUrl,
        coverMediaId: source.coverMediaId,
        coverStorageKey: source.coverStorageKey,
        themeId: source.themeId,
        sourceImportId: source.sourceImportId,
        participantSnapshot: source.participantSnapshot,
        status: source.status === 'GENERATING' ? 'READY' : source.status,
        version: nextVersion,
        generationMetadata: source.generationMetadata,
        style: source.style,
        length: source.length,
        narrativePerspective: source.narrativePerspective,
        ending: source.ending,
        publication: 'DRAFT',
        lineageId,
        basedOnId: source.id,
        updatedAt: new Date(),
      }).returning();

      const chapterRows = await tx.select().from(chapters).where(eq(chapters.storyId, source.id)).orderBy(asc(chapters.orderIndex));
      const idMap = new Map<string, string>();
      if (chapterRows.length) {
        await tx.insert(chapters).values(chapterRows.map((chapter) => {
          const id = crypto.randomUUID();
          idMap.set(chapter.id, id);
          return { ...chapter, id, storyId: draftId };
        }));
      }

      const contributionRows = await tx.select().from(storyContributions).where(and(
        eq(storyContributions.storyId, source.id),
        ne(storyContributions.status, 'DELETED'),
      ));
      if (contributionRows.length) {
        await tx.insert(storyContributions).values(contributionRows.map((row) => ({
          ...row,
          id: crypto.randomUUID(),
          storyId: draftId,
          chapterId: row.chapterId ? (idMap.get(row.chapterId) || null) : null,
          updatedAt: new Date(),
        })));
      }
      return draft;
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('stories_one_draft_per_lineage') || message.includes('duplicate key')) {
      const existing = await findDraft(lineageId);
      if (existing) return existing;
    }
    throw err;
  }
}

async function draftForEdit(userId: string, storyId: string): Promise<StoryRow> {
  const { story, canEdit } = await editorAccess(userId, storyId);
  if (!canEdit) throw new AppError(403, 'You cannot edit this story', 'FORBIDDEN');
  if (story.publication === 'ARCHIVED') throw new AppError(409, 'This story is archived', 'ARCHIVED');
  // Editing updates this story. A new version is only created by generating one.
  if (story.publication === 'DRAFT' || story.publication === 'CURRENT') return story;
  const current = await db.select().from(stories).where(and(
    eq(stories.lineageId, lineageOf(story)),
    eq(stories.publication, 'CURRENT'),
  )).limit(1);
  return current[0] || story;
}

function shapeStory(story: StoryRow) {
  return {
    id: story.id,
    relationshipId: story.relationshipId,
    title: story.title,
    subtitle: story.subtitle,
    coverImageUrl: story.coverImageUrl,
    coverMediaId: story.coverMediaId,
    style: story.style,
    length: story.length,
    narrativePerspective: story.narrativePerspective,
    ending: story.ending || {},
    publication: story.publication,
    version: story.version,
    status: story.status,
    lineageId: story.lineageId,
    basedOnId: story.basedOnId,
    sourceImportId: story.sourceImportId,
    createdAt: story.createdAt,
    updatedAt: story.updatedAt,
  };
}

function shapeChapter(chapter: ChapterRow) {
  return {
    id: chapter.id,
    storyId: chapter.storyId,
    title: chapter.title,
    summary: chapter.summary,
    narrative: chapter.narrative,
    description: chapter.description,
    memoryIds: stringList(chapter.memoryIds),
    mediaIds: stringList(chapter.mediaIds),
    perspectiveIds: stringList(chapter.perspectiveIds),
    heroMediaId: chapter.heroMediaId,
    heroKind: chapter.heroKind,
    orderIndex: chapter.orderIndex,
  };
}

async function loadIdentities(relationshipId: string): Promise<ParticipantIdentity[]> {
  const relImports = await db.select({ id: chatImports.id }).from(chatImports).where(eq(chatImports.relationshipId, relationshipId));
  const ids = relImports.map((row) => row.id);
  if (!ids.length) return [];
  const participants = await db.select().from(chatParticipants).where(inArray(chatParticipants.importId, ids));
  return participants as ParticipantIdentity[];
}

async function loadSources(story: StoryRow, chapterRows: ChapterRow[], identities: ParticipantIdentity[]) {
  const memoryIds = Array.from(new Set(chapterRows.flatMap((chapter) => stringList(chapter.memoryIds))));
  if (!memoryIds.length) return [];
  const rows = await db.select().from(memories).where(and(
    inArray(memories.id, memoryIds),
    eq(memories.relationshipId, story.relationshipId),
    notDeletedMemorySql,
  ));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return memoryIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    const description = resolveNamesInText(row.description || '', identities);
    const location = row.placeName || (row.location as { name?: string } | null)?.name || null;
    return [{
      id: row.id,
      title: resolveNamesInText(row.title, identities),
      date: row.date,
      location,
      tags: stringList(row.tags),
      snippet: description.length > 240 ? `${description.slice(0, 240).trim()}…` : description,
    }];
  });
}

function importedMediaUrl(row: { chatMediaId: string | null; url: string | null }): string | null {
  if (row.chatMediaId) return `/api/media/chat/${row.chatMediaId}`;
  if (row.url && row.url.startsWith('/api/')) return row.url;
  return row.url || null;
}

async function loadMedia(chapterRows: ChapterRow[]) {
  const memoryIds = Array.from(new Set(chapterRows.flatMap((chapter) => stringList(chapter.memoryIds))));
  if (!memoryIds.length) return [];
  const [imported, added] = await Promise.all([
    db.select().from(memoryMedia).where(inArray(memoryMedia.memoryId, memoryIds)),
    db.select().from(userAddedMedia).where(inArray(userAddedMedia.memoryId, memoryIds)),
  ]);
  const items = [
    ...imported.flatMap((row) => {
      const url = importedMediaUrl(row);
      if (!url) return [];
      return [{
        id: row.id,
        memoryId: row.memoryId,
        url,
        mimeType: row.mimeType,
        category: row.category,
      }];
    }),
    ...added.flatMap((row) => {
      if (!row.url) return [];
      return [{
        id: row.id,
        memoryId: row.memoryId,
        url: row.url,
        mimeType: row.mimeType,
        category: row.category,
      }];
    }),
  ];
  return items;
}

async function editorDocument(userId: string, storyId: string) {
  const loaded = await editorAccess(userId, storyId);
  const lineageId = lineageOf(loaded.story);
  const editable = loaded.story;
  const draft = editable.publication === 'DRAFT' ? editable : await findDraft(lineageId);
  const [chapterRows, versionRows, identities, contributions] = await Promise.all([
    db.select().from(chapters).where(eq(chapters.storyId, editable.id)).orderBy(asc(chapters.orderIndex)),
    db.select({
      id: stories.id,
      version: stories.version,
      publication: stories.publication,
      title: stories.title,
      status: stories.status,
      createdAt: stories.createdAt,
      updatedAt: stories.updatedAt,
    }).from(stories).where(or(eq(stories.lineageId, lineageId), eq(stories.id, lineageId))).orderBy(desc(stories.version)),
    loadIdentities(editable.relationshipId),
    listStoryContributions(userId, editable.id, { includeHidden: true }),
  ]);
  const [sources, media] = await Promise.all([
    loadSources(editable, chapterRows, identities),
    loadMedia(chapterRows),
  ]);
  const current = versionRows.find((row) => row.publication === 'CURRENT');
  const pendingInvite = await db.select({ id: collectionInvites.id }).from(collectionInvites).where(and(
    eq(collectionInvites.collectionId, editable.relationshipId),
    eq(collectionInvites.status, 'PENDING'),
  )).limit(1);
  const settings = (loaded.access.rel.settings || {}) as CollectionSettings;
  const activeMembers = loaded.access.members.filter((member) => member.status === 'ACTIVE');
  const sharingMode = pendingInvite.length
    ? 'link'
    : settings.defaultVisibility === 'PRIVATE' && activeMembers.length <= 1
      ? 'private'
      : 'members';

  const memoryCount = new Set(chapterRows.flatMap((chapter) => stringList(chapter.memoryIds))).size;
  return {
    story: shapeStory(editable),
    chapters: chapterRows.map(shapeChapter),
    sources,
    media,
    contributions,
    versions: versionRows.filter((row) => row.status !== 'GENERATING' || row.publication === 'DRAFT'),
    currentId: current?.id || null,
    draftId: draft?.id || null,
    mode: editable.publication === 'DRAFT' ? 'draft' as const : 'current' as const,
    permissions: {
      canEdit: loaded.canEdit,
      canModerate: loaded.canModerate,
      canReviewSuggestions: loaded.canReviewSuggestions,
      canDelete: loaded.canDelete,
      role: loaded.access.member.role,
    },
    sharing: {
      mode: sharingMode,
      label: sharingMode === 'link' ? 'Invite link' : sharingMode === 'members' ? 'Members only' : 'Private',
      settingsPath: `/collection/${editable.relationshipId}/settings`,
      invitePath: `/collection/${editable.relationshipId}/invite`,
    },
    members: activeMembers.map((member) => ({
      userId: member.userId,
      displayName: member.displayName || 'Member',
      isYou: member.userId === userId,
      role: member.role,
    })),
    stats: {
      chapters: chapterRows.length,
      memories: memoryCount,
      media: media.length,
      createdAt: editable.createdAt,
      updatedAt: editable.updatedAt,
    },
  };
}

async function requireChapter(storyId: string, chapterId: string): Promise<ChapterRow> {
  const rows = await db.select().from(chapters).where(and(eq(chapters.id, chapterId), eq(chapters.storyId, storyId))).limit(1);
  if (!rows[0]) throw new AppError(404, 'Chapter not found', 'NOT_FOUND');
  return rows[0];
}

async function assertMemories(relationshipId: string, ids: string[]) {
  if (!ids.length) return;
  const unique = Array.from(new Set(ids));
  const rows = await db.select({ id: memories.id }).from(memories).where(and(
    inArray(memories.id, unique),
    eq(memories.relationshipId, relationshipId),
    notDeletedMemorySql,
  ));
  if (rows.length !== unique.length) throw new AppError(422, 'A memory is not in this collection', 'VALIDATION_ERROR');
}

async function touch(storyId: string) {
  await db.update(stories).set({ updatedAt: new Date() }).where(eq(stories.id, storyId));
}

export function storyEditorRoutes(fastify: FastifyInstance) {
  fastify.get('/api/stories/:id/editor', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await editorDocument(user.id, id));
  });

  fastify.post('/api/stories/:id/draft', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const draft = await draftForEdit(user.id, id);
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.patch('/api/stories/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const draft = await draftForEdit(user.id, id);
    const body = (request.body || {}) as Record<string, unknown>;
    const patch: Partial<StoryRow> = { updatedAt: new Date() };
    if (typeof body.title === 'string') {
      const title = clip(body.title, 255);
      if (!title) throw new AppError(422, 'A story needs a title', 'VALIDATION_ERROR');
      patch.title = title;
    }
    if ('subtitle' in body) patch.subtitle = clip(body.subtitle, 500);
    const style = parseStyle(body.style);
    const length = parseLength(body.length);
    const voice = parseVoice(body.narrativePerspective);
    if (body.style !== undefined && !style) throw new AppError(422, 'Unknown story style', 'VALIDATION_ERROR');
    if (body.length !== undefined && !length) throw new AppError(422, 'Unknown story length', 'VALIDATION_ERROR');
    if (body.narrativePerspective !== undefined && !voice) throw new AppError(422, 'Unknown narrative perspective', 'VALIDATION_ERROR');
    if (style) patch.style = style;
    if (length) patch.length = length;
    if (voice) patch.narrativePerspective = voice;
    if (body.ending && typeof body.ending === 'object') {
      const ending = body.ending as Record<string, unknown>;
      const memoryId = ending.memoryId ? asId(ending.memoryId) : null;
      if (ending.memoryId && !memoryId) throw new AppError(422, 'Choose a memory from this collection', 'VALIDATION_ERROR');
      if (memoryId) await assertMemories(draft.relationshipId, [memoryId]);
      const media = await loadMedia(await db.select().from(chapters).where(eq(chapters.storyId, draft.id)));
      const mediaId = typeof ending.mediaId === 'string' ? ending.mediaId : null;
      const chosen = mediaId ? media.find((item) => item.id === mediaId) : null;
      if (mediaId && !chosen) throw new AppError(422, 'That photo is not in this story', 'VALIDATION_ERROR');
      patch.ending = {
        paragraph: clip(ending.paragraph, 2000),
        quote: clip(ending.quote, 300),
        memoryId,
        mediaId: chosen?.id || null,
        mediaUrl: chosen?.url || null,
      };
    }
    if (body.removeCover === true) {
      patch.coverImageUrl = null;
      patch.coverMediaId = null;
      patch.coverStorageKey = null;
    } else if (typeof body.coverMediaId === 'string') {
      const chapterRows = await db.select().from(chapters).where(eq(chapters.storyId, draft.id));
      const media = await loadMedia(chapterRows);
      const chosen = media.find((item) => item.id === body.coverMediaId);
      if (!chosen) throw new AppError(422, 'Choose a cover from this story', 'VALIDATION_ERROR');
      patch.coverImageUrl = chosen.url;
      patch.coverMediaId = chosen.id;
      patch.coverStorageKey = null;
    }
    await db.update(stories).set(patch).where(eq(stories.id, draft.id));
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.post('/api/stories/:id/chapters', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const draft = await draftForEdit(user.id, id);
    const body = (request.body || {}) as Record<string, unknown>;
    const existing = await db.select({ orderIndex: chapters.orderIndex }).from(chapters).where(eq(chapters.storyId, draft.id));
    const orderIndex = existing.reduce((max, row) => Math.max(max, row.orderIndex), -1) + 1;
    await db.insert(chapters).values({
      storyId: draft.id,
      title: clip(body.title, 255) || 'New chapter',
      summary: clip(body.summary, 500),
      narrative: '',
      description: '',
      memoryIds: [],
      mediaIds: [],
      perspectiveIds: [],
      heroKind: 'none',
      orderIndex,
    });
    await touch(draft.id);
    return reply.status(201).send(await editorDocument(user.id, draft.id));
  });

  fastify.patch('/api/stories/:id/chapters/:chapterId', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, chapterId } = request.params as { id: string; chapterId: string };
    const draft = await draftForEdit(user.id, id);
    const chapter = await requireChapter(draft.id, chapterId);
    const body = (request.body || {}) as Record<string, unknown>;
    const patch: Partial<ChapterRow> = {};
    if (typeof body.title === 'string') {
      const title = clip(body.title, 255);
      if (!title) throw new AppError(422, 'A chapter needs a title', 'VALIDATION_ERROR');
      patch.title = title;
    }
    if ('summary' in body) patch.summary = clip(body.summary, 500);
    if ('narrative' in body) {
      patch.narrative = typeof body.narrative === 'string' ? body.narrative.slice(0, 20000) : '';
      patch.description = (patch.narrative || '').slice(0, 280);
    }
    if ('heroKind' in body) {
      const heroKind = parseHero(body.heroKind);
      if (!heroKind) throw new AppError(422, 'Unknown chapter hero', 'VALIDATION_ERROR');
      patch.heroKind = heroKind;
      if (heroKind === 'none') patch.heroMediaId = null;
    }
    if (typeof body.heroMediaId === 'string' || body.heroMediaId === null) {
      patch.heroMediaId = typeof body.heroMediaId === 'string' ? body.heroMediaId : null;
    }
    if (body.memoryIds) {
      const memoryIds = stringList(body.memoryIds).filter((item) => UUID_RE.test(item));
      await assertMemories(draft.relationshipId, memoryIds);
      patch.memoryIds = memoryIds;
    }
    if (body.mediaIds) {
      const requested = stringList(body.mediaIds);
      const memoryIds = stringList(patch.memoryIds || chapter.memoryIds);
      const available = await loadMedia([{ ...chapter, memoryIds } as ChapterRow]);
      const allowed = new Set(available.map((item) => item.id));
      patch.mediaIds = requested.filter((item) => allowed.has(item));
    }
    if (Object.keys(patch).length) {
      await db.update(chapters).set(patch).where(eq(chapters.id, chapter.id));
      await touch(draft.id);
    }
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.delete('/api/stories/:id/chapters/:chapterId', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, chapterId } = request.params as { id: string; chapterId: string };
    const draft = await draftForEdit(user.id, id);
    await requireChapter(draft.id, chapterId);
    await db.transaction(async (tx) => {
      await tx.delete(chapters).where(and(eq(chapters.id, chapterId), eq(chapters.storyId, draft.id)));
      const rest = await tx.select({ id: chapters.id }).from(chapters).where(eq(chapters.storyId, draft.id)).orderBy(asc(chapters.orderIndex));
      for (let index = 0; index < rest.length; index += 1) {
        await tx.update(chapters).set({ orderIndex: index }).where(eq(chapters.id, rest[index].id));
      }
    });
    await touch(draft.id);
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.post('/api/stories/:id/chapters/:chapterId/duplicate', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, chapterId } = request.params as { id: string; chapterId: string };
    const draft = await draftForEdit(user.id, id);
    const chapter = await requireChapter(draft.id, chapterId);
    const existing = await db.select({ orderIndex: chapters.orderIndex }).from(chapters).where(eq(chapters.storyId, draft.id));
    const orderIndex = existing.reduce((max, row) => Math.max(max, row.orderIndex), -1) + 1;
    await db.insert(chapters).values({
      ...chapter,
      id: crypto.randomUUID(),
      title: `${chapter.title} copy`.slice(0, 255),
      orderIndex,
    });
    await touch(draft.id);
    return reply.status(201).send(await editorDocument(user.id, draft.id));
  });

  fastify.post('/api/stories/:id/chapters/reorder', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const draft = await draftForEdit(user.id, id);
    const ids = stringList((request.body as { ids?: unknown })?.ids);
    await db.transaction(async (tx) => {
      const rows = await tx.select({ id: chapters.id }).from(chapters).where(eq(chapters.storyId, draft.id));
      const known = new Set(rows.map((row) => row.id));
      if (ids.length !== known.size || ids.some((chapterId) => !known.has(chapterId))) {
        throw new AppError(422, 'Chapter order is out of date. Refresh and try again.', 'VALIDATION_ERROR');
      }
      for (let index = 0; index < ids.length; index += 1) {
        await tx.update(chapters).set({ orderIndex: index }).where(and(eq(chapters.id, ids[index]), eq(chapters.storyId, draft.id)));
      }
    });
    await touch(draft.id);
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.post('/api/stories/:id/chapters/:chapterId/assist', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id, chapterId } = request.params as { id: string; chapterId: string };
    const draft = await draftForEdit(user.id, id);
    const chapter = await requireChapter(draft.id, chapterId);
    const body = (request.body || {}) as Record<string, unknown>;
    const action = parseAction(body.action);
    const memoryIds = stringList(chapter.memoryIds);
    if (!memoryIds.length) {
      throw new AppError(422, 'Add a memory before asking for a draft. Your text is unchanged.', 'NO_MEMORIES');
    }
    const identities = await loadIdentities(draft.relationshipId);
    const rows = await db.select().from(memories).where(and(
      inArray(memories.id, memoryIds),
      eq(memories.relationshipId, draft.relationshipId),
      notDeletedMemorySql,
    ));
    const instruction = action === 'custom' ? clip(body.instruction, 500) : null;
    if (action === 'custom' && !instruction) throw new AppError(422, 'Write an instruction for this draft', 'VALIDATION_ERROR');
    const styleTone = await loadGenerationTone(user.id, draft.relationshipId, true);
    try {
      const result = await getStoryAIRouter().generateChapterNarrative({
        styleTone,
        chapterTitle: chapter.title,
        chapterSummary: chapter.summary || undefined,
        memories: rows.map((row) => ({
          id: row.id,
          title: resolveNamesInText(row.title, identities),
          description: resolveNamesInText(row.description || '', identities),
          date: row.date,
          location: row.placeName || (row.location as { name?: string } | null)?.name || undefined,
          quotes: (Array.isArray(row.quotes) ? row.quotes : []).map((quote) => ({
            text: typeof quote === 'string' ? quote : resolveNamesInText((quote as { text?: string })?.text || '', identities),
            speaker: typeof quote === 'string' ? '' : resolveNamesInText((quote as { speaker?: string })?.speaker || '', identities),
          })),
        })),
        participants: identities.map((person) => ({
          displayName: person.displayName,
          originalName: person.originalName,
          senderKey: person.senderKey,
          isCurrentUser: person.isCurrentUser,
        })),
        assist: {
          action,
          existingNarrative: chapter.narrative || '',
          existingSummary: chapter.summary || '',
          instruction: instruction || undefined,
          style: draft.style,
          length: draft.length,
          perspective: draft.narrativePerspective,
        },
      });
      const narrative = (result.output.narrative || '').trim();
      if (!narrative) throw new Error('empty');
      return reply.send({
        proposal: {
          summary: result.output.summary || chapter.summary || null,
          narrative,
        },
      });
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(503, 'A draft could not be written. Your chapter text is unchanged.', 'AI_UNAVAILABLE');
    }
  });

  fastify.post('/api/stories/:id/regenerate', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story, canEdit } = await editorAccess(user.id, id);
    if (!canEdit) throw new AppError(403, 'You cannot edit this story', 'FORBIDDEN');
    const lineageId = lineageOf(story);
    try {
      const result = await generateStoryForUser(user, {
        relationshipId: story.relationshipId,
        title: story.title,
        sourceImportId: story.sourceImportId,
        asDraft: true,
        lineageId,
      }, request.log);
      const nextId = String(result.payload.id || '');
      return reply.status(result.statusCode).send(await editorDocument(user.id, nextId));
    } catch (err) {
      await db.delete(stories).where(and(
        eq(stories.lineageId, lineageId),
        eq(stories.publication, 'VERSION'),
        eq(stories.status, 'GENERATING'),
      ));
      if (err instanceof AppError) throw err;
      throw new AppError(503, 'A new draft could not be written. The current story is unchanged.', 'AI_UNAVAILABLE');
    }
  });

  fastify.post('/api/stories/:id/publish', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story, canEdit } = await editorAccess(user.id, id);
    if (!canEdit) throw new AppError(403, 'You cannot edit this story', 'FORBIDDEN');
    const draft = story.publication === 'DRAFT' ? story : await findDraft(lineageOf(story));
    if (!draft) throw new AppError(409, 'There is no draft to save', 'NO_DRAFT');
    const lineageId = lineageOf(draft);
    await db.transaction(async (tx) => {
      await tx.update(stories).set({ publication: 'VERSION', updatedAt: new Date() }).where(and(
        eq(stories.lineageId, lineageId),
        eq(stories.publication, 'CURRENT'),
      ));
      await tx.update(stories).set({ publication: 'CURRENT', updatedAt: new Date() }).where(eq(stories.id, draft.id));
    });
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.post('/api/stories/:id/discard', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story, canEdit } = await editorAccess(user.id, id);
    if (!canEdit) throw new AppError(403, 'You cannot edit this story', 'FORBIDDEN');
    const draft = story.publication === 'DRAFT' ? story : await findDraft(lineageOf(story));
    if (!draft) return reply.send({ discarded: false, currentId: story.id });
    const currentId = draft.basedOnId || story.id;
    await db.delete(stories).where(and(eq(stories.id, draft.id), eq(stories.publication, 'DRAFT')));
    return reply.send({ discarded: true, currentId });
  });

  fastify.post('/api/stories/:id/restore', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const sourceId = asId((request.body as { sourceId?: unknown })?.sourceId);
    if (!sourceId) throw new AppError(422, 'Choose a version to restore', 'VALIDATION_ERROR');
    const { story, canEdit } = await editorAccess(user.id, id);
    if (!canEdit) throw new AppError(403, 'You cannot edit this story', 'FORBIDDEN');
    const source = await assertStoryAccess(user.id, sourceId);
    if (lineageOf(source) !== lineageOf(story) && source.id !== lineageOf(story)) {
      throw new AppError(422, 'That version belongs to another story', 'VALIDATION_ERROR');
    }
    const lineageId = lineageOf(source);
    await db.delete(stories).where(and(eq(stories.lineageId, lineageId), eq(stories.publication, 'DRAFT')));
    const draft = await cloneStoryAsDraft(source, user.id);
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.post('/api/stories/:id/unarchive', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story, canDelete } = await editorAccess(user.id, id);
    if (!canDelete) throw new AppError(403, 'Only the owner can restore this story', 'FORBIDDEN');
    if (story.publication !== 'ARCHIVED') throw new AppError(409, 'This story is not archived', 'NOT_ARCHIVED');
    const lineageId = lineageOf(story);
    await db.transaction(async (tx) => {
      await tx.update(stories).set({ publication: 'VERSION', updatedAt: new Date() }).where(and(
        eq(stories.lineageId, lineageId),
        eq(stories.publication, 'CURRENT'),
      ));
      await tx.update(stories).set({ publication: 'CURRENT', archivedAt: null, updatedAt: new Date() }).where(eq(stories.id, story.id));
    });
    return reply.send({ restored: true, id: story.id });
  });

  fastify.post('/api/stories/:id/archive', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story, canDelete } = await editorAccess(user.id, id);
    if (!canDelete) throw new AppError(403, 'Only the owner can archive this story', 'FORBIDDEN');
    const lineageId = lineageOf(story);
    await db.delete(stories).where(and(eq(stories.lineageId, lineageId), eq(stories.publication, 'DRAFT')));
    await db.update(stories).set({ publication: 'ARCHIVED', archivedAt: new Date(), updatedAt: new Date() }).where(and(
      eq(stories.lineageId, lineageId),
      eq(stories.publication, 'CURRENT'),
    ));
    return reply.send({ archived: true });
  });

  fastify.delete('/api/stories/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story, canDelete } = await editorAccess(user.id, id);
    if (!canDelete) throw new AppError(403, 'Only the owner can delete this story', 'FORBIDDEN');
    const lineageId = lineageOf(story);
    await db.delete(stories).where(or(eq(stories.lineageId, lineageId), eq(stories.id, lineageId)));
    return reply.send({ deleted: true, memoriesKept: true });
  });

  fastify.get('/api/stories/:id/memory-picker', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const { story } = await editorAccess(user.id, id);
    const query = (request.query || {}) as Record<string, unknown>;
    const q = typeof query.q === 'string' ? query.q.trim().slice(0, 80) : '';
    const tag = typeof query.tag === 'string' ? query.tag.trim().slice(0, 40) : '';
    const place = typeof query.place === 'string' ? query.place.trim().slice(0, 80) : '';
    const person = typeof query.person === 'string' ? query.person.trim().slice(0, 80) : '';
    const year = typeof query.year === 'string' && /^\d{4}$/.test(query.year) ? Number(query.year) : null;
    const filters = [
      eq(memories.relationshipId, story.relationshipId),
      notDeletedMemorySql,
      or(ne(memories.visibility, 'PRIVATE'), eq(memories.ownerId, user.id)),
    ];
    if (q) {
      const term = `%${q.replace(/[%_]/g, '')}%`;
      filters.push(or(ilike(memories.title, term), ilike(memories.description, term))!);
    }
    if (place) filters.push(ilike(memories.placeName, `%${place.replace(/[%_]/g, '')}%`));
    if (year) filters.push(sql`extract(year from ${memories.date}) = ${year}`);
    if (tag) filters.push(sql`${memories.tags}::jsonb @> ${JSON.stringify([tag])}::jsonb`);
    if (person) {
      filters.push(sql`exists (select 1 from memory_people mp where mp.memory_id = ${memories.id} and mp.display_name = ${person})`);
    }
    const [rows, facetRows, peopleRows] = await Promise.all([
      db.select().from(memories).where(and(...filters)).orderBy(desc(memories.date)).limit(24),
      db.select({
        tags: memories.tags,
        placeName: memories.placeName,
        date: memories.date,
      }).from(memories).where(and(
        eq(memories.relationshipId, story.relationshipId),
        notDeletedMemorySql,
        or(ne(memories.visibility, 'PRIVATE'), eq(memories.ownerId, user.id)),
      )).limit(200),
      db.select({ name: memoryPeople.displayName }).from(memoryPeople).innerJoin(memories, eq(memoryPeople.memoryId, memories.id)).where(and(
        eq(memories.relationshipId, story.relationshipId),
        notDeletedMemorySql,
      )).limit(80),
    ]);
    const identities = await loadIdentities(story.relationshipId);
    const tags = new Set<string>();
    const places = new Set<string>();
    const years = new Set<number>();
    for (const row of facetRows) {
      for (const item of stringList(row.tags)) tags.add(item);
      if (row.placeName) places.add(row.placeName);
      const time = new Date(row.date).getFullYear();
      if (!Number.isNaN(time)) years.add(time);
    }
    return reply.send({
      data: rows.map((row) => {
        const description = resolveNamesInText(row.description || '', identities);
        return {
          id: row.id,
          title: resolveNamesInText(row.title, identities),
          date: row.date,
          location: row.placeName || null,
          tags: stringList(row.tags),
          snippet: description.length > 160 ? `${description.slice(0, 160).trim()}…` : description,
        };
      }),
      facets: {
        tags: [...tags].slice(0, 12),
        places: [...places].slice(0, 12),
        years: [...years].sort((a, b) => b - a).slice(0, 12),
        people: [...new Set(peopleRows.map((row) => row.name))].slice(0, 12),
      },
    });
  });

  fastify.post('/api/stories/:id/cover', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const draft = await draftForEdit(user.id, id);
    const file = await request.file();
    if (!file) throw new AppError(422, 'Choose an image', 'VALIDATION_ERROR');
    if (!file.mimetype.startsWith('image/') && !file.mimetype.startsWith('video/')) {
      throw new AppError(422, 'Cover needs a photo or video', 'VALIDATION_ERROR');
    }
    const buffer = await file.toBuffer();
    if (buffer.length > 15 * 1024 * 1024) throw new AppError(422, 'That file is too large', 'VALIDATION_ERROR');
    const ext = path.extname(file.filename || '') || (file.mimetype.startsWith('video/') ? '.mp4' : '.jpg');
    const key = `story-cover/${user.id}/${draft.id}/${crypto.randomUUID()}${ext}`;
    await storageProvider.upload({
      filename: file.filename,
      buffer,
      size: buffer.length,
      mimeType: file.mimetype,
    }, key);
    await db.update(stories).set({
      coverStorageKey: key,
      coverImageUrl: `/api/stories/${draft.id}/cover`,
      coverMediaId: null,
      updatedAt: new Date(),
    }).where(eq(stories.id, draft.id));
    return reply.send(await editorDocument(user.id, draft.id));
  });

  fastify.get('/api/stories/:id/cover', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const story = await assertStoryAccess(user.id, id);
    if (!story.coverStorageKey) throw new AppError(404, 'Cover not found', 'NOT_FOUND');
    const buf = await storageProvider.retrieve(story.coverStorageKey);
    if (!buf) throw new AppError(404, 'Cover not found', 'NOT_FOUND');
    const ext = path.extname(story.coverStorageKey).toLowerCase();
    const type = ext === '.mp4' ? 'video/mp4' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    reply.header('Content-Type', type);
    reply.header('Cache-Control', 'private, max-age=3600');
    return reply.send(buf);
  });
}
