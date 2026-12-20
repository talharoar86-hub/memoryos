import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { activeMemorySql } from './memoryExperience';
import { createHash, randomBytes } from 'crypto';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import {
  activityEvents,
  chatImports,
  chatMessages,
  collectionInvites,
  collectionMembers,
  memories,
  memoryPerspectives,
  memoryQuestionAnswers,
  memoryQuestions,
  notifications,
  pollOptions,
  polls,
  relationships,
  stories,
  users,
  userAddedMedia,
  votes,
  wrapped,
  memoryMedia,
  CollectionSettings,
  defaultCollectionSettings,
} from '@memoryos/database/src/schema';
import { loadMemoryCoverMedia } from './memoryList';
import {
  canAddPerspective,
  canAssignRole,
  canInvite,
  canUploadCollectionMedia,
  canLeaveCollection,
  canManageMembers,
  canRemoveMember,
  accessibleCollectionIds,
  isSecurityEvent,
  normalizeRole,
  permissionSummary,
  readPolicy,
  collectionTitle,
  displayNameFor,
  readCollectionCategory,
  filterPerspectivesForViewer,
  inviteExpiresAt,
  onThisDayLocalRanges,
  reflectionPrompts,
  resolveInviteStatus,
  yearsAgo,
} from './collaborationRules';

export type VerifiedCollectionContext = {
  rel: typeof relationships.$inferSelect;
  member: typeof collectionMembers.$inferSelect;
  members: typeof collectionMembers.$inferSelect[];
};

function calendarDayOr(column: typeof memories.date | typeof chatMessages.sentAt, now: Date) {
  const ranges = onThisDayLocalRanges(now);
  return or(...ranges.map((r) => and(gte(column, r.start), lt(column, r.end))))!;
}

export async function requireUserByClerkId(clerkUserId: string) {
  const rows = await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)).limit(1);
  if (rows.length === 0) throw new AppError(404, 'User not found', 'NOT_FOUND');
  return rows[0];
}

export async function ensureCollectionMembers(collectionId: string) {
  const [relRows, existing] = await Promise.all([
    db.select().from(relationships).where(eq(relationships.id, collectionId)).limit(1),
    db.select().from(collectionMembers).where(eq(collectionMembers.collectionId, collectionId)),
  ]);
  if (relRows.length === 0) throw new AppError(404, 'Collection not found', 'NOT_FOUND');
  const rel = relRows[0];
  const members = [...existing];
  const byUser = new Map(members.map((m) => [m.userId, m]));

  if (!byUser.has(rel.user1Id)) {
    const owner = await db.select().from(users).where(eq(users.id, rel.user1Id)).limit(1);
    if (owner.length) {
      const [inserted] = await db.insert(collectionMembers).values({
        collectionId,
        userId: rel.user1Id,
        role: 'OWNER',
        status: 'ACTIVE',
        displayName: displayNameFor(owner[0], 'Owner'),
        avatarUrl: owner[0].avatarUrl,
      }).returning();
      members.push(inserted);
      byUser.set(rel.user1Id, inserted);
    }
  }

  if (rel.user2Id && !byUser.has(rel.user2Id)) {
    const partner = await db.select().from(users).where(eq(users.id, rel.user2Id)).limit(1);
    const [inserted] = await db.insert(collectionMembers).values({
      collectionId,
      userId: rel.user2Id,
      role: 'CONTRIBUTOR',
      status: 'ACTIVE',
      displayName: partner[0] ? displayNameFor(partner[0], 'Member') : 'Member',
      avatarUrl: partner[0]?.avatarUrl || null,
    }).returning();
    members.push(inserted);
  }

  return { rel, members };
}

export async function getActiveMember(collectionId: string, userId: string) {
  const rows = await db.select().from(collectionMembers).where(
    and(
      eq(collectionMembers.collectionId, collectionId),
      eq(collectionMembers.userId, userId),
      eq(collectionMembers.status, 'ACTIVE'),
    ),
  ).limit(1);
  return rows[0] || null;
}

function activeMemberFromRows(members: typeof collectionMembers.$inferSelect[], userId: string) {
  return members.find((m) => m.userId === userId && m.status === 'ACTIVE') || null;
}

export async function assertCollectionAccess(userId: string, collectionId: string): Promise<VerifiedCollectionContext> {
  const { rel, members } = await ensureCollectionMembers(collectionId);
  const member = activeMemberFromRows(members, userId);
  if (member) return { rel, member, members };
  if (rel.user1Id === userId || rel.user2Id === userId) {
    const fallback = activeMemberFromRows(members, userId);
    if (fallback) return { rel, member: fallback, members };
  }
  throw new AppError(403, 'You do not have access to this collection', 'FORBIDDEN');
}

export async function getAccessibleCollectionIds(userId: string): Promise<string[]> {
  const [memberRows, relRows] = await Promise.all([
    db.select({
      id: collectionMembers.collectionId,
      status: collectionMembers.status,
    }).from(collectionMembers).where(eq(collectionMembers.userId, userId)),
    db.select({ id: relationships.id }).from(relationships).where(
      or(eq(relationships.user1Id, userId), eq(relationships.user2Id, userId)),
    ),
  ]);
  return accessibleCollectionIds({
    memberships: memberRows,
    relationshipIds: relRows.map((row) => row.id),
  });
}

export async function assertOwnedMemoryAccess(
  userId: string,
  memory: { ownerId: string; relationshipId: string | null; deletedAt?: Date | string | null },
) {
  if (memory.deletedAt) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  if (memory.ownerId !== userId) throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  if (memory.relationshipId) await assertCollectionAccess(userId, memory.relationshipId);
}

