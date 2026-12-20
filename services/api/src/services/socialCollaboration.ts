import { and, asc, desc, eq, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import {
  chapters,
  collectionMembers,
  comments,
  contributionRequests,
  memories,
  notifications,
  pollOptions,
  polls,
  reactions,
  stories,
  storySuggestions,
  storyVersions,
  users,
  votes,
} from '@memoryos/database/src/schema';
import {
  assertCollectionAccess,
  emitCollaborationEvent,
  canAccessMemory,
} from './collaboration';
import {
  canComment,
  canCreatePoll,
  canCreateRequest,
  canReviewSuggestions,
  canSuggestStory,
  canVote,
  displayNameFor,
  eligibleMentionIds,
  mentionDedupeKey,
  normalizeRole,
  readPolicy,
} from './collaborationRules';

const REACTIONS = ['heart', 'laugh', 'wow', 'celebrate'] as const;
type ReactionName = (typeof REACTIONS)[number];
type ParentType = 'MEMORY' | 'STORY' | 'CHAPTER' | 'POLL';
type SuggestionType = 'ADD_MEMORY' | 'TITLE' | 'CAPTION' | 'ORDER' | 'COVER' | 'CORRECTION' | 'REMOVE_FROM_STORY';

function isReaction(value: string): value is ReactionName {
  return (REACTIONS as readonly string[]).includes(value);
}

function isParentType(value: string): value is ParentType {
  switch (value) {
    case 'MEMORY':
    case 'STORY':
    case 'CHAPTER':
    case 'POLL':
      return true;
    default:
      return false;
  }
}

function isSuggestionType(value: string): value is SuggestionType {
  switch (value) {
    case 'ADD_MEMORY':
    case 'TITLE':
    case 'CAPTION':
    case 'ORDER':
    case 'COVER':
    case 'CORRECTION':
    case 'REMOVE_FROM_STORY':
      return true;
    default:
      return false;
  }
}

type ParentContext = {
  access: Awaited<ReturnType<typeof assertCollectionAccess>>;
  ownerId: string;
  title: string | null;
  storyId: string | null;
};

async function contextForParent(userId: string, parentType: ParentType, parentId: string): Promise<ParentContext> {
  switch (parentType) {
    case 'MEMORY': {
      const rows = await db.select().from(memories).where(eq(memories.id, parentId)).limit(1);
      if (!rows.length || rows[0].deletedAt) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
      if (!(await canAccessMemory(userId, rows[0]))) throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
      if (!rows[0].relationshipId) throw new AppError(400, 'This memory is not in a collection', 'VALIDATION_ERROR');
      const access = await assertCollectionAccess(userId, rows[0].relationshipId);
      return { access, ownerId: rows[0].ownerId, title: rows[0].title, storyId: null };
    }
    case 'STORY': {
      const rows = await db.select().from(stories).where(eq(stories.id, parentId)).limit(1);
      if (!rows.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
      const access = await assertCollectionAccess(userId, rows[0].relationshipId);
      return { access, ownerId: rows[0].userId, title: rows[0].title, storyId: rows[0].id };
    }
    case 'CHAPTER': {
      const rows = await db.select().from(chapters).where(eq(chapters.id, parentId)).limit(1);
      if (!rows.length) throw new AppError(404, 'Chapter not found', 'NOT_FOUND');
      const storyRows = await db.select().from(stories).where(eq(stories.id, rows[0].storyId)).limit(1);
      if (!storyRows.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
      const access = await assertCollectionAccess(userId, storyRows[0].relationshipId);
      return { access, ownerId: storyRows[0].userId, title: rows[0].title, storyId: storyRows[0].id };
    }
    case 'POLL': {
      const pollRows = await db.select().from(polls).where(eq(polls.id, parentId)).limit(1);
      if (!pollRows.length) throw new AppError(404, 'Poll not found', 'NOT_FOUND');
      const access = await assertCollectionAccess(userId, pollRows[0].collectionId);
      return { access, ownerId: pollRows[0].creatorId, title: pollRows[0].question, storyId: null };
    }
    default: {
      const unreachable: never = parentType;
      throw new AppError(400, 'Unknown discussion', 'VALIDATION_ERROR', { parentType: unreachable });
    }
  }
}

function commentLink(parentType: ParentType, parentId: string, storyId: string | null): { entityType: string; entityId: string; preview: string } {
  switch (parentType) {
    case 'MEMORY':
      return { entityType: 'MEMORY', entityId: parentId, preview: 'New comment on a shared memory' };
    case 'STORY':
      return { entityType: 'STORY', entityId: parentId, preview: 'New comment on a shared story' };
    case 'CHAPTER':
      return { entityType: 'STORY', entityId: storyId || parentId, preview: 'New comment on a shared story' };
    case 'POLL':
      return { entityType: 'POLL', entityId: parentId, preview: 'New comment on a poll' };
    default: {
      const unreachable: never = parentType;
      return unreachable;
    }
  }
}

async function notifyUsers(input: {
  recipientIds: string[];
  actorUserId: string;
  type: string;
  entityType: string;
  entityId: string;
  collectionId: string;
  preview: string;
  anchor?: string | null;
  dedupeKey?: string | null;
}) {
  const unique = Array.from(new Set(input.recipientIds.filter((id) => id && id !== input.actorUserId)));
  if (!unique.length) return;
  if (input.dedupeKey) {
    const existing = await db.select({ recipientUserId: notifications.recipientUserId }).from(notifications).where(eq(notifications.dedupeKey, input.dedupeKey));
    const seen = new Set(existing.map((row) => row.recipientUserId));
    const fresh = unique.filter((id) => !seen.has(id));
    if (!fresh.length) return;
    await db.insert(notifications).values(fresh.map((recipientUserId) => ({
      recipientUserId,
      actorUserId: input.actorUserId,
      type: input.type,
      entityType: input.entityType,
      entityId: input.entityId,
      collectionId: input.collectionId,
      preview: input.preview.slice(0, 180),
      anchor: input.anchor || null,
      dedupeKey: input.dedupeKey,
    })));
    return;
  }
  await db.insert(notifications).values(unique.map((recipientUserId) => ({
    recipientUserId,
    actorUserId: input.actorUserId,
    type: input.type,
    entityType: input.entityType,
    entityId: input.entityId,
    collectionId: input.collectionId,
    preview: input.preview.slice(0, 180),
    anchor: input.anchor || null,
  })));
}

export async function listComments(userId: string, parentType: string, parentId: string, cursor?: string | null) {
  if (!isParentType(parentType)) throw new AppError(400, 'Unknown discussion', 'VALIDATION_ERROR');
  await contextForParent(userId, parentType, parentId);
  const limit = 30;
  const rows = await db.select().from(comments).where(and(
    eq(comments.parentType, parentType),
    eq(comments.parentId, parentId),
    cursor ? sql`${comments.createdAt} > ${new Date(cursor)}` : sql`true`,
  )).orderBy(asc(comments.createdAt)).limit(limit + 1);
  const page = rows.slice(0, limit);
  const authorIds = Array.from(new Set(page.map((row) => row.authorId)));
  const authors = authorIds.length ? await db.select().from(users).where(inArray(users.id, authorIds)) : [];
  const authorMap = new Map(authors.map((author) => [author.id, author]));
  return {
    data: page.map((row) => ({
      id: row.id,
      parentType: row.parentType,
      parentId: row.parentId,
      parentCommentId: row.parentCommentId,
      body: row.state === 'DELETED' ? 'Comment deleted' : row.body,
      state: row.state,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      mentionIds: row.mentionIds || [],
      isYou: row.authorId === userId,
      author: {
        userId: row.authorId,
        displayName: displayNameFor(authorMap.get(row.authorId) || {}, 'Member'),
      },
    })),
    nextCursor: rows.length > limit ? page[page.length - 1]?.createdAt.toISOString() ?? null : null,
  };
}

export async function createComment(userId: string, input: {
  parentType: string;
  parentId: string;
  body: string;
  parentCommentId?: string | null;
  clientKey?: string | null;
  mentionIds?: string[];
}) {
  if (!isParentType(input.parentType)) throw new AppError(400, 'Unknown discussion', 'VALIDATION_ERROR');
  const text = input.body.trim();
  if (!text) throw new AppError(400, 'Write a comment before sending', 'VALIDATION_ERROR');
  if (text.length > 2000) throw new AppError(400, 'Comment is too long', 'VALIDATION_ERROR');
  const { access, ownerId, storyId } = await contextForParent(userId, input.parentType, input.parentId);
  const link = commentLink(input.parentType, input.parentId, storyId);
  const policy = readPolicy(access.rel.settings);
  if (!canComment(access.member.role, access.member.status, policy.viewerCanComment)) {
    throw new AppError(403, 'You cannot comment in this collection', 'FORBIDDEN');
  }
  if (input.clientKey) {
    const existing = await db.select().from(comments).where(and(
      eq(comments.authorId, userId),
      eq(comments.clientKey, input.clientKey),
    )).limit(1);
    if (existing.length) return existing[0];
  }
  let parentCommentId: string | null = null;
  if (input.parentCommentId) {
    const parent = await db.select().from(comments).where(eq(comments.id, input.parentCommentId)).limit(1);
    if (!parent.length || parent[0].parentType !== input.parentType || parent[0].parentId !== input.parentId) {
      throw new AppError(404, 'Comment not found', 'NOT_FOUND');
    }
    parentCommentId = parent[0].parentCommentId || parent[0].id;
  }
  const members = access.members.filter((member) => member.status === 'ACTIVE');
  const mentions = eligibleMentionIds({
    actorId: userId,
    requestedIds: input.mentionIds || [],
    activeMemberIds: members.map((member) => member.userId),
  });
  const [row] = await db.insert(comments).values({
    collectionId: access.rel.id,
    parentType: input.parentType,
    parentId: input.parentId,
    authorId: userId,
    body: text,
    parentCommentId,
    clientKey: input.clientKey || null,
    mentionIds: mentions,
  }).returning();
  await emitCollaborationEvent({
    collectionId: access.rel.id,
    actorUserId: userId,
    eventType: parentCommentId ? 'COMMENT_REPLY' : 'COMMENT_ADDED',
    entityType: link.entityType,
    entityId: link.entityId,
    metadata: { commentId: row.id, parentType: input.parentType },
    notify: false,
    idempotencyKey: input.clientKey ? `comment:${input.clientKey}` : undefined,
  });
  const threadAuthors = parentCommentId
    ? (await db.select({ authorId: comments.authorId }).from(comments).where(eq(comments.parentCommentId, parentCommentId))).map((item) => item.authorId)
    : [];
  const replyParent = parentCommentId
    ? await db.select().from(comments).where(eq(comments.id, parentCommentId)).limit(1)
    : [];
  const recipients = new Set<string>();
  if (ownerId && ownerId !== userId) recipients.add(ownerId);
  if (replyParent[0] && replyParent[0].authorId !== userId) recipients.add(replyParent[0].authorId);
  threadAuthors.forEach((id) => { if (id !== userId) recipients.add(id); });
  await notifyUsers({
    recipientIds: Array.from(recipients),
    actorUserId: userId,
    type: parentCommentId ? 'COMMENT_REPLY' : 'COMMENT_ADDED',
    entityType: link.entityType,
    entityId: link.entityId,
    collectionId: access.rel.id,
    preview: link.preview,
    anchor: row.id,
    dedupeKey: `comment:${row.id}`,
  });
  if (mentions.length) {
    await notifyUsers({
      recipientIds: mentions,
      actorUserId: userId,
      type: 'COMMENT_MENTION',
      entityType: link.entityType,
      entityId: link.entityId,
      collectionId: access.rel.id,
      preview: 'You were mentioned in a comment',
      anchor: row.id,
      dedupeKey: mentionDedupeKey(row.id),
    });
  }
  return row;
}

export async function deleteComment(userId: string, commentId: string) {
  const rows = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1);
  if (!rows.length) throw new AppError(404, 'Comment not found', 'NOT_FOUND');
  const comment = rows[0];
  const access = await assertCollectionAccess(userId, comment.collectionId);
  const isOwner = normalizeRole(access.member.role) === 'OWNER' || normalizeRole(access.member.role) === 'EDITOR';
  if (comment.authorId !== userId && !isOwner) throw new AppError(403, 'You cannot delete this comment', 'FORBIDDEN');
  const replies = await db.select({ id: comments.id }).from(comments).where(eq(comments.parentCommentId, comment.id)).limit(1);
  await db.update(comments).set({
    state: 'DELETED',
    body: replies.length ? 'Comment deleted' : '',
    updatedAt: new Date(),
  }).where(eq(comments.id, comment.id));
  return { ok: true };
}

export async function setReaction(userId: string, input: { targetType: string; targetId: string; reaction: string | null }) {
  if (!isParentType(input.targetType) && input.targetType !== 'COMMENT') {
    throw new AppError(400, 'Unknown reaction target', 'VALIDATION_ERROR');
  }
  const parentType: ParentType = input.targetType === 'COMMENT' ? 'MEMORY' : input.targetType;
  let collectionId = '';
  let memoryId = input.targetId;
  if (input.targetType === 'COMMENT') {
    const comment = await db.select().from(comments).where(eq(comments.id, input.targetId)).limit(1);
    if (!comment.length) throw new AppError(404, 'Comment not found', 'NOT_FOUND');
    collectionId = comment[0].collectionId;
    memoryId = comment[0].parentId;
    await assertCollectionAccess(userId, collectionId);
  } else {
    const ctx = await contextForParent(userId, parentType, input.targetId);
    collectionId = ctx.access.rel.id;
  }
  const access = await assertCollectionAccess(userId, collectionId);
  const policy = readPolicy(access.rel.settings);
  if (!canComment(access.member.role, access.member.status, policy.viewerCanComment)) {
    throw new AppError(403, 'You cannot react in this collection', 'FORBIDDEN');
  }
  if (!input.reaction) {
    await db.delete(reactions).where(and(
      eq(reactions.targetType, input.targetType),
      eq(reactions.targetId, input.targetId),
      eq(reactions.userId, userId),
    ));
    return { ok: true };
  }
  if (!isReaction(input.reaction)) throw new AppError(400, 'Unknown reaction', 'VALIDATION_ERROR');
  const existing = await db.select().from(reactions).where(and(
    eq(reactions.targetType, input.targetType),
    eq(reactions.targetId, input.targetId),
    eq(reactions.userId, userId),
  )).limit(1);
  if (existing.length) {
    await db.update(reactions).set({ reaction: input.reaction }).where(eq(reactions.id, existing[0].id));
  } else {
    await db.insert(reactions).values({
      collectionId,
      targetType: input.targetType,
      targetId: input.targetId,
      userId,
      reaction: input.reaction,
    });
  }
  const all = await db.select().from(reactions).where(and(
    eq(reactions.targetType, input.targetType),
    eq(reactions.targetId, input.targetId),
  ));
  const ownerRows = input.targetType === 'MEMORY'
    ? await db.select({ ownerId: memories.ownerId }).from(memories).where(eq(memories.id, input.targetId)).limit(1)
    : [];
  const ownerId = ownerRows[0]?.ownerId;
  if (ownerId && ownerId !== userId) {
    await notifyUsers({
      recipientIds: [ownerId],
      actorUserId: userId,
      type: 'REACTION_ADDED',
      entityType: 'MEMORY',
      entityId: memoryId,
      collectionId,
      preview: 'Someone reacted to your memory',
      dedupeKey: `reaction:${input.targetType}:${input.targetId}:${ownerId}`,
    });
  }
  return { count: all.length, mine: input.reaction };
}

export async function reactionSummary(userId: string, targetType: string, targetId: string) {
  const rows = await db.select().from(reactions).where(and(
    eq(reactions.targetType, targetType),
    eq(reactions.targetId, targetId),
  ));
  const mine = rows.find((row) => row.userId === userId)?.reaction || null;
  return { count: rows.length, mine };
}

const REQUEST_PROMPTS = [
  'What do you remember about this day?',
  'Could you add your photos from this moment?',
  'Tell your side of this memory.',
  'Add any detail we might have missed.',
];

export function contributionPromptTemplates(): string[] {
  return REQUEST_PROMPTS;
}

export async function createContributionRequest(userId: string, input: {
  collectionId: string;
  recipientId: string;
  memoryId?: string | null;
  prompt: string;
  message?: string | null;
  dueAt?: string | null;
}) {
  const access = await assertCollectionAccess(userId, input.collectionId);
  const policy = readPolicy(access.rel.settings);
  if (!canCreateRequest(access.member.role, access.member.status, policy.contributorCanRequest)) {
    throw new AppError(403, 'You cannot request a contribution', 'FORBIDDEN');
  }
  const recipient = access.members.find((member) => member.userId === input.recipientId && member.status === 'ACTIVE');
  if (!recipient) throw new AppError(400, 'Choose a current member of this collection', 'VALIDATION_ERROR');
  if (input.memoryId) {
    const memory = await db.select().from(memories).where(eq(memories.id, input.memoryId)).limit(1);
    if (!memory.length || memory[0].relationshipId !== input.collectionId) {
      throw new AppError(404, 'Memory not found', 'NOT_FOUND');
    }
  }
  const prompt = input.prompt.trim();
  if (!prompt) throw new AppError(400, 'Add a prompt for this request', 'VALIDATION_ERROR');
  const [row] = await db.insert(contributionRequests).values({
    collectionId: input.collectionId,
    memoryId: input.memoryId || null,
    requesterId: userId,
    recipientId: input.recipientId,
    prompt,
    message: input.message?.trim() || null,
    dueAt: input.dueAt ? new Date(input.dueAt) : null,
  }).returning();
  await emitCollaborationEvent({
    collectionId: input.collectionId,
    actorUserId: userId,
    eventType: 'REQUEST_SENT',
    entityType: 'REQUEST',
    entityId: row.id,
    notify: false,
  });
  await notifyUsers({
    recipientIds: [input.recipientId],
    actorUserId: userId,
    type: 'REQUEST_RECEIVED',
    entityType: 'REQUEST',
    entityId: row.id,
    collectionId: input.collectionId,
    preview: 'You have a contribution request',
    dedupeKey: `request:${row.id}:received`,
  });
  return row;
}

async function loadRequest(userId: string, requestId: string) {
  const rows = await db.select().from(contributionRequests).where(eq(contributionRequests.id, requestId)).limit(1);
  if (!rows.length) throw new AppError(404, 'Request not found', 'NOT_FOUND');
  const request = rows[0];
  const access = await assertCollectionAccess(userId, request.collectionId);
  const allowed = request.requesterId === userId
    || request.recipientId === userId
    || normalizeRole(access.member.role) === 'OWNER'
    || normalizeRole(access.member.role) === 'EDITOR';
  if (!allowed) throw new AppError(403, 'You cannot view this request', 'FORBIDDEN');
  return { request, access };
}

export async function getContributionRequest(userId: string, requestId: string) {
  const { request } = await loadRequest(userId, requestId);
  if (request.memoryId) {
    const memory = await db.select().from(memories).where(eq(memories.id, request.memoryId)).limit(1);
    if (!memory.length || memory[0].deletedAt) {
      return { ...request, unavailable: true, memoryTitle: null };
    }
    return { ...request, unavailable: false, memoryTitle: memory[0].title };
  }
  return { ...request, unavailable: false, memoryTitle: null };
}

export async function declineContributionRequest(userId: string, requestId: string) {
  const { request } = await loadRequest(userId, requestId);
  if (request.recipientId !== userId) throw new AppError(403, 'Only the recipient can decline this request', 'FORBIDDEN');
  if (request.status !== 'PENDING') return request;
  const [updated] = await db.update(contributionRequests).set({ status: 'DECLINED', updatedAt: new Date() }).where(eq(contributionRequests.id, request.id)).returning();
  await notifyUsers({
    recipientIds: [request.requesterId],
    actorUserId: userId,
    type: 'REQUEST_DECLINED',
    entityType: 'REQUEST',
    entityId: request.id,
    collectionId: request.collectionId,
    preview: 'A contribution request was declined',
    dedupeKey: `request:${request.id}:declined`,
  });
  return updated;
}

export async function cancelContributionRequest(userId: string, requestId: string) {
  const { request } = await loadRequest(userId, requestId);
  if (request.requesterId !== userId) throw new AppError(403, 'Only the requester can cancel this request', 'FORBIDDEN');
  if (request.status !== 'PENDING') return request;
  const [updated] = await db.update(contributionRequests).set({ status: 'CANCELLED', updatedAt: new Date() }).where(eq(contributionRequests.id, request.id)).returning();
  return updated;
}

export async function completeContributionRequest(userId: string, requestId: string, contributionId: string) {
  const { request } = await loadRequest(userId, requestId);
  if (request.recipientId !== userId) throw new AppError(403, 'Only the recipient can complete this request', 'FORBIDDEN');
  if (request.status === 'COMPLETED') return request;
  if (request.status !== 'PENDING') throw new AppError(409, 'This request is no longer open', 'REQUEST_CLOSED');
  const [updated] = await db.update(contributionRequests).set({
    status: 'COMPLETED',
    completedContributionId: contributionId,
    updatedAt: new Date(),
  }).where(and(eq(contributionRequests.id, request.id), eq(contributionRequests.status, 'PENDING'))).returning();
  if (!updated) return request;
  await notifyUsers({
    recipientIds: [request.requesterId],
    actorUserId: userId,
    type: 'REQUEST_COMPLETED',
    entityType: 'MEMORY',
    entityId: request.memoryId || request.collectionId,
    collectionId: request.collectionId,
    preview: 'A requested perspective was added',
    dedupeKey: `request:${request.id}:completed`,
  });
  await emitCollaborationEvent({
    collectionId: request.collectionId,
    actorUserId: userId,
    eventType: 'REQUEST_COMPLETED',
    entityType: 'REQUEST',
    entityId: request.id,
    notify: false,
    idempotencyKey: `request-completed:${request.id}`,
  });
  return updated;
}

export async function createStorySuggestion(userId: string, input: {
  storyId: string;
  chapterId?: string | null;
  suggestionType: string;
  payload: Record<string, unknown>;
}) {
  if (!isSuggestionType(input.suggestionType)) throw new AppError(400, 'Unknown suggestion', 'VALIDATION_ERROR');
  const storyRows = await db.select().from(stories).where(eq(stories.id, input.storyId)).limit(1);
  if (!storyRows.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
  const access = await assertCollectionAccess(userId, storyRows[0].relationshipId);
  if (!canSuggestStory(access.member.role, access.member.status)) {
    throw new AppError(403, 'You cannot suggest changes', 'FORBIDDEN');
  }
  const [row] = await db.insert(storySuggestions).values({
    collectionId: storyRows[0].relationshipId,
    storyId: input.storyId,
    chapterId: input.chapterId || null,
    proposerId: userId,
    suggestionType: input.suggestionType,
    payload: input.payload,
    baseVersion: storyRows[0].version,
  }).returning();
  const reviewers = access.members.filter((member) => member.status === 'ACTIVE' && canReviewSuggestions(member.role, member.status));
  await notifyUsers({
    recipientIds: reviewers.map((member) => member.userId),
    actorUserId: userId,
    type: 'STORY_SUGGESTION',
    entityType: 'SUGGESTION',
    entityId: row.id,
    collectionId: storyRows[0].relationshipId,
    preview: 'A story suggestion is ready for review',
    dedupeKey: `suggestion:${row.id}`,
  });
  await emitCollaborationEvent({
    collectionId: storyRows[0].relationshipId,
    actorUserId: userId,
    eventType: 'STORY_SUGGESTION',
    entityType: 'SUGGESTION',
    entityId: row.id,
    notify: false,
  });
  return row;
}

export async function getStorySuggestion(userId: string, suggestionId: string) {
  const rows = await db.select().from(storySuggestions).where(eq(storySuggestions.id, suggestionId)).limit(1);
  if (!rows.length) throw new AppError(404, 'Suggestion not found', 'NOT_FOUND');
  const suggestion = rows[0];
  const access = await assertCollectionAccess(userId, suggestion.collectionId);
  const storyRows = await db.select().from(stories).where(eq(stories.id, suggestion.storyId)).limit(1);
  const chapterRows = suggestion.chapterId
    ? await db.select().from(chapters).where(eq(chapters.id, suggestion.chapterId)).limit(1)
    : [];
  return {
    suggestion,
    story: storyRows[0] ? { id: storyRows[0].id, title: storyRows[0].title, version: storyRows[0].version } : null,
    chapter: chapterRows[0] ? { id: chapterRows[0].id, title: chapterRows[0].title, summary: chapterRows[0].summary, orderIndex: chapterRows[0].orderIndex } : null,
    canReview: canReviewSuggestions(access.member.role, access.member.status),
    conflict: Boolean(storyRows[0] && storyRows[0].version !== suggestion.baseVersion && suggestion.status === 'PENDING'),
  };
}

export async function decideStorySuggestion(userId: string, suggestionId: string, decision: 'accept' | 'reject', reason?: string | null) {
  const loaded = await getStorySuggestion(userId, suggestionId);
  if (!loaded.canReview) throw new AppError(403, 'You cannot review this suggestion', 'FORBIDDEN');
  const suggestion = loaded.suggestion;
  if (suggestion.status !== 'PENDING') return suggestion;
  if (decision === 'reject') {
    const [updated] = await db.update(storySuggestions).set({
      status: 'REJECTED',
      reviewerId: userId,
      reason: reason?.trim() || null,
      decidedAt: new Date(),
    }).where(and(eq(storySuggestions.id, suggestion.id), eq(storySuggestions.status, 'PENDING'))).returning();
    await notifyUsers({
      recipientIds: [suggestion.proposerId],
      actorUserId: userId,
      type: 'SUGGESTION_DECIDED',
      entityType: 'SUGGESTION',
      entityId: suggestion.id,
      collectionId: suggestion.collectionId,
      preview: 'This suggestion was not applied',
      dedupeKey: `suggestion:${suggestion.id}:decision`,
    });
    return updated || suggestion;
  }
  const storyRows = await db.select().from(stories).where(eq(stories.id, suggestion.storyId)).limit(1);
  if (!storyRows.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
  if (storyRows[0].version !== suggestion.baseVersion) {
    throw new AppError(409, 'The story changed since this suggestion was made', 'VERSION_CONFLICT', {
      baseVersion: suggestion.baseVersion,
      currentVersion: storyRows[0].version,
    });
  }
  await applySuggestion(storyRows[0], suggestion);
  const nextVersion = storyRows[0].version + 1;
  await db.update(stories).set({ version: nextVersion, updatedAt: new Date() }).where(eq(stories.id, storyRows[0].id));
  await db.insert(storyVersions).values({
    storyId: storyRows[0].id,
    version: nextVersion,
    authorId: userId,
    summary: `Accepted ${suggestion.suggestionType.toLowerCase().replace(/_/g, ' ')}`,
    snapshot: suggestion.payload,
  });
  const [updated] = await db.update(storySuggestions).set({
    status: 'ACCEPTED',
    reviewerId: userId,
    decidedAt: new Date(),
  }).where(and(eq(storySuggestions.id, suggestion.id), eq(storySuggestions.status, 'PENDING'))).returning();
  await emitCollaborationEvent({
    collectionId: suggestion.collectionId,
    actorUserId: userId,
    eventType: 'SUGGESTION_ACCEPTED',
    entityType: 'STORY',
    entityId: suggestion.storyId,
    notify: false,
    idempotencyKey: `suggestion-accepted:${suggestion.id}`,
  });
  await notifyUsers({
    recipientIds: [suggestion.proposerId],
    actorUserId: userId,
    type: 'SUGGESTION_DECIDED',
    entityType: 'SUGGESTION',
    entityId: suggestion.id,
    collectionId: suggestion.collectionId,
    preview: 'Your story suggestion was applied',
    dedupeKey: `suggestion:${suggestion.id}:decision`,
  });
  return updated || suggestion;
}

async function applySuggestion(
  story: typeof stories.$inferSelect,
  suggestion: typeof storySuggestions.$inferSelect,
) {
  const payload = (suggestion.payload || {}) as Record<string, unknown>;
  const type = suggestion.suggestionType;
  if (!isSuggestionType(type)) return;
  switch (type) {
    case 'TITLE': {
      const title = String(payload.title || '').trim();
      if (!title) throw new AppError(400, 'Suggestion is missing a title', 'VALIDATION_ERROR');
      if (suggestion.chapterId) {
        await db.update(chapters).set({ title }).where(eq(chapters.id, suggestion.chapterId));
      } else {
        await db.update(stories).set({ title }).where(eq(stories.id, story.id));
      }
      return;
    }
    case 'CAPTION': {
      if (!suggestion.chapterId) throw new AppError(400, 'Caption suggestions need a chapter', 'VALIDATION_ERROR');
      await db.update(chapters).set({ summary: String(payload.caption || '') }).where(eq(chapters.id, suggestion.chapterId));
      return;
    }
    case 'COVER': {
      const cover = String(payload.cover || payload.mediaId || '').trim();
      if (suggestion.chapterId) {
        await db.update(chapters).set({ heroMediaId: cover || null }).where(eq(chapters.id, suggestion.chapterId));
      } else {
        await db.update(stories).set({ coverImageUrl: cover || null }).where(eq(stories.id, story.id));
      }
      return;
    }
    case 'ORDER': {
      if (!suggestion.chapterId) throw new AppError(400, 'Order suggestions need a chapter', 'VALIDATION_ERROR');
      const orderIndex = Number(payload.orderIndex);
      if (!Number.isFinite(orderIndex)) throw new AppError(400, 'Suggestion is missing an order', 'VALIDATION_ERROR');
      await db.update(chapters).set({ orderIndex }).where(eq(chapters.id, suggestion.chapterId));
      return;
    }
    case 'ADD_MEMORY': {
      if (!suggestion.chapterId) throw new AppError(400, 'Choose a chapter for this memory', 'VALIDATION_ERROR');
      const memoryId = String(payload.memoryId || '');
      const chapterRows = await db.select().from(chapters).where(eq(chapters.id, suggestion.chapterId)).limit(1);
      if (!chapterRows.length) throw new AppError(404, 'Chapter not found', 'NOT_FOUND');
      const current = Array.isArray(chapterRows[0].memoryIds) ? chapterRows[0].memoryIds as string[] : [];
      if (memoryId && !current.includes(memoryId)) {
        await db.update(chapters).set({ memoryIds: [...current, memoryId] }).where(eq(chapters.id, suggestion.chapterId));
      }
      return;
    }
    case 'REMOVE_FROM_STORY': {
      if (!suggestion.chapterId) return;
      const memoryId = String(payload.memoryId || '');
      const chapterRows = await db.select().from(chapters).where(eq(chapters.id, suggestion.chapterId)).limit(1);
      if (!chapterRows.length) return;
      const current = Array.isArray(chapterRows[0].memoryIds) ? chapterRows[0].memoryIds as string[] : [];
      await db.update(chapters).set({ memoryIds: current.filter((id) => id !== memoryId) }).where(eq(chapters.id, suggestion.chapterId));
      return;
    }
    case 'CORRECTION': {
      if (!suggestion.chapterId) throw new AppError(400, 'Correction suggestions need a chapter', 'VALIDATION_ERROR');
      const narrative = String(payload.narrative || payload.text || '').trim();
      if (!narrative) throw new AppError(400, 'Suggestion is missing the correction', 'VALIDATION_ERROR');
      await db.update(chapters).set({ narrative }).where(eq(chapters.id, suggestion.chapterId));
      return;
    }
    default: {
      const unreachable: never = type;
      throw new AppError(400, `Unknown suggestion ${unreachable}`, 'VALIDATION_ERROR');
    }
  }
}

export async function listStorySuggestions(userId: string, storyId: string) {
  const storyRows = await db.select().from(stories).where(eq(stories.id, storyId)).limit(1);
  if (!storyRows.length) throw new AppError(404, 'Story not found', 'NOT_FOUND');
  await assertCollectionAccess(userId, storyRows[0].relationshipId);
  return db.select().from(storySuggestions).where(eq(storySuggestions.storyId, storyId)).orderBy(desc(storySuggestions.createdAt));
}

export async function createPoll(userId: string, input: {
  collectionId: string;
  question: string;
  options: string[];
  targetType?: string;
  targetId?: string | null;
  closesAt?: string | null;
}) {
  const access = await assertCollectionAccess(userId, input.collectionId);
  const policy = readPolicy(access.rel.settings);
  if (!canCreatePoll(access.member.role, access.member.status, policy.contributorCanCreatePolls)) {
    throw new AppError(403, 'You cannot create a poll', 'FORBIDDEN');
  }
  const question = input.question.trim();
  const options = input.options.map((option) => option.trim()).filter(Boolean);
  if (!question) throw new AppError(400, 'Add a question to publish this poll', 'VALIDATION_ERROR');
  if (options.length < 2 || options.length > 6) throw new AppError(400, 'Add at least two options to publish this poll', 'VALIDATION_ERROR');
  const [poll] = await db.insert(polls).values({
    collectionId: input.collectionId,
    targetType: input.targetType || 'COLLECTION',
    targetId: input.targetId || null,
    creatorId: userId,
    question,
    state: 'OPEN',
    closesAt: input.closesAt ? new Date(input.closesAt) : null,
  }).returning();
  await db.insert(pollOptions).values(options.map((label, orderIndex) => ({ pollId: poll.id, label, orderIndex })));
  const voters = access.members.filter((member) => member.status === 'ACTIVE' && canVote(member.role, member.status, policy.viewerCanVote));
  await notifyUsers({
    recipientIds: voters.map((member) => member.userId),
    actorUserId: userId,
    type: 'POLL_OPENED',
    entityType: 'POLL',
    entityId: poll.id,
    collectionId: input.collectionId,
    preview: 'A poll is open for your collection',
    dedupeKey: `poll:${poll.id}:opened`,
  });
  await emitCollaborationEvent({
    collectionId: input.collectionId,
    actorUserId: userId,
    eventType: 'POLL_CREATED',
    entityType: 'POLL',
    entityId: poll.id,
    notify: false,
  });
  return getPoll(userId, poll.id);
}

export async function getPoll(userId: string, pollId: string) {
  const rows = await db.select().from(polls).where(eq(polls.id, pollId)).limit(1);
  if (!rows.length) throw new AppError(404, 'Poll not found', 'NOT_FOUND');
  const poll = rows[0];
  const access = await assertCollectionAccess(userId, poll.collectionId);
  const policy = readPolicy(access.rel.settings);
  const options = await db.select().from(pollOptions).where(eq(pollOptions.pollId, poll.id)).orderBy(asc(pollOptions.orderIndex));
  const cast = await db.select().from(votes).where(eq(votes.pollId, poll.id));
  const counts = new Map<string, number>();
  options.forEach((option) => counts.set(option.id, 0));
  cast.forEach((vote) => counts.set(vote.optionId, (counts.get(vote.optionId) || 0) + 1));
  const mine = cast.find((vote) => vote.userId === userId) || null;
  const tally = options.map((option) => ({ id: option.id, label: option.label, count: counts.get(option.id) || 0 }));
  const top = Math.max(0, ...tally.map((option) => option.count));
  const leaders = tally.filter((option) => option.count === top && top > 0);
  const closed = poll.state !== 'OPEN' || (poll.closesAt ? poll.closesAt.getTime() <= Date.now() : false);
  return {
    poll: { ...poll, state: closed && poll.state === 'OPEN' ? 'CLOSED' : poll.state },
    options: tally,
    mine: mine?.optionId || null,
    canVote: canVote(access.member.role, access.member.status, policy.viewerCanVote) && !closed,
    canClose: (normalizeRole(access.member.role) === 'OWNER' || normalizeRole(access.member.role) === 'EDITOR' || poll.creatorId === userId) && !closed,
    canDelete: normalizeRole(access.member.role) === 'OWNER' || normalizeRole(access.member.role) === 'EDITOR' || poll.creatorId === userId,
    tie: closed && leaders.length > 1,
    totalVotes: cast.length,
  };
}

export async function voteOnPoll(userId: string, pollId: string, optionId: string) {
  const current = await getPoll(userId, pollId);
  if (!current.canVote) throw new AppError(403, 'Voting is closed', 'POLL_CLOSED');
  const option = current.options.find((item) => item.id === optionId);
  if (!option) throw new AppError(400, 'That option is not on this poll', 'VALIDATION_ERROR');
  const existing = await db.select().from(votes).where(and(eq(votes.pollId, pollId), eq(votes.userId, userId))).limit(1);
  if (existing.length) {
    await db.update(votes).set({ optionId, updatedAt: new Date() }).where(eq(votes.id, existing[0].id));
  } else {
    await db.insert(votes).values({ pollId, optionId, userId });
  }
  return getPoll(userId, pollId);
}

export async function closePoll(userId: string, pollId: string) {
  const current = await getPoll(userId, pollId);
  if (!current.canClose && current.poll.state !== 'OPEN') return current;
  if (!current.canClose) throw new AppError(403, 'You cannot close this poll', 'FORBIDDEN');
  await db.update(polls).set({ state: 'CLOSED', updatedAt: new Date() }).where(eq(polls.id, pollId));
  await emitCollaborationEvent({
    collectionId: current.poll.collectionId,
    actorUserId: userId,
    eventType: 'POLL_CLOSED',
    entityType: 'POLL',
    entityId: pollId,
    notify: false,
    idempotencyKey: `poll-closed:${pollId}`,
  });
  await notifyUsers({
    recipientIds: [current.poll.creatorId],
    actorUserId: userId,
    type: 'POLL_CLOSED',
    entityType: 'POLL',
    entityId: pollId,
    collectionId: current.poll.collectionId,
    preview: 'A poll has closed',
    dedupeKey: `poll:${pollId}:closed`,
  });
  return getPoll(userId, pollId);
}

export async function deletePoll(userId: string, pollId: string) {
  const current = await getPoll(userId, pollId);
  if (!current.canDelete) throw new AppError(403, 'You cannot delete this poll', 'FORBIDDEN');
  await db.delete(polls).where(eq(polls.id, pollId));
  await emitCollaborationEvent({
    collectionId: current.poll.collectionId,
    actorUserId: userId,
    eventType: 'POLL_DELETED',
    entityType: 'POLL',
    entityId: pollId,
    notify: false,
    idempotencyKey: `poll-deleted:${pollId}`,
  });
  return { ok: true };
}

export async function purgeExpiredPolls() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const expired = await db.delete(polls).where(
    and(isNotNull(polls.createdAt), lt(polls.createdAt, cutoff)),
  ).returning({ id: polls.id });
  return { deleted: expired.length };
}

export async function listAttention(userId: string) {
  const memberships = await db.select().from(collectionMembers).where(and(
    eq(collectionMembers.userId, userId),
    eq(collectionMembers.status, 'ACTIVE'),
  ));
  const collectionIds = memberships.map((member) => member.collectionId);
  if (!collectionIds.length) return [];
  const requests = await db.select().from(contributionRequests).where(and(
    eq(contributionRequests.recipientId, userId),
    eq(contributionRequests.status, 'PENDING'),
  )).orderBy(desc(contributionRequests.createdAt)).limit(3);
  const openPolls = await db.select().from(polls).where(and(
    inArray(polls.collectionId, collectionIds),
    eq(polls.state, 'OPEN'),
  )).orderBy(desc(polls.createdAt)).limit(5);
  const voted = openPolls.length
    ? await db.select().from(votes).where(and(eq(votes.userId, userId), inArray(votes.pollId, openPolls.map((poll) => poll.id))))
    : [];
  const votedIds = new Set(voted.map((vote) => vote.pollId));
  const suggestions = await db.select().from(storySuggestions).where(and(
    inArray(storySuggestions.collectionId, collectionIds),
    eq(storySuggestions.status, 'PENDING'),
  )).orderBy(desc(storySuggestions.createdAt)).limit(5);
  const reviewable = suggestions.filter((suggestion) => {
    const membership = memberships.find((member) => member.collectionId === suggestion.collectionId);
    return membership ? canReviewSuggestions(membership.role, membership.status) : false;
  });
  const items = [
    ...requests.map((request) => ({
      id: request.id,
      kind: 'request' as const,
      title: 'Contribution request',
      subtitle: request.prompt,
      href: `/collection/${request.collectionId}/requests/${request.id}`,
      createdAt: request.createdAt,
    })),
    ...openPolls.filter((poll) => !votedIds.has(poll.id)).map((poll) => ({
      id: poll.id,
      kind: 'poll' as const,
      title: 'Poll awaiting your vote',
      subtitle: poll.question,
      href: `/collection/${poll.collectionId}/polls/${poll.id}`,
      createdAt: poll.createdAt,
    })),
    ...reviewable.map((suggestion) => ({
      id: suggestion.id,
      kind: 'suggestion' as const,
      title: 'Story suggestion to review',
      subtitle: suggestion.suggestionType.replace(/_/g, ' ').toLowerCase(),
      href: `/collection/${suggestion.collectionId}/suggestions/${suggestion.id}`,
      createdAt: suggestion.createdAt,
    })),
  ];
  return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 3);
}
