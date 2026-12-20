import { and, asc, eq, gt, inArray, sql } from 'drizzle-orm';
import {
  chatMedia,
  chatMessages,
  chatParticipants,
  memories,
  memoryMedia,
  memoryMessages,
  memoryPeople,
  memoryPerspectives,
  relationships,
  users,
} from '@memoryos/database/src/schema';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { canAccessMemory, listVisibleUserAddedMedia } from './collaboration';
import { thumbnailMediaPath } from './imageThumbnail';
import { isUuid } from './memoryListQuery';
import { activeMemorySql, asRecord, presentMemory } from './memoryExperience';
import { decodeMessageCursor, encodeMessageCursor, evidenceHighlight, evidencePageMeta, evidenceReasonText, KEY_EVIDENCE_LIMIT, parseLimit, presentAiAnalysis } from './memoryDetailContract';

type MemoryRow = typeof memories.$inferSelect;

export async function loadAccessibleMemory(clerkUserId: string | undefined, memoryId: string) {
  if (!clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
  if (!isUuid(memoryId)) throw new AppError(400, 'Invalid memory id', 'VALIDATION_ERROR');
  const userResult = await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)).limit(1);
  if (userResult.length === 0) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  const mem = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (mem.length === 0 || mem[0].deletedAt) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  if (!(await canAccessMemory(userResult[0].id, mem[0]))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  return { user: userResult[0], memory: mem[0] };
}

function sourceIds(memory: MemoryRow): string[] {
  return Array.isArray(memory.sourceMessageIds) ? memory.sourceMessageIds.filter((id) => typeof id === 'string') : [];
}

async function messagePage(memory: MemoryRow, limit: number, cursor: number | null) {
  const joins = await db.select({
    messageId: memoryMessages.messageId,
    messageOrder: memoryMessages.messageOrder,
  }).from(memoryMessages)
    .where(cursor === null
      ? eq(memoryMessages.memoryId, memory.id)
      : and(eq(memoryMessages.memoryId, memory.id), gt(memoryMessages.messageOrder, cursor)))
    .orderBy(asc(memoryMessages.messageOrder))
    .limit(limit + 1);

  if (joins.length > 0 || cursor !== null) {
    const page = joins.slice(0, limit);
    const more = joins.length > limit;
    const countRows = await db.select({ total: sql<number>`count(*)::int` }).from(memoryMessages).where(eq(memoryMessages.memoryId, memory.id));
    return {
      ids: page.map((row) => row.messageId),
      orders: page.map((row) => row.messageOrder),
      total: Number(countRows[0]?.total ?? page.length),
      nextCursor: more ? encodeMessageCursor(page[page.length - 1].messageOrder) : null,
    };
  }

  const ids = sourceIds(memory);
  const start = cursor === null ? 0 : Math.min(ids.length, cursor + 1);
  const slice = ids.slice(start, start + limit);
  return {
    ids: slice,
    orders: slice.map((_, index) => start + index),
    total: ids.length,
    nextCursor: start + limit < ids.length ? encodeMessageCursor(start + limit - 1) : null,
  };
}

function attachmentName(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.match(/([A-Za-z0-9_.-]+\.(?:jpe?g|png|webp|gif|heic))/i);
  return match ? match[1] : null;
}

export async function pageEvidenceMessages(memory: MemoryRow, query: Record<string, unknown>) {
  let cursor: number | null;
  try {
    cursor = decodeMessageCursor(query.cursor);
  } catch {
    throw new AppError(400, 'Invalid cursor', 'VALIDATION_ERROR');
  }
  const limit = parseLimit(query.limit);
  const page = await messagePage(memory, limit, cursor);
  if (page.ids.length === 0) {
    return { data: [], meta: evidencePageMeta({ total: page.total, limit, nextCursor: null }) };
  }

  const messages = await db.select().from(chatMessages).where(inArray(chatMessages.id, page.ids));
  const byId = new Map(messages.map((message) => [message.id, message]));
  const participantRows = memory.sourceImportId
    ? await db.select().from(chatParticipants).where(eq(chatParticipants.importId, memory.sourceImportId))
    : [];
  const displayByKey = new Map(participantRows.map((person) => [person.senderKey, person.displayName]));
  const displayByOriginal = new Map(participantRows.map((person) => [person.originalName, person.displayName]));
  const youNames = new Set(
    participantRows
      .filter((person) => person.isCurrentUser)
      .flatMap((person) => [person.senderKey, person.originalName, person.displayName]),
  );
  const mediaRows = await db.select().from(chatMedia).where(inArray(chatMedia.messageId, page.ids));
  const mediaByMessage = new Map(mediaRows.map((media) => [media.messageId, media]));
  const unmatchedNames = new Set<string>();
  for (const id of page.ids) {
    if (mediaByMessage.has(id)) continue;
    const message = byId.get(id);
    if (!message) continue;
    const name = attachmentName(message.mediaReference) || attachmentName(message.messageText);
    if (name) unmatchedNames.add(name);
  }
  const mediaByName = new Map<string, (typeof mediaRows)[number]>();
  if (unmatchedNames.size > 0 && memory.sourceImportId) {
    const extra = await db.select().from(chatMedia).where(and(
      eq(chatMedia.importId, memory.sourceImportId),
      inArray(chatMedia.originalFilename, [...unmatchedNames]),
    ));
    for (const row of extra) mediaByName.set(row.originalFilename.toLowerCase(), row);
  }

  const mark = evidenceHighlight();
  const data = page.ids.flatMap((id, index) => {
    const message = byId.get(id);
    if (!message) return [];
    const named = attachmentName(message.mediaReference) || attachmentName(message.messageText);
    const media = mediaByMessage.get(message.id) || (named ? mediaByName.get(named.toLowerCase()) : undefined);
    const senderName = displayByKey.get(message.senderName) || displayByOriginal.get(message.senderName) || message.senderName;
    return [{
      id: message.id,
      senderName,
      messageText: message.messageText,
      sentAt: message.sentAt,
      messageType: message.messageType,
      highlighted: mark.highlighted,
      relevance: mark.relevance,
      isYou: youNames.has(message.senderName) || youNames.has(senderName),
      media: media ? {
        id: media.id,
        type: media.mediaType,
        mimeType: media.mimeType,
        url: `/api/media/chat/${media.id}`,
      } : (message.mediaReference ? { filename: message.mediaReference } : null),
      cursor: encodeMessageCursor(page.orders[index] ?? index),
    }];
  });

  return { data, meta: evidencePageMeta({ total: page.total, limit, nextCursor: page.nextCursor }) };
}