export async function listCollectionsForUser(userId: string, accessibleIds?: string[]) {
  const ids = accessibleIds ?? await getAccessibleCollectionIds(userId);
  if (ids.length === 0) return [];

  const [rels, memberRows, memoryCounts, storyCounts, wrappedCounts, activityUpdated] = await Promise.all([
    db.select().from(relationships).where(inArray(relationships.id, ids)),
    db.select().from(collectionMembers).where(inArray(collectionMembers.collectionId, ids)),
    db
      .select({ collectionId: memories.relationshipId, count: sql<number>`count(*)::int` })
      .from(memories)
      .where(inArray(memories.relationshipId, ids))
      .groupBy(memories.relationshipId),
    db
      .select({ collectionId: stories.relationshipId, count: sql<number>`count(*)::int` })
      .from(stories)
      .where(inArray(stories.relationshipId, ids))
      .groupBy(stories.relationshipId),
    db
      .select({ collectionId: wrapped.relationshipId, count: sql<number>`count(*)::int` })
      .from(wrapped)
      .where(inArray(wrapped.relationshipId, ids))
      .groupBy(wrapped.relationshipId),
    db
      .select({ collectionId: activityEvents.collectionId, at: sql<Date>`max(${activityEvents.createdAt})` })
      .from(activityEvents)
      .where(inArray(activityEvents.collectionId, ids))
      .groupBy(activityEvents.collectionId),
  ]);

  const userIds = Array.from(new Set(memberRows.map((m) => m.userId)));
  const userRows = userIds.length ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  const memMap = new Map(memoryCounts.map((r) => [r.collectionId, Number(r.count)]));
  const storyMap = new Map(storyCounts.map((r) => [r.collectionId, Number(r.count)]));
  const wrapMap = new Map(wrappedCounts.map((r) => [r.collectionId, Number(r.count)]));
  const updatedMap = new Map(activityUpdated.map((r) => [r.collectionId, r.at]));

  const membersByCollection = new Map<string, ReturnType<typeof mapMember>[]>();
  for (const row of memberRows) {
    if (row.status === 'LEFT' || row.status === 'REMOVED') continue;
    const list = membersByCollection.get(row.collectionId) || [];
    list.push(mapMember(row, userMap.get(row.userId)));
    membersByCollection.set(row.collectionId, list);
  }

  return rels.map((rel) => {
    const members = membersByCollection.get(rel.id) || [];
    const activeMembers = members.filter((m) => m.status === 'ACTIVE');
    const title = collectionTitle(rel);
    const updatedAt = updatedMap.get(rel.id) || rel.createdAt;
    return {
      id: rel.id,
      title,
      partnerName: rel.partnerName,
      anniversaryDate: rel.anniversaryDate,
      coverImageUrl: rel.coverImageUrl || null,
      description: rel.description || null,
      ...readCollectionCategory(rel.settings),
      createdAt: rel.createdAt,
      updatedAt,
      memberCount: activeMembers.length,
      memoryCount: memMap.get(rel.id) || 0,
      storyCount: storyMap.get(rel.id) || 0,
      wrappedCount: wrapMap.get(rel.id) || 0,
      members: activeMembers.slice(0, 4).map((m) => ({
        userId: m.userId,
        displayName: m.displayName,
        avatarUrl: m.avatarUrl,
        role: m.role,
        status: m.status,
      })),
      subtitle: activeMembers.map((m) => m.displayName).filter(Boolean).slice(0, 3).join(' & ') || title,
    };
  }).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function getHomeDashboard(userId: string) {
  const ids = await getAccessibleCollectionIds(userId);
  if (ids.length === 0) {
    return {
      collectionCount: 0,
      collections: [],
      recentMemories: [],
      recentStories: [],
      recentWrappeds: [],
      activity: [],
      onThisDay: [],
      continueWhereLeftOff: null,
    };
  }

  const now = new Date();
  const dayFilter = calendarDayOr(memories.date, now);

  const [collections, recentMemories, recentStories, recentWrappeds, hydratedActivity, onThisDayRows] = await Promise.all([
    listCollectionsForUser(userId, ids),
    db.select({
      id: memories.id,
      title: memories.title,
      date: memories.date,
      relationshipId: memories.relationshipId,
      isFavorite: memories.isFavorite,
      source: memories.source,
    }).from(memories).where(and(inArray(memories.relationshipId, ids), activeMemorySql)).orderBy(desc(memories.updatedAt)).limit(5),
    db.select({
      id: stories.id,
      title: stories.title,
      createdAt: stories.createdAt,
      relationshipId: stories.relationshipId,
      coverImageUrl: stories.coverImageUrl,
    }).from(stories).where(inArray(stories.relationshipId, ids)).orderBy(desc(stories.createdAt)).limit(3),
    db.select({
      id: wrapped.id,
      title: wrapped.title,
      createdAt: wrapped.createdAt,
      relationshipId: wrapped.relationshipId,
      status: wrapped.status,
    }).from(wrapped).where(inArray(wrapped.relationshipId, ids)).orderBy(desc(wrapped.createdAt)).limit(2),
    (async () => {
      const activityRows = await db.select().from(activityEvents).where(inArray(activityEvents.collectionId, ids)).orderBy(desc(activityEvents.createdAt)).limit(5);
      return hydrateActivity(activityRows, userId);
    })(),
    db.select({
      id: memories.id,
      title: memories.title,
      description: memories.description,
      date: memories.date,
      relationshipId: memories.relationshipId,
    }).from(memories).where(and(inArray(memories.relationshipId, ids), dayFilter, activeMemorySql)).orderBy(desc(memories.date)).limit(3),
  ]);

  const titleById = new Map(collections.map((c) => [c.id, c.title]));

  return {
    collectionCount: collections.length,
    collections: collections.slice(0, 6),
    recentMemories: recentMemories.map((m) => ({
      ...m,
      collectionId: m.relationshipId,
      collectionTitle: m.relationshipId ? titleById.get(m.relationshipId) || 'Collection' : 'Collection',
    })),
    recentStories: recentStories.map((s) => ({
      ...s,
      collectionId: s.relationshipId,
      collectionTitle: titleById.get(s.relationshipId) || 'Collection',
    })),
    recentWrappeds: recentWrappeds.map((w) => ({
      ...w,
      collectionId: w.relationshipId,
      collectionTitle: titleById.get(w.relationshipId) || 'Collection',
    })),
    activity: hydratedActivity.map((e) => ({
      ...e,
      collectionTitle: titleById.get(e.collectionId) || 'Collection',
    })),
    onThisDay: onThisDayRows.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description || null,
      date: m.date,
      collectionId: m.relationshipId,
      collectionTitle: m.relationshipId ? titleById.get(m.relationshipId) || 'Collection' : 'Collection',
      href: `/memories/${m.id}`,
      yearsAgo: yearsAgo(m.date, now),
    })),
    continueWhereLeftOff: collections[0]
      ? {
          collectionId: collections[0].id,
          collectionTitle: collections[0].title,
          updatedAt: collections[0].updatedAt,
        }
      : null,
  };
}

async function filterInAppRecipients<T extends { userId: string }>(recipients: T[]): Promise<T[]> {
  if (!recipients.length) return [];
  const rows = await db.select({ id: users.id, preferences: users.preferences }).from(users).where(inArray(users.id, recipients.map((recipient) => recipient.userId)));
  const allowed = new Set(rows.filter((row) => {
    const preferences = row.preferences as { inAppNotifications?: boolean } | null;
    return preferences?.inAppNotifications !== false;
  }).map((row) => row.id));
  return recipients.filter((recipient) => allowed.has(recipient.userId));
}

export async function canAccessMemory(userId: string, memory: { ownerId: string; relationshipId: string | null; visibility?: string | null; deletedAt?: Date | string | null }) {
  if (memory.deletedAt) return false;
  if (memory.relationshipId) {
    if (memory.visibility === 'PRIVATE' && memory.ownerId !== userId) return false;
    try {
      await assertCollectionAccess(userId, memory.relationshipId);
      return true;
    } catch {
      return false;
    }
  }
  return memory.ownerId === userId;
}

export async function emitCollaborationEvent(input: {
  collectionId: string;
  actorUserId: string;
  eventType: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  notify?: boolean;
  idempotencyKey?: string;
  preview?: string;
}) {
  if (input.idempotencyKey) {
    const existing = await db.select().from(activityEvents).where(eq(activityEvents.idempotencyKey, input.idempotencyKey)).limit(1);
    if (existing.length) return existing[0];
  }
  const [event] = await db.insert(activityEvents).values({
    collectionId: input.collectionId,
    actorUserId: input.actorUserId,
    eventType: input.eventType,
    entityType: input.entityType,
    entityId: input.entityId || null,
    metadata: input.metadata || {},
    idempotencyKey: input.idempotencyKey || null,
  }).returning();

  if (input.notify === false) return event;

  const members = await db.select().from(collectionMembers).where(
    and(eq(collectionMembers.collectionId, input.collectionId), eq(collectionMembers.status, 'ACTIVE')),
  );
  const security = isSecurityEvent(input.eventType);
  const recipients = await filterInAppRecipients(members.filter((m) => m.userId !== input.actorUserId && (security || !m.muteRoutine)));
  if (recipients.length > 0) {
    await db.insert(notifications).values(
      recipients.map((m) => ({
        recipientUserId: m.userId,
        actorUserId: input.actorUserId,
        type: input.eventType,
        entityType: input.entityType,
        entityId: input.entityId || input.collectionId,
        collectionId: input.collectionId,
        preview: input.preview || null,
      })),
    );
  }
  return event;
}

function mapMember(row: typeof collectionMembers.$inferSelect, user?: typeof users.$inferSelect | null) {
  return {
    id: row.id,
    collectionId: row.collectionId,
    userId: row.userId,
    role: row.role,
    status: row.status,
    joinedAt: row.joinedAt,
    displayName: row.displayName || (user ? displayNameFor(user) : 'Member'),
    avatarUrl: row.avatarUrl || user?.avatarUrl || null,
  };
}

export async function listMembers(collectionId: string, preloadedRows?: typeof collectionMembers.$inferSelect[]) {
  const rows = preloadedRows ?? await db.select().from(collectionMembers).where(eq(collectionMembers.collectionId, collectionId));
  const userIds = rows.map((r) => r.userId);
  const userRows = userIds.length
    ? await db.select().from(users).where(inArray(users.id, userIds))
    : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));
  return rows
    .filter((r) => r.status !== 'LEFT' && r.status !== 'REMOVED')
    .map((r) => mapMember(r, userMap.get(r.userId)));
}

export async function getCollectionHeader(userId: string, collectionId: string) {
  const access = await assertCollectionAccess(userId, collectionId);
  const { rel, members: memberRows } = access;
  const visibleMembers = memberRows.filter((row) => row.status !== 'LEFT' && row.status !== 'REMOVED');
  const memberUserIds = visibleMembers.map((row) => row.userId);

  const [userRows, memoryCountRow, storyCountRow, wrappedCountRow] = await Promise.all([
    memberUserIds.length
      ? db.select().from(users).where(inArray(users.id, memberUserIds))
      : Promise.resolve([] as typeof users.$inferSelect[]),
    db.select({ count: sql<number>`count(*)::int` }).from(memories).where(eq(memories.relationshipId, collectionId)).then((rows) => rows[0]),
    db.select({ count: sql<number>`count(*)::int` }).from(stories).where(eq(stories.relationshipId, collectionId)).then((rows) => rows[0]),
    db.select({ count: sql<number>`count(*)::int` }).from(wrapped).where(eq(wrapped.relationshipId, collectionId)).then((rows) => rows[0]),
  ]);

  const userMap = new Map(userRows.map((user) => [user.id, user]));
  const members = visibleMembers.map((row) => {
    const mapped = mapMember(row, userMap.get(row.userId));
    return {
      userId: mapped.userId,
      displayName: mapped.displayName,
      avatarUrl: mapped.avatarUrl,
      role: mapped.role,
    };
  });

  return {
    id: rel.id,
    title: collectionTitle(rel),
    description: rel.description || null,
    coverImageUrl: rel.coverImageUrl || null,
    ...readCollectionCategory(rel.settings),
    members,
    memberCount: visibleMembers.filter((row) => row.status === 'ACTIVE').length,
    memoryCount: Number(memoryCountRow?.count || 0),
    storyCount: Number(storyCountRow?.count || 0),
    wrappedCount: Number(wrappedCountRow?.count || 0),
  };
}