async function linkedDateRange(memory: MemoryRow) {
  const [joined] = await db.select({
    earliest: sql<Date | null>`min(${chatMessages.sentAt})`,
    latest: sql<Date | null>`max(${chatMessages.sentAt})`,
  }).from(memoryMessages)
    .innerJoin(chatMessages, eq(chatMessages.id, memoryMessages.messageId))
    .where(eq(memoryMessages.memoryId, memory.id));
  if (joined?.earliest) return { start: joined.earliest, end: joined.latest };
  const ids = sourceIds(memory);
  if (ids.length === 0) return null;
  const [fallback] = await db.select({
    earliest: sql<Date | null>`min(${chatMessages.sentAt})`,
    latest: sql<Date | null>`max(${chatMessages.sentAt})`,
  }).from(chatMessages).where(inArray(chatMessages.id, ids));
  if (!fallback?.earliest) return null;
  return { start: fallback.earliest, end: fallback.latest };
}

export async function evidenceSummary(memory: MemoryRow, _query: Record<string, unknown>) {
  const page = await pageEvidenceMessages(memory, { limit: KEY_EVIDENCE_LIMIT });
  const range = await linkedDateRange(memory);
  const mediaCountRows = await db.select({ total: sql<number>`count(*)::int` }).from(memoryMedia).where(eq(memoryMedia.memoryId, memory.id));
  const presented = presentMemory(memory as unknown as Record<string, unknown>);
  const analysis = presentAiAnalysis(memory.metadata);
  const label = presented.confidenceLabel as string | null;
  const mediaCount = Number(mediaCountRows[0]?.total ?? 0);
  const reasonCodes: string[] = [];
  if ((page.meta.total || 0) > 0) reasonCodes.push('messages_linked');
  if (mediaCount > 0) reasonCodes.push('media_attached');
  if (memory.datePrecision === 'day') reasonCodes.push('date_known');
  if (label && reasonCodes.length === 0) reasonCodes.push('score_only');
  const reasons = reasonCodes.flatMap((code) => {
    const text = evidenceReasonText(code);
    return text ? [text] : [];
  });
  return {
    memoryId: memory.id,
    source: memory.source === 'AI' ? 'WhatsApp' : 'manual',
    sourceType: presented.sourceType,
    importId: memory.sourceImportId,
    sourceDateRange: range,
    messageCount: page.meta.total,
    mediaCount,
    confidence: presented.confidence ?? null,
    confidenceLevel: presented.confidenceLevel ?? null,
    confidenceLabel: label,
    whyItMatters: analysis.available ? analysis.whyItMatters : null,
    reasons,
    confidenceReasons: reasonCodes,
    keyMessages: page.data,
    evidence: page.data.map((message) => ({
      id: message.id,
      type: 'message',
      sourceReference: message.id,
      excerpt: message.messageText,
      createdAt: message.sentAt,
      highlighted: true,
    })),
    scope: page.meta.scope,
    completeConversation: page.meta.completeConversation,
    meta: page.meta,
  };
}

export async function listMemoryViewerMedia(userId: string, memoryId: string) {
  const [rows, added] = await Promise.all([
    db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, memoryId)).orderBy(asc(memoryMedia.sortOrder)),
    listVisibleUserAddedMedia(userId, memoryId),
  ]);
  const known = new Set(rows.map((row) => row.id));
  const extras = added.filter((item) => !known.has(item.id));
  const data = [
    ...rows.map((row) => ({
      id: row.id,
      type: row.category || row.mimeType || 'file',
      thumbnailUrl: row.chatMediaId
        ? thumbnailMediaPath(`/api/media/chat/${row.chatMediaId}`, row.mimeType, row.category)
        : (row.url ? thumbnailMediaPath(row.url, row.mimeType, row.category) : row.url),
      previewUrl: row.chatMediaId
        ? thumbnailMediaPath(`/api/media/chat/${row.chatMediaId}`, row.mimeType, row.category)
        : (row.url ? thumbnailMediaPath(row.url, row.mimeType, row.category) : row.url),
      width: null,
      height: null,
      duration: null,
      sortOrder: row.sortOrder,
      isCover: row.isCover,
      mimeType: row.mimeType,
      source: row.chatMediaId ? 'IMPORTED' : row.source,
    })),
    ...extras.map((item, index) => ({
      id: item.id,
      type: item.category || item.mimeType || 'file',
      thumbnailUrl: thumbnailMediaPath(item.url, item.mimeType, item.category),
      previewUrl: thumbnailMediaPath(item.url, item.mimeType, item.category),
      width: null,
      height: null,
      duration: null,
      sortOrder: rows.length + index,
      isCover: false,
      mimeType: item.mimeType,
      source: item.source || 'USER_ADDED',
    })),
  ];
  return { data, meta: { total: data.length } };
}

export async function listRelatedMemories(memory: MemoryRow) {
  if (!memory.relationshipId) return { data: [], meta: { total: 0 } };
  const rows = await db.select({
    id: memories.id,
    title: memories.title,
    date: memories.date,
    relationshipId: memories.relationshipId,
  }).from(memories)
    .where(and(
      eq(memories.relationshipId, memory.relationshipId),
      sql`${memories.id} <> ${memory.id}`,
      activeMemorySql,
    ))
    .orderBy(sql`abs(extract(epoch from (${memories.date} - (select anchor.date from ${memories} anchor where anchor.id = ${memory.id}))))`, asc(memories.id))
    .limit(6);
  const ids = rows.map((row) => row.id);
  const covers = ids.length
    ? await db.select().from(memoryMedia).where(and(inArray(memoryMedia.memoryId, ids), eq(memoryMedia.isCover, true)))
    : [];
  const coverByMemory = new Map(covers.map((cover) => [cover.memoryId, cover]));
  let collectionName: string | null = null;
  const rel = await db.select({ partnerName: relationships.partnerName }).from(relationships).where(eq(relationships.id, memory.relationshipId)).limit(1);
  collectionName = rel[0]?.partnerName || null;
  return {
    data: rows.map((row) => {
      const cover = coverByMemory.get(row.id);
      return {
        id: row.id,
        title: row.title,
        date: row.date,
        collection: collectionName,
        coverThumbnail: cover?.chatMediaId
          ? thumbnailMediaPath(`/api/media/chat/${cover.chatMediaId}`, cover.mimeType, cover.category)
          : (cover?.url ? thumbnailMediaPath(cover.url, cover.mimeType, cover.category) : null),
        reason: 'same_collection',
      };
    }),
    meta: { total: rows.length, limit: 6 },
  };
}

export async function listMemoryPeople(viewerId: string, memory: MemoryRow) {
  const people = await db.select().from(memoryPeople).where(eq(memoryPeople.memoryId, memory.id));
  const userIds = people.map((person) => person.userId).filter((id): id is string => Boolean(id));
  const userRows = userIds.length
    ? await db.select({ id: users.id, avatarUrl: users.avatarUrl }).from(users).where(inArray(users.id, userIds))
    : [];
  const avatars = new Map(userRows.map((user) => [user.id, user.avatarUrl]));
  const perspectives = await db.select({
    userId: memoryPerspectives.userId,
    updatedAt: memoryPerspectives.updatedAt,
  }).from(memoryPerspectives).where(and(
    eq(memoryPerspectives.memoryId, memory.id),
    eq(memoryPerspectives.status, 'ACTIVE'),
  ));
  const perspectiveByUser = new Map(perspectives.map((row) => [row.userId, row.updatedAt]));
  return {
    data: people.map((person) => ({
      id: person.id,
      displayName: person.displayName,
      avatarUrl: person.userId ? avatars.get(person.userId) || null : null,
      role: person.origin,
      perspectiveStatus: person.userId && perspectiveByUser.has(person.userId) ? 'added' : 'none',
    })),
    yourSide: {
      exists: perspectiveByUser.has(viewerId),
      updatedAt: perspectiveByUser.get(viewerId) || null,
    },
    meta: { total: people.length },
  };
}

export function aiUnderstanding(memory: MemoryRow) {
  return presentAiAnalysis(memory.metadata);
}

export function memoryInsights(memory: MemoryRow) {
  const analysis = presentAiAnalysis(memory.metadata);
  return { data: analysis.insights, meta: { total: analysis.insights.length } };
}