export async function getCollectionOverview(userId: string, collectionId: string) {
  const access = await assertCollectionAccess(userId, collectionId);
  const { rel, member, members: memberRows } = access;
  const memberUserIds = memberRows.map((m) => m.userId);

  const [
    userRows,
    pendingInviteRows,
    memoryCountRow,
    storyCountRow,
    wrappedCountRow,
    memoryRows,
    storyRows,
    wrappedRows,
    latestActivity,
    pollRows,
  ] = await Promise.all([
    memberUserIds.length ? db.select().from(users).where(inArray(users.id, memberUserIds)) : Promise.resolve([] as typeof users.$inferSelect[]),
    db.select().from(collectionInvites).where(
      and(eq(collectionInvites.collectionId, collectionId), eq(collectionInvites.status, 'PENDING')),
    ),
    db.select({ count: sql<number>`count(*)::int` }).from(memories).where(eq(memories.relationshipId, collectionId)).then((r) => r[0]),
    db.select({ count: sql<number>`count(*)::int` }).from(stories).where(eq(stories.relationshipId, collectionId)).then((r) => r[0]),
    db.select({ count: sql<number>`count(*)::int` }).from(wrapped).where(eq(wrapped.relationshipId, collectionId)).then((r) => r[0]),
    db.select({
      id: memories.id,
      title: memories.title,
      date: memories.date,
      isFavorite: memories.isFavorite,
      source: memories.source,
      relationshipId: memories.relationshipId,
    }).from(memories).where(and(
      eq(memories.relationshipId, collectionId),
      or(eq(memories.ownerId, userId), sql`${memories.visibility} <> 'PRIVATE'`),
      activeMemorySql,
    )).orderBy(desc(memories.date)).limit(8),
    db.select({
      id: stories.id,
      title: stories.title,
      coverImageUrl: stories.coverImageUrl,
      createdAt: stories.createdAt,
      relationshipId: stories.relationshipId,
      sourceImportId: stories.sourceImportId,
      chapterCount: sql<number>`(select count(*)::int from chapters where story_id = ${stories.id})`,
      sourceMemoryCount: sql<number>`coalesce((${stories.generationMetadata}->>'sourceMemoryCount')::int, 0)`,
    }).from(stories).where(eq(stories.relationshipId, collectionId)).orderBy(desc(stories.createdAt)).limit(3),
    db.select({
      id: wrapped.id,
      title: wrapped.title,
      createdAt: wrapped.createdAt,
      relationshipId: wrapped.relationshipId,
      status: wrapped.status,
    }).from(wrapped).where(eq(wrapped.relationshipId, collectionId)).orderBy(desc(wrapped.createdAt)).limit(3),
    (async () => {
      const activity = await db.select().from(activityEvents).where(eq(activityEvents.collectionId, collectionId)).orderBy(desc(activityEvents.createdAt)).limit(5);
      return hydrateActivity(activity, userId);
    })(),
    db.select().from(polls).where(eq(polls.collectionId, collectionId)).orderBy(desc(polls.createdAt)).limit(20),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const members = memberRows
    .filter((r) => r.status !== 'LEFT' && r.status !== 'REMOVED')
    .map((r) => mapMember(r, userMap.get(r.userId)));
  const pendingInvite = pendingInviteRows
    .map((inv) => ({ ...inv, resolved: resolveInviteStatus(inv) }))
    .find((inv) => inv.resolved === 'PENDING') || null;
  const covers = await loadMemoryCoverMedia(userId, memoryRows.map((memory) => memory.id));

  const pollIds = pollRows.map((poll) => poll.id);
  const [pollOptionRows, pollVoteRows] = pollIds.length
    ? await Promise.all([
        db.select().from(pollOptions).where(inArray(pollOptions.pollId, pollIds)),
        db.select().from(votes).where(inArray(votes.pollId, pollIds)),
      ])
    : [[], []] as [typeof pollOptions.$inferSelect[], typeof votes.$inferSelect[]];
  const voteCounts = new Map<string, number>();
  pollVoteRows.forEach((vote) => voteCounts.set(vote.pollId, (voteCounts.get(vote.pollId) || 0) + 1));
  const myVotes = new Map(pollVoteRows.filter((vote) => vote.userId === userId).map((vote) => [vote.pollId, vote.optionId]));
  const now = Date.now();
  const pollList = pollRows.map((poll) => {
    const closed = poll.state !== 'OPEN' || (poll.closesAt ? poll.closesAt.getTime() <= now : false);
    return {
      id: poll.id,
      question: poll.question,
      state: closed && poll.state === 'OPEN' ? 'CLOSED' : poll.state,
      targetType: poll.targetType,
      targetId: poll.targetId,
      creatorId: poll.creatorId,
      closesAt: poll.closesAt,
      createdAt: poll.createdAt,
      optionCount: pollOptionRows.filter((option) => option.pollId === poll.id).length,
      totalVotes: voteCounts.get(poll.id) || 0,
      mine: myVotes.get(poll.id) || null,
    };
  });

  return {
    id: rel.id,
    title: collectionTitle(rel),
    partnerName: rel.partnerName,
    anniversaryDate: rel.anniversaryDate,
    coverImageUrl: rel.coverImageUrl || null,
    description: rel.description || null,
    ...readCollectionCategory(rel.settings),
    createdAt: rel.createdAt,
    viewer: { userId, role: member.role, status: member.status },
    members,
    memberCount: members.filter((m) => m.status === 'ACTIVE').length,
    memoryCount: Number(memoryCountRow?.count || 0),
    storyCount: Number(storyCountRow?.count || 0),
    wrappedCount: Number(wrappedCountRow?.count || 0),
    invite: pendingInvite
      ? {
          id: pendingInvite.id,
          status: pendingInvite.resolved,
          expiresAt: pendingInvite.expiresAt,
          createdAt: pendingInvite.createdAt,
        }
      : null,
    recentMemories: memoryRows.map((memory) => ({
      ...memory,
      media: covers.get(memory.id) || [],
    })),
    stories: storyRows,
    wrappeds: wrappedRows,
    latestActivity,
    polls: pollList,
  };
}

async function hydrateActivity(events: typeof activityEvents.$inferSelect[], viewerUserId: string) {
  const actorIds = Array.from(new Set(events.map((e) => e.actorUserId)));
  const actors = actorIds.length ? await db.select().from(users).where(inArray(users.id, actorIds)) : [];
  const actorMap = new Map(actors.map((a) => [a.id, a]));
  return events.map((e) => {
    const actor = actorMap.get(e.actorUserId);
    const you = e.actorUserId === viewerUserId;
    return {
      id: e.id,
      collectionId: e.collectionId,
      eventType: e.eventType,
      entityType: e.entityType,
      entityId: e.entityId,
      metadata: e.metadata,
      createdAt: e.createdAt,
      actor: {
        userId: e.actorUserId,
        displayName: you ? 'You' : displayNameFor(actor || {}, 'Someone'),
        avatarUrl: actor?.avatarUrl || null,
        isYou: you,
      },
    };
  });
}

function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function inviteUrlFor(appOrigin: string, token: string): string {
  return `${appOrigin.replace(/\/$/, '')}/invite/${token}`;
}

function assignableRole(actorRole: string, requested?: string | null): 'EDITOR' | 'CONTRIBUTOR' | 'VIEWER' {
  const next = requested ? normalizeRole(requested) : 'CONTRIBUTOR';
  if (next === 'OWNER') throw new AppError(403, 'Ownership is transferred, not invited', 'FORBIDDEN');
  if (next === 'EDITOR' && normalizeRole(actorRole) !== 'OWNER') {
    throw new AppError(403, 'Only the owner can invite an editor', 'FORBIDDEN');
  }
  if (next === 'VIEWER') return 'VIEWER';
  if (next === 'EDITOR') return 'EDITOR';
  return 'CONTRIBUTOR';
}

export async function createInvite(
  userId: string,
  collectionId: string,
  appOrigin: string,
  input?: { role?: string | null; note?: string | null; inviteeUserId?: string | null },
) {
  const { member, rel } = await assertCollectionAccess(userId, collectionId);
  const policy = readPolicy(rel.settings);
  if (!canInvite(member.role, member.status, policy.editorCanInvite)) {
    throw new AppError(403, 'You cannot invite members to this collection', 'FORBIDDEN');
  }
  const role = assignableRole(member.role, input?.role);
  const pending = await db.select().from(collectionInvites).where(and(
    eq(collectionInvites.collectionId, collectionId),
    eq(collectionInvites.status, 'PENDING'),
    eq(collectionInvites.role, role),
  )).orderBy(desc(collectionInvites.createdAt)).limit(5);
  const reusable = pending.find((invite) => resolveInviteStatus(invite) === 'PENDING' && !input?.inviteeUserId && !invite.inviteeUserId);
  if (reusable) {
    return {
      id: reusable.id,
      status: 'PENDING' as const,
      role: reusable.role,
      token: reusable.token,
      expiresAt: reusable.expiresAt,
      inviteUrl: inviteUrlFor(appOrigin, reusable.token),
      permissions: permissionSummary(reusable.role, policy),
      reused: true,
    };
  }

  const token = randomBytes(32).toString('hex');
  const [invite] = await db.insert(collectionInvites).values({
    collectionId,
    inviterUserId: userId,
    token,
    tokenHash: hashInviteToken(token),
    role,
    note: input?.note?.trim().slice(0, 280) || null,
    inviteeUserId: input?.inviteeUserId || null,
    status: 'PENDING',
    expiresAt: inviteExpiresAt(),
  }).returning();

  return {
    id: invite.id,
    status: 'PENDING' as const,
    role: invite.role,
    token: invite.token,
    expiresAt: invite.expiresAt,
    inviteUrl: inviteUrlFor(appOrigin, invite.token),
    permissions: permissionSummary(invite.role, policy),
    reused: false,
  };
}

export async function getInviteForOwner(userId: string, collectionId: string, appOrigin: string) {
  const { member, rel } = await assertCollectionAccess(userId, collectionId);
  const policy = readPolicy(rel.settings);
  const rows = await db.select().from(collectionInvites).where(eq(collectionInvites.collectionId, collectionId)).orderBy(desc(collectionInvites.createdAt)).limit(8);
  const current = rows[0] || null;
  const status = current ? resolveInviteStatus(current) : 'none';
  const allowed = canInvite(member.role, member.status, policy.editorCanInvite);
  return {
    title: collectionTitle(rel),
    canInvite: allowed,
    invites: rows.map((invite) => {
      const inviteStatus = resolveInviteStatus(invite);
      return {
        id: invite.id,
        status: inviteStatus,
        role: invite.role,
        expiresAt: invite.expiresAt,
        inviteUrl: inviteStatus === 'PENDING' && allowed ? inviteUrlFor(appOrigin, invite.token) : null,
        createdAt: invite.createdAt,
        permissions: permissionSummary(invite.role, policy),
      };
    }),
    invite: current && status !== 'none'
      ? {
          id: current.id,
          status,
          role: current.role,
          expiresAt: current.expiresAt,
          inviteUrl: status === 'PENDING' && allowed ? inviteUrlFor(appOrigin, current.token) : null,
          createdAt: current.createdAt,
          permissions: permissionSummary(current.role, policy),
        }
      : null,
  };
}

export async function revokeInvite(userId: string, collectionId: string, inviteId: string) {
  const { member } = await assertCollectionAccess(userId, collectionId);
  if (!canManageMembers(member.role, member.status)) {
    throw new AppError(403, 'Only the owner can revoke invites', 'FORBIDDEN');
  }
  const rows = await db.select().from(collectionInvites).where(
    and(eq(collectionInvites.id, inviteId), eq(collectionInvites.collectionId, collectionId)),
  ).limit(1);
  if (!rows.length) throw new AppError(404, 'Invite not found', 'NOT_FOUND');
  const [updated] = await db.update(collectionInvites).set({
    status: 'REVOKED',
    revokedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(collectionInvites.id, inviteId)).returning();
  return updated;
}

async function findInviteByToken(token: string) {
  const rows = await db.select().from(collectionInvites).where(or(
    eq(collectionInvites.token, token),
    eq(collectionInvites.tokenHash, hashInviteToken(token)),
  )).limit(1);
  return rows[0] || null;
}

export async function getInvitePreview(token: string) {
  const invite = await findInviteByToken(token);
  if (!invite) throw new AppError(404, 'This invite has expired or was revoked', 'NOT_FOUND');
  const status = resolveInviteStatus(invite);
  if (status !== 'PENDING') {
    return {
      status,
      collectionId: null,
      title: null,
      coverImageUrl: null,
      inviterName: null,
      inviterAvatarUrl: null,
      role: null,
      permissions: [],
      expiresAt: invite.expiresAt,
    };
  }
  const rel = await db.select().from(relationships).where(eq(relationships.id, invite.collectionId)).limit(1);
  const inviter = await db.select().from(users).where(eq(users.id, invite.inviterUserId)).limit(1);
  const policy = readPolicy(rel[0]?.settings);
  return {
    collectionId: invite.collectionId,
    title: rel[0] ? collectionTitle(rel[0]) : 'Our Story',
    coverImageUrl: rel[0]?.coverImageUrl || null,
    inviterName: inviter[0] ? displayNameFor(inviter[0], 'Someone') : 'Someone',
    inviterAvatarUrl: inviter[0]?.avatarUrl || null,
    role: invite.role,
    permissions: permissionSummary(invite.role, policy),
    status,
    expiresAt: invite.expiresAt,
  };
}

export async function acceptInvite(userId: string, token: string) {
  return db.transaction(async (tx) => {
    const rows = await tx.select().from(collectionInvites).where(or(
      eq(collectionInvites.token, token),
      eq(collectionInvites.tokenHash, hashInviteToken(token)),
    )).limit(1);
    if (!rows.length) throw new AppError(404, 'This invite has expired or was revoked', 'NOT_FOUND');
    const invite = rows[0];
    const status = resolveInviteStatus(invite);
    if (invite.inviteeUserId && invite.inviteeUserId !== userId) {
      throw new AppError(403, 'This invite has expired or was revoked', 'INVITE_INVALID');
    }
    if (status === 'REVOKED' || status === 'DECLINED') throw new AppError(410, 'This invite has expired or was revoked', 'INVITE_REVOKED');
    if (status === 'EXPIRED') {
      await tx.update(collectionInvites).set({ status: 'EXPIRED', updatedAt: new Date() }).where(eq(collectionInvites.id, invite.id));
      throw new AppError(410, 'This invite has expired', 'INVITE_EXPIRED');
    }
    if (status === 'ACCEPTED' && invite.acceptedByUserId === userId) {
      return { collectionId: invite.collectionId, alreadyMember: true };
    }
    if (status !== 'PENDING') throw new AppError(409, 'This invite is no longer valid', 'INVITE_INVALID');
    if (invite.inviterUserId === userId) {
      throw new AppError(400, 'You cannot accept your own invite', 'INVALID_INVITE');
    }

    const relRows = await tx.select().from(relationships).where(eq(relationships.id, invite.collectionId)).limit(1);
    if (!relRows.length) throw new AppError(404, 'Collection not found', 'NOT_FOUND');
    const rel = relRows[0];

    const existingMember = await tx.select().from(collectionMembers).where(
      and(eq(collectionMembers.collectionId, invite.collectionId), eq(collectionMembers.userId, userId)),
    ).limit(1);

    const userRows = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    const name = userRows[0] ? displayNameFor(userRows[0]) : 'Member';

    if (existingMember.length && existingMember[0].status === 'ACTIVE') {
      await tx.update(collectionInvites).set({
        status: 'ACCEPTED',
        acceptedByUserId: userId,
        acceptedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(collectionInvites.id, invite.id));
      return { collectionId: invite.collectionId, alreadyMember: true };
    }

    if (existingMember.length) {
      await tx.update(collectionMembers).set({
        status: 'ACTIVE',
        role: existingMember[0].role === 'OWNER' ? 'OWNER' : normalizeRole(invite.role),
        displayName: name,
        avatarUrl: userRows[0]?.avatarUrl || existingMember[0].avatarUrl,
        joinedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(collectionMembers.id, existingMember[0].id));
    } else {
      await tx.insert(collectionMembers).values({
        collectionId: invite.collectionId,
        userId,
        role: normalizeRole(invite.role) === 'OWNER' ? 'CONTRIBUTOR' : normalizeRole(invite.role),
        status: 'ACTIVE',
        displayName: name,
        avatarUrl: userRows[0]?.avatarUrl || null,
      });
    }

    if (!rel.user2Id) {
      await tx.update(relationships).set({ user2Id: userId, status: 'ACTIVE' }).where(eq(relationships.id, invite.collectionId));
    } else if (rel.status !== 'ACTIVE') {
      await tx.update(relationships).set({ status: 'ACTIVE' }).where(eq(relationships.id, invite.collectionId));
    }

    await tx.update(collectionInvites).set({
      status: 'ACCEPTED',
      acceptedByUserId: userId,
      acceptedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(collectionInvites.id, invite.id));

    await tx.insert(activityEvents).values({
      collectionId: invite.collectionId,
      actorUserId: userId,
      eventType: 'MEMBER_JOINED',
      entityType: 'COLLECTION',
      entityId: invite.collectionId,
      metadata: {},
    });

    const members = await tx.select().from(collectionMembers).where(
      and(eq(collectionMembers.collectionId, invite.collectionId), eq(collectionMembers.status, 'ACTIVE')),
    );
    const others = await filterInAppRecipients(members.filter((m) => m.userId !== userId));
    if (others.length) {
      await tx.insert(notifications).values(others.map((m) => ({
        recipientUserId: m.userId,
        actorUserId: userId,
        type: 'MEMBER_JOINED',
        entityType: 'COLLECTION',
        entityId: invite.collectionId,
        collectionId: invite.collectionId,
      })));
    }

    return { collectionId: invite.collectionId, alreadyMember: false };
  });
}

export async function removeMember(actorUserId: string, collectionId: string, targetUserId: string) {
  const { member } = await assertCollectionAccess(actorUserId, collectionId);
  const target = await db.select().from(collectionMembers).where(
    and(eq(collectionMembers.collectionId, collectionId), eq(collectionMembers.userId, targetUserId)),
  ).limit(1);
  if (!target.length) throw new AppError(404, 'Member not found', 'NOT_FOUND');
  if (!canRemoveMember(member.role, target[0].role, targetUserId, actorUserId)) {
    throw new AppError(403, 'You cannot remove this member', 'FORBIDDEN');
  }
  await db.update(collectionMembers).set({ status: 'REMOVED', updatedAt: new Date() }).where(eq(collectionMembers.id, target[0].id));
  await db.insert(notifications).values({
    recipientUserId: targetUserId,
    actorUserId,
    type: 'ACCESS_REVOKED',
    entityType: 'COLLECTION',
    entityId: collectionId,
    collectionId,
    preview: 'You no longer have access to this collection.',
  });
  await emitCollaborationEvent({
    collectionId,
    actorUserId,
    eventType: 'MEMBER_REMOVED',
    entityType: 'COLLECTION',
    entityId: collectionId,
    notify: false,
  });
  return { ok: true };
}

export async function declineInvite(userId: string, token: string) {
  const invite = await findInviteByToken(token);
  if (!invite) throw new AppError(410, 'This invite has expired or was revoked', 'INVITE_INVALID');
  const status = resolveInviteStatus(invite);
  if (status !== 'PENDING') throw new AppError(410, 'This invite has expired or was revoked', 'INVITE_INVALID');
  if (invite.inviteeUserId && invite.inviteeUserId !== userId) {
    throw new AppError(410, 'This invite has expired or was revoked', 'INVITE_INVALID');
  }
  await db.update(collectionInvites).set({
    status: 'DECLINED',
    declinedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(collectionInvites.id, invite.id));
  await db.insert(notifications).values({
    recipientUserId: invite.inviterUserId,
    actorUserId: userId,
    type: 'INVITE_DECLINED',
    entityType: 'COLLECTION',
    entityId: invite.collectionId,
    collectionId: invite.collectionId,
    preview: 'An invite was declined',
  });
  return { ok: true };
}

export async function changeMemberRole(actorUserId: string, collectionId: string, targetUserId: string, role: string) {
  const { member } = await assertCollectionAccess(actorUserId, collectionId);
  if (!canAssignRole(member.role, role)) throw new AppError(403, 'You cannot change this role', 'FORBIDDEN');
  const next = normalizeRole(role);
  const target = await db.select().from(collectionMembers).where(and(
    eq(collectionMembers.collectionId, collectionId),
    eq(collectionMembers.userId, targetUserId),
    eq(collectionMembers.status, 'ACTIVE'),
  )).limit(1);
  if (!target.length || normalizeRole(target[0].role) === 'OWNER') throw new AppError(404, 'Member not found', 'NOT_FOUND');
  await db.update(collectionMembers).set({ role: next, updatedAt: new Date() }).where(eq(collectionMembers.id, target[0].id));
  await db.insert(notifications).values({
    recipientUserId: targetUserId,
    actorUserId,
    type: 'ROLE_CHANGED',
    entityType: 'COLLECTION',
    entityId: collectionId,
    collectionId,
    preview: `Your role is now ${next.toLowerCase()}`,
  });
  await emitCollaborationEvent({
    collectionId,
    actorUserId,
    eventType: 'ROLE_CHANGED',
    entityType: 'COLLECTION',
    entityId: collectionId,
    metadata: { role: next },
    notify: false,
  });
  return { ok: true, role: next };
}

export async function requestOwnershipTransfer(actorUserId: string, collectionId: string, targetUserId: string) {
  const { member, rel } = await assertCollectionAccess(actorUserId, collectionId);
  if (normalizeRole(member.role) !== 'OWNER') throw new AppError(403, 'Only the owner can transfer this collection', 'FORBIDDEN');
  const target = await db.select().from(collectionMembers).where(and(
    eq(collectionMembers.collectionId, collectionId),
    eq(collectionMembers.userId, targetUserId),
    eq(collectionMembers.status, 'ACTIVE'),
  )).limit(1);
  if (!target.length || targetUserId === actorUserId) throw new AppError(404, 'Choose another member', 'NOT_FOUND');
  const settings = { ...((rel.settings as CollectionSettings) || defaultCollectionSettings), pendingTransfer: { toUserId: targetUserId, fromUserId: actorUserId, requestedAt: new Date().toISOString() } };
  await db.update(relationships).set({ settings, updatedAt: new Date() }).where(eq(relationships.id, collectionId));
  await db.insert(notifications).values({
    recipientUserId: targetUserId,
    actorUserId,
    type: 'OWNERSHIP_TRANSFER',
    entityType: 'COLLECTION',
    entityId: collectionId,
    collectionId,
    preview: 'You have been asked to become the owner',
  });
  return { ok: true };
}

export async function acceptOwnershipTransfer(userId: string, collectionId: string) {
  const { rel, member } = await assertCollectionAccess(userId, collectionId);
  const pending = (rel.settings as CollectionSettings | null)?.pendingTransfer;
  if (!pending || pending.toUserId !== userId) throw new AppError(403, 'There is no transfer waiting for you', 'FORBIDDEN');
  await db.update(collectionMembers).set({ role: 'EDITOR', updatedAt: new Date() }).where(and(
    eq(collectionMembers.collectionId, collectionId),
    eq(collectionMembers.userId, pending.fromUserId),
  ));
  await db.update(collectionMembers).set({ role: 'OWNER', updatedAt: new Date() }).where(eq(collectionMembers.id, member.id));
  const settings = { ...((rel.settings as CollectionSettings) || {}), pendingTransfer: null };
  await db.update(relationships).set({
    user1Id: userId,
    user2Id: rel.user2Id === userId ? null : rel.user2Id,
    settings,
    updatedAt: new Date(),
  }).where(eq(relationships.id, collectionId));
  return { ok: true };
}

export async function setCollectionMute(userId: string, collectionId: string, muteRoutine: boolean) {
  const { member } = await assertCollectionAccess(userId, collectionId);
  await db.update(collectionMembers).set({ muteRoutine, updatedAt: new Date() }).where(eq(collectionMembers.id, member.id));
  return { muteRoutine };
}

export async function revokeAllInvites(userId: string, collectionId: string) {
  const { member } = await assertCollectionAccess(userId, collectionId);
  if (!canManageMembers(member.role, member.status)) throw new AppError(403, 'Only the owner can revoke invites', 'FORBIDDEN');
  await db.update(collectionInvites).set({ status: 'REVOKED', revokedAt: new Date(), updatedAt: new Date() }).where(and(
    eq(collectionInvites.collectionId, collectionId),
    eq(collectionInvites.status, 'PENDING'),
  ));
  return { ok: true };
}

export async function leaveCollection(userId: string, collectionId: string) {
  const { member } = await assertCollectionAccess(userId, collectionId);
  if (!canLeaveCollection(member.role)) {
    throw new AppError(403, 'Owners cannot leave their collection', 'FORBIDDEN');
  }
  await db.update(collectionMembers).set({ status: 'LEFT', updatedAt: new Date() }).where(eq(collectionMembers.id, member.id));
  return { ok: true };
}

export async function listPerspectives(userId: string, memoryId: string) {
  const memoryRows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  const memory = memoryRows[0];
  if (!(await canAccessMemory(userId, memory))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  const rows = await db.select().from(memoryPerspectives).where(
    and(eq(memoryPerspectives.memoryId, memoryId), eq(memoryPerspectives.status, 'ACTIVE')),
  ).orderBy(asc(memoryPerspectives.createdAt));
  const visible = filterPerspectivesForViewer(userId, rows);
  const userIds = visible.map((p) => p.userId);
  const userRows = userIds.length ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const media = await db.select().from(userAddedMedia).where(eq(userAddedMedia.memoryId, memoryId));
  const memberRows = memory.relationshipId
    ? await db.select().from(collectionMembers).where(eq(collectionMembers.collectionId, memory.relationshipId))
    : [];
  const roleByUser = new Map(memberRows.map((member) => [member.userId, member.role]));
  return visible.map((p) => ({
    id: p.id,
    memoryId: p.memoryId,
    userId: p.userId,
    body: p.body,
    visibility: p.visibility,
    version: p.version,
    role: roleByUser.get(p.userId) || null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    isYou: p.userId === userId,
    displayName: displayNameFor(userMap.get(p.userId) || {}, p.userId === userId ? 'You' : 'Member'),
    avatarUrl: userMap.get(p.userId)?.avatarUrl || null,
    media: media.filter((m) => m.perspectiveId === p.id).map(mapUserMedia),
  }));
}

export async function upsertPerspective(
  userId: string,
  memoryId: string,
  body: string,
  visibility: 'SHARED' | 'PRIVATE',
  perspectiveId?: string | null,
  expectedVersion?: number | null,
) {
  const trimmed = (body || '').trim();
  if (!trimmed) throw new AppError(400, 'Write something from your perspective', 'VALIDATION_ERROR');
  if (visibility !== 'SHARED' && visibility !== 'PRIVATE') {
    throw new AppError(400, 'Invalid visibility', 'VALIDATION_ERROR');
  }
  const memoryRows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  const memory = memoryRows[0];
  if (!(await canAccessMemory(userId, memory))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  if (!memory.relationshipId) {
    throw new AppError(400, 'This memory is not in a shared collection', 'VALIDATION_ERROR');
  }
  const access = await assertCollectionAccess(userId, memory.relationshipId);
  if (!canAddPerspective(access.member.role, access.member.status)) {
    throw new AppError(403, 'You no longer have access to add your side', 'FORBIDDEN');
  }

  return db.transaction(async (tx) => {
    let row: typeof memoryPerspectives.$inferSelect;
    let created = false;
    if (perspectiveId) {
      const existing = await tx.select().from(memoryPerspectives).where(
        and(
          eq(memoryPerspectives.id, perspectiveId),
          eq(memoryPerspectives.memoryId, memoryId),
          eq(memoryPerspectives.userId, userId),
        ),
      ).limit(1);
      if (!existing.length) throw new AppError(404, 'Side not found', 'NOT_FOUND');
      if (expectedVersion != null && existing[0].version !== expectedVersion) {
        throw new AppError(409, 'This side was saved on another device.', 'CONFLICT', {
          savedBody: existing[0].body,
          savedVersion: existing[0].version,
        });
      }
      const updated = await tx.update(memoryPerspectives).set({
        body: trimmed,
        visibility,
        status: 'ACTIVE',
        version: existing[0].version + 1,
        updatedAt: new Date(),
      }).where(eq(memoryPerspectives.id, existing[0].id)).returning();
      row = updated[0];
    } else {
      const inserted = await tx.insert(memoryPerspectives).values({
        memoryId,
        userId,
        body: trimmed,
        visibility,
      }).returning();
      row = inserted[0];
      created = true;
    }

    await tx.insert(activityEvents).values({
      collectionId: memory.relationshipId!,
      actorUserId: userId,
      eventType: 'PERSPECTIVE_ADDED',
      entityType: 'MEMORY',
      entityId: memoryId,
      metadata: { visibility },
    });

    if (created && visibility === 'SHARED') {
      const members = await tx.select().from(collectionMembers).where(
        and(eq(collectionMembers.collectionId, memory.relationshipId!), eq(collectionMembers.status, 'ACTIVE')),
      );
      const others = await filterInAppRecipients(members.filter((m) => m.userId !== userId));
      if (others.length) {
        await tx.insert(notifications).values(others.map((m) => ({
          recipientUserId: m.userId,
          actorUserId: userId,
          type: 'PERSPECTIVE_ADDED',
          entityType: 'MEMORY',
          entityId: memoryId,
          collectionId: memory.relationshipId,
        })));
      }
    }

    return row;
  });
}

function mapUserMedia(m: typeof userAddedMedia.$inferSelect) {
  return {
    id: m.id,
    memoryId: m.memoryId,
    url: `/api/user-media/${m.id}`,
    mimeType: m.mimeType,
    category: m.category,
    sizeBytes: m.sizeBytes,
    source: m.source || 'USER_ADDED',
    addedByUserId: m.addedByUserId,
    perspectiveId: m.perspectiveId,
    createdAt: m.createdAt,
  };
}

/** User-added files for a memory the caller can already access. Skips a second memory read. */
export async function listVisibleUserAddedMedia(userId: string, memoryId: string) {
  const added = await db.select().from(userAddedMedia).where(eq(userAddedMedia.memoryId, memoryId));
  if (added.length === 0) return [];
  const perspectives = await db.select().from(memoryPerspectives).where(eq(memoryPerspectives.memoryId, memoryId));
  const privatePerspectiveIds = new Set(
    perspectives.filter((p) => p.visibility === 'PRIVATE' && p.userId !== userId).map((p) => p.id),
  );
  return added
    .filter((m) => !m.perspectiveId || !privatePerspectiveIds.has(m.perspectiveId) || m.addedByUserId === userId)
    .map(mapUserMedia);
}

export async function listMemoryMedia(userId: string, memoryId: string) {
  const memoryRows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  if (!(await canAccessMemory(userId, memoryRows[0]))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  const imported = await db.select().from(memoryMedia).where(eq(memoryMedia.memoryId, memoryId));
  const userAdded = await listVisibleUserAddedMedia(userId, memoryId);
  return {
    imported: imported.map((m) => ({
      id: m.id,
      url: m.chatMediaId ? `/api/media/chat/${m.chatMediaId}` : (m.url?.startsWith('/api/') ? m.url : `/api/media/chat/${m.chatMediaId}`),
      mimeType: m.mimeType,
      category: m.category,
      sizeBytes: m.sizeBytes,
      source: (m as { source?: string | null }).source || (m.chatMediaId ? 'IMPORTED' : 'USER_ADDED'),
      createdAt: m.createdAt,
    })),
    userAdded,
  };
}

export async function addUserMedia(userId: string, memoryId: string, file: {
  url: string;
  mimeType: string;
  category?: string | null;
  sizeBytes?: number | null;
  storageKey: string;
  perspectiveId?: string | null;
}) {
  const memoryRows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  const memory = memoryRows[0];
  if (!(await canAccessMemory(userId, memory))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  if (memory.relationshipId) {
    const { member, rel } = await assertCollectionAccess(userId, memory.relationshipId);
    if (!canUploadCollectionMedia(member.role, member.status, rel.settings?.allowMemberMediaUploads)) {
      throw new AppError(403, 'Media uploads are turned off for members of this collection', 'FORBIDDEN');
    }
  }

  return db.transaction(async (tx) => {
    const [row] = await tx.insert(userAddedMedia).values({
      memoryId,
      collectionId: memory.relationshipId,
      addedByUserId: userId,
      perspectiveId: file.perspectiveId || null,
      storageKey: file.storageKey,
      url: file.url,
      mimeType: file.mimeType,
      category: file.category || inferCategory(file.mimeType),
      sizeBytes: file.sizeBytes || null,
      source: 'USER_ADDED',
    }).returning();

    if (memory.relationshipId) {
      await tx.insert(activityEvents).values({
        collectionId: memory.relationshipId,
        actorUserId: userId,
        eventType: 'MEDIA_ADDED',
        entityType: 'MEMORY',
        entityId: memoryId,
        metadata: { count: 1, category: row.category },
      });
      const members = await tx.select().from(collectionMembers).where(
        and(eq(collectionMembers.collectionId, memory.relationshipId), eq(collectionMembers.status, 'ACTIVE')),
      );
      const others = await filterInAppRecipients(members.filter((m) => m.userId !== userId));
      if (others.length) {
        await tx.insert(notifications).values(others.map((m) => ({
          recipientUserId: m.userId,
          actorUserId: userId,
          type: 'MEDIA_ADDED',
          entityType: 'MEMORY',
          entityId: memoryId,
          collectionId: memory.relationshipId,
        })));
      }
    }
    return mapUserMedia(row);
  });
}

function inferCategory(mime: string) {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'file';
}

export async function listActivity(userId: string, collectionId: string) {
  await assertCollectionAccess(userId, collectionId);
  const events = await db.select().from(activityEvents)
    .where(eq(activityEvents.collectionId, collectionId))
    .orderBy(desc(activityEvents.createdAt))
    .limit(100);
  return hydrateActivity(events, userId);
}

export async function listNotifications(userId: string) {
  const rows = await db.select().from(notifications)
    .where(eq(notifications.recipientUserId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(100);
  const actorIds = Array.from(new Set(rows.map((r) => r.actorUserId).filter(Boolean))) as string[];
  const actors = actorIds.length ? await db.select().from(users).where(inArray(users.id, actorIds)) : [];
  const actorMap = new Map(actors.map((a) => [a.id, a]));
  const unreadCount = rows.filter((r) => !r.readAt).length;
  return {
    unreadCount,
    data: rows.map((n) => ({
      id: n.id,
      type: n.type,
      entityType: n.entityType,
      entityId: n.entityId,
      collectionId: n.collectionId,
      preview: n.preview,
      anchor: n.anchor,
      readAt: n.readAt,
      createdAt: n.createdAt,
      actor: n.actorUserId
        ? {
            userId: n.actorUserId,
            displayName: displayNameFor(actorMap.get(n.actorUserId) || {}, 'Someone'),
            avatarUrl: actorMap.get(n.actorUserId)?.avatarUrl || null,
          }
        : null,
    })),
  };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const rows = await db.select().from(notifications).where(
    and(eq(notifications.id, notificationId), eq(notifications.recipientUserId, userId)),
  ).limit(1);
  if (!rows.length) throw new AppError(404, 'Notification not found', 'NOT_FOUND');
  if (rows[0].readAt) return rows[0];
  const [updated] = await db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, notificationId)).returning();
  return updated;
}

export async function markAllNotificationsRead(userId: string) {
  await db.update(notifications).set({ readAt: new Date() }).where(
    and(eq(notifications.recipientUserId, userId), isNull(notifications.readAt)),
  );
  return { ok: true };
}

export async function getTimeline(userId: string, collectionId: string, filter: string) {
  const access = await assertCollectionAccess(userId, collectionId);
  const rel = access.rel;
  const items: Array<{
    id: string;
    type: 'MEMORY' | 'STORY' | 'DATE' | 'WRAPPED';
    title: string;
    date: Date;
    entityId: string;
    href: string;
  }> = [];

  const loadMemories = filter === 'All' || filter === 'Memories';
  const loadStories = filter === 'All' || filter === 'Stories';
  const loadWrapped = filter === 'All';

  const [memoryRows, storyRows, wrapRows] = await Promise.all([
    loadMemories
      ? db.select({ id: memories.id, title: memories.title, date: memories.date }).from(memories).where(eq(memories.relationshipId, collectionId))
      : Promise.resolve([]),
    loadStories
      ? db.select({ id: stories.id, title: stories.title, createdAt: stories.createdAt }).from(stories).where(eq(stories.relationshipId, collectionId))
      : Promise.resolve([]),
    loadWrapped
      ? db.select({ id: wrapped.id, title: wrapped.title, createdAt: wrapped.createdAt }).from(wrapped).where(eq(wrapped.relationshipId, collectionId))
      : Promise.resolve([]),
  ]);

  if (loadMemories) {
    for (const m of memoryRows) {
      items.push({
        id: `memory-${m.id}`,
        type: 'MEMORY',
        title: m.title,
        date: m.date,
        entityId: m.id,
        href: `/memories/${m.id}`,
      });
    }
  }
  if (loadStories) {
    for (const s of storyRows) {
      items.push({
        id: `story-${s.id}`,
        type: 'STORY',
        title: s.title,
        date: s.createdAt,
        entityId: s.id,
        href: `/collection/${collectionId}/story/${s.id}`,
      });
    }
  }
  if (filter === 'All' || filter === 'Important dates') {
    if (rel.anniversaryDate) {
      items.push({
        id: `date-anniversary`,
        type: 'DATE',
        title: 'Anniversary',
        date: rel.anniversaryDate,
        entityId: collectionId,
        href: `/collection/${collectionId}`,
      });
    }
    if (rel.createdAt) {
      items.push({
        id: `date-started`,
        type: 'DATE',
        title: 'Collection started',
        date: rel.createdAt,
        entityId: collectionId,
        href: `/collection/${collectionId}`,
      });
    }
  }
  if (loadWrapped) {
    for (const w of wrapRows) {
      items.push({
        id: `wrapped-${w.id}`,
        type: 'WRAPPED',
        title: w.title || 'Wrapped',
        date: w.createdAt,
        entityId: w.id,
        href: `/collection/${collectionId}/wrapped/${w.id}`,
      });
    }
  }

  items.sort((a, b) => b.date.getTime() - a.date.getTime());
  return items;
}

/** Collection-scoped On This Day after access has already been verified. */
export async function getOnThisDayForVerifiedCollection(collectionId: string, now = new Date()) {
  const sentFilter = calendarDayOr(chatMessages.sentAt, now);
  const dateFilter = calendarDayOr(memories.date, now);

  const [memoryRows, importRows] = await Promise.all([
    db.select().from(memories).where(and(eq(memories.relationshipId, collectionId), dateFilter, activeMemorySql)).orderBy(desc(memories.date)),
    db.select({ id: chatImports.id }).from(chatImports).where(eq(chatImports.relationshipId, collectionId)),
  ]);

  const importIds = importRows.map((r) => r.id);
  const messageStats = importIds.length
    ? await db
        .select({
          day: sql<Date>`DATE(${chatMessages.sentAt})`,
          messageCount: sql<number>`count(*)::int`,
          excerpt: sql<string | null>`MIN(${chatMessages.messageText}) FILTER (WHERE ${chatMessages.messageText} IS NOT NULL AND ${chatMessages.messageText} <> '')`,
        })
        .from(chatMessages)
        .where(and(inArray(chatMessages.importId, importIds), sentFilter))
        .groupBy(sql`DATE(${chatMessages.sentAt})`)
        .orderBy(sql`DATE(${chatMessages.sentAt}) DESC`)
        .limit(5)
    : [];

  const items = memoryRows.map((m) => ({
    type: 'MEMORY' as const,
    id: m.id,
    title: m.title,
    description: m.description,
    date: m.date,
    yearsAgo: yearsAgo(m.date, now),
    href: `/memories/${m.id}`,
  }));

  const days = messageStats.map((row) => ({
    type: 'MESSAGES' as const,
    date: row.day,
    yearsAgo: yearsAgo(row.day, now),
    messageCount: Number(row.messageCount || 0),
    excerpt: row.excerpt || null,
  }));

  return { memories: items, conversationDays: days, hasContent: items.length > 0 || days.length > 0 };
}

export async function getOnThisDay(userId: string, collectionId: string, now = new Date()) {
  await assertCollectionAccess(userId, collectionId);
  return getOnThisDayForVerifiedCollection(collectionId, now);
}

export async function listQuestions(userId: string, memoryId: string) {
  const memoryRows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  if (!(await canAccessMemory(userId, memoryRows[0]))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  let questions = await db.select().from(memoryQuestions).where(eq(memoryQuestions.memoryId, memoryId));
  if (questions.length === 0) {
    const prompts = reflectionPrompts(memoryRows[0].title);
    const inserted = await db.insert(memoryQuestions).values(
      prompts.map((prompt) => ({ memoryId, prompt })),
    ).returning();
    questions = inserted;
  }
  const qIds = questions.map((q) => q.id);
  const answers = qIds.length
    ? await db.select().from(memoryQuestionAnswers).where(inArray(memoryQuestionAnswers.questionId, qIds))
    : [];
  const answerUserIds = Array.from(new Set(answers.map((a) => a.userId)));
  const answerUsers = answerUserIds.length ? await db.select().from(users).where(inArray(users.id, answerUserIds)) : [];
  const userMap = new Map(answerUsers.map((u) => [u.id, u]));

  return questions.map((q) => {
    const qAnswers = answers.filter((a) => a.questionId === q.id).filter((a) => a.userId === userId || true);
    return {
      id: q.id,
      prompt: q.prompt,
      createdAt: q.createdAt,
      answers: qAnswers.map((a) => ({
        id: a.id,
        userId: a.userId,
        answer: a.answer,
        createdAt: a.createdAt,
        isYou: a.userId === userId,
        displayName: a.userId === userId ? 'You' : displayNameFor(userMap.get(a.userId) || {}, 'Member'),
      })),
    };
  });
}

export async function answerQuestion(userId: string, memoryId: string, questionId: string, answer: string) {
  const trimmed = (answer || '').trim();
  if (!trimmed) throw new AppError(400, 'Answer cannot be empty', 'VALIDATION_ERROR');
  const memoryRows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!memoryRows.length) throw new AppError(404, 'Memory not found', 'NOT_FOUND');
  const memory = memoryRows[0];
  if (!(await canAccessMemory(userId, memory))) {
    throw new AppError(403, 'You do not have access to this memory', 'FORBIDDEN');
  }
  const q = await db.select().from(memoryQuestions).where(
    and(eq(memoryQuestions.id, questionId), eq(memoryQuestions.memoryId, memoryId)),
  ).limit(1);
  if (!q.length) throw new AppError(404, 'Question not found', 'NOT_FOUND');

  const existing = await db.select().from(memoryQuestionAnswers).where(
    and(eq(memoryQuestionAnswers.questionId, questionId), eq(memoryQuestionAnswers.userId, userId)),
  ).limit(1);

  let row;
  if (existing.length) {
    row = (await db.update(memoryQuestionAnswers).set({ answer: trimmed }).where(eq(memoryQuestionAnswers.id, existing[0].id)).returning())[0];
  } else {
    row = (await db.insert(memoryQuestionAnswers).values({
      questionId,
      userId,
      answer: trimmed,
    }).returning())[0];
  }

  if (memory.relationshipId) {
    await emitCollaborationEvent({
      collectionId: memory.relationshipId,
      actorUserId: userId,
      eventType: 'QUESTION_ANSWERED',
      entityType: 'MEMORY',
      entityId: memoryId,
    });
  }
  return row;
}

export async function getPerspectivesForMemories(userId: string, memoryIds: string[]) {
  if (memoryIds.length === 0) return [];
  const rows = await db.select().from(memoryPerspectives).where(
    and(inArray(memoryPerspectives.memoryId, memoryIds), eq(memoryPerspectives.status, 'ACTIVE')),
  );
  const visible = filterPerspectivesForViewer(userId, rows);
  const userIds = Array.from(new Set(visible.map((p) => p.userId)));
  const userRows = userIds.length ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));
  return visible.map((p) => ({
    id: p.id,
    memoryId: p.memoryId,
    userId: p.userId,
    body: p.body,
    visibility: p.visibility,
    createdAt: p.createdAt,
    isYou: p.userId === userId,
    displayName: displayNameFor(userMap.get(p.userId) || {}, p.userId === userId ? 'You' : 'Member'),
  }));
}

export interface UpdateCollectionSettingsInput {
  title?: string;
  description?: string | null;
  anniversaryDate?: Date | string | null;
  coverImageUrl?: string | null;
  settings?: Partial<CollectionSettings>;
}

export async function getCollectionSettings(userId: string, collectionId: string) {
  const { rel, member, members } = await assertCollectionAccess(userId, collectionId);

  return {
    id: rel.id,
    title: collectionTitle(rel),
    description: rel.description || null,
    coverImageUrl: rel.coverImageUrl || null,
    anniversaryDate: rel.anniversaryDate ? rel.anniversaryDate.toISOString() : null,
    settings: (rel.settings as CollectionSettings) || defaultCollectionSettings,
    role: member.role,
    isOwner: member.role === 'OWNER',
    muteRoutine: member.muteRoutine === true,
    memberCount: members.length,
    createdAt: rel.createdAt.toISOString(),
    updatedAt: rel.updatedAt ? rel.updatedAt.toISOString() : rel.createdAt.toISOString(),
  };
}

export async function updateCollectionSettings(
  userId: string,
  collectionId: string,
  input: UpdateCollectionSettingsInput,
) {
  const { rel, member } = await assertCollectionAccess(userId, collectionId);
  if (member.role !== 'OWNER') {
    throw new AppError(403, 'Only collection owners can update collection settings', 'FORBIDDEN');
  }

  const updateData: Record<string, any> = {
    updatedAt: new Date(),
  };
  let privacyNotice: string | null = null;

  if (input.title !== undefined) {
    updateData.partnerName = input.title.trim();
  }
  if (input.description !== undefined) {
    updateData.description = input.description ? input.description.trim() : null;
  }
  if (input.coverImageUrl !== undefined) {
    updateData.coverImageUrl = input.coverImageUrl;
  }
  if (input.anniversaryDate !== undefined) {
    updateData.anniversaryDate = input.anniversaryDate ? new Date(input.anniversaryDate) : null;
  }
    if (input.settings !== undefined) {
    const currentSettings = (rel.settings as CollectionSettings) || defaultCollectionSettings;
    const nextSettings: CollectionSettings = {
      ...currentSettings,
      ...input.settings,
      aiDirectives: {
        ...(currentSettings.aiDirectives || {}),
        ...(input.settings.aiDirectives || {}),
      },
    };
    if (input.settings.category) {
      if (input.settings.category === 'custom') {
        const label = (input.settings.categoryLabel || '').trim();
        if (!label) {
          throw new AppError(400, 'Name your custom category', 'VALIDATION_ERROR');
        }
        nextSettings.category = 'custom';
        nextSettings.categoryLabel = label.slice(0, 24);
      } else {
        nextSettings.category = input.settings.category;
        nextSettings.categoryLabel = '';
      }
    }
    updateData.settings = nextSettings;
    if (input.settings.defaultVisibility && input.settings.defaultVisibility !== currentSettings.defaultVisibility) {
      privacyNotice = input.settings.defaultVisibility === 'PRIVATE'
        ? 'This collection is now private.'
        : 'This collection is now shared with members.';
    }
  }

  const [updatedRel] = await db
    .update(relationships)
    .set(updateData)
    .where(eq(relationships.id, collectionId))
    .returning();

  await emitCollaborationEvent({
    collectionId,
    actorUserId: userId,
    eventType: 'COLLECTION_UPDATED',
    entityType: 'COLLECTION',
    entityId: collectionId,
    metadata: { title: collectionTitle(updatedRel) },
    notify: !privacyNotice,
  });

  if (privacyNotice) {
    await emitCollaborationEvent({
      collectionId,
      actorUserId: userId,
      eventType: 'PRIVACY_CHANGED',
      entityType: 'COLLECTION',
      entityId: collectionId,
      preview: privacyNotice,
    });
  }

  return {
    id: updatedRel.id,
    title: collectionTitle(updatedRel),
    description: updatedRel.description || null,
    coverImageUrl: updatedRel.coverImageUrl || null,
    anniversaryDate: updatedRel.anniversaryDate ? updatedRel.anniversaryDate.toISOString() : null,
    settings: updatedRel.settings,
    role: member.role,
    isOwner: true,
    updatedAt: updatedRel.updatedAt.toISOString(),
  };
}

export async function updateCollectionCover(userId: string, collectionId: string, coverImageUrl: string) {
  const { rel, member } = await assertCollectionAccess(userId, collectionId);
  if (member.role !== 'OWNER') {
    throw new AppError(403, 'Only collection owners can update collection cover', 'FORBIDDEN');
  }

  const [updatedRel] = await db
    .update(relationships)
    .set({ coverImageUrl, updatedAt: new Date() })
    .where(eq(relationships.id, collectionId))
    .returning();

  return {
    id: updatedRel.id,
    coverImageUrl: updatedRel.coverImageUrl,
  };
}

