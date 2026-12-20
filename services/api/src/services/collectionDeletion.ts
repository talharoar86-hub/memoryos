import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import type { StorageProvider } from '@memoryos/storage';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import {
  activityEvents,
  candidateChunkCache,
  chapters,
  chatImports,
  chatMedia,
  chatMessages,
  collectionInvites,
  collectionMembers,
  memories,
  memoryCandidates,
  memoryPerspectives,
  notifications,
  processingJobs,
  relationships,
  stories,
  storyContributions,
  studioCreations,
  subscriptions,
  userAddedMedia,
  wrapped,
  wrappedSlides,
} from '@memoryos/database/src/schema';
import { assertCollectionAccess } from './collaboration';
import { collectionTitle, normalizeRole } from './collaborationRules';
import { assertDeleteConfirmation, type DeletionImpactItem } from './accountDeletion';
import {
  createDeletionStorageProvider,
  deleteStorageObjects,
  deleteStudioOutputs,
  storageKeyFromPublicUrl,
  type StorageCleanupReport,
} from './deletionStorage';

/**
 * Collection deletion (Danger Zone).
 *
 * Like account deletion, the impact is read from the real FK graph: deleting the
 * `relationships` row cascades to memories, stories/chapters, Wrapped/slides,
 * chat imports (messages, media, candidates, cache, jobs), perspectives,
 * contributions, activity, notifications, members, invites, Studio creations and
 * subscription records.
 *
 * Ownership is enforced against `relationships.user1_id` (the real owner) AND
 * the caller's ACTIVE `OWNER` membership — a plain member can never delete.
 */

export interface CollectionDeletionImpact {
  generatedAt: string;
  collection: {
    id: string;
    title: string;
    createdAt: string;
    memberCount: number;
    activeMemberCount: number;
    pendingInviteCount: number;
  };
  viewer: { role: string; canDelete: boolean; reason: string | null };
  items: DeletionImpactItem[];
  totals: {
    memories: number;
    stories: number;
    wrapped: number;
    uploads: number;
    mediaFiles: number;
    studioCreations: number;
    membersAffected: number;
  };
  storageObjects: number;
}

export interface CollectionDeletionDeps {
  storage?: StorageProvider;
}

export interface CollectionDeletionResult {
  deleted: true;
  deletedAt: string;
  collection: { id: string; title: string };
  deletedCounts: CollectionDeletionImpact['totals'];
  storageCleanup: StorageCleanupReport;
  studioCleanup: StorageCleanupReport;
  warnings: string[];
}

interface CollectionDeletionPlan {
  collectionId: string;
  title: string;
  createdAt: Date;
  isOwner: boolean;
  role: string;
  memberCount: number;
  activeMemberCount: number;
  pendingInviteCount: number;
  items: DeletionImpactItem[];
  storageKeys: string[];
  studioOutputUrls: string[];
  totals: CollectionDeletionImpact['totals'];
}

async function countRows(table: PgTable, condition: SQL | undefined): Promise<number> {
  const rows = await db.select({ count: sql<number>`count(*)::int` }).from(table).where(condition);
  return Number(rows[0]?.count || 0);
}

async function loadCollectionDeletionPlan(
  userId: string,
  collectionId: string,
  requireOwnership: boolean,
): Promise<CollectionDeletionPlan> {
  const access = await assertCollectionAccess(userId, collectionId);
  const { rel, member } = access;

  // Deletion follows the active OWNER membership. user1_id is updated on
  // transfer, but a stale user1_id must not keep a former owner able to delete
  // or block the member who accepted ownership.
  const isOwner = normalizeRole(member.role) === 'OWNER' && member.status === 'ACTIVE';
  if (requireOwnership && !isOwner) {
    throw new AppError(403, 'Only the collection owner can delete this collection', 'FORBIDDEN');
  }

  const memSub = sql`(select id from memories where relationship_id = ${collectionId})`;
  const storySub = sql`(select id from stories where relationship_id = ${collectionId})`;
  const importSub = sql`(select id from chat_imports where relationship_id = ${collectionId})`;
  const wrappedSub = sql`(select id from wrapped where relationship_id = ${collectionId})`;

  const [
    memoryCount,
    storyCount,
    chapterCount,
    wrappedCount,
    wrappedSlideCount,
    importRows,
    chatMediaRows,
    userMediaRows,
    contributionRows,
    studioRows,
    messageCount,
    candidateCount,
    chunkCacheCount,
    perspectiveCount,
    storyContributionCount,
    subscriptionCount,
    activityCount,
    notificationCount,
    processingJobCount,
    memberRows,
    pendingInviteCount,
    wrappedSlideRows,
  ] = await Promise.all([
    countRows(memories, eq(memories.relationshipId, collectionId)),
    countRows(stories, eq(stories.relationshipId, collectionId)),
    countRows(chapters, sql`${chapters.storyId} in ${storySub}`),
    countRows(wrapped, eq(wrapped.relationshipId, collectionId)),
    countRows(wrappedSlides, sql`${wrappedSlides.wrappedId} in ${wrappedSub}`),
    db
      .select({ id: chatImports.id, storageKey: chatImports.storageKey })
      .from(chatImports)
      .where(eq(chatImports.relationshipId, collectionId)),
    db
      .select({ storageReference: chatMedia.storageReference })
      .from(chatMedia)
      .where(sql`${chatMedia.importId} in ${importSub}`),
    db
      .select({ storageKey: userAddedMedia.storageKey })
      .from(userAddedMedia)
      .where(sql`(${userAddedMedia.collectionId} = ${collectionId} or ${userAddedMedia.memoryId} in ${memSub})`),
    db
      .select({ mediaStorageKey: storyContributions.mediaStorageKey })
      .from(storyContributions)
      .where(sql`(${storyContributions.collectionId} = ${collectionId} or ${storyContributions.storyId} in ${storySub})`),
    db
      .select({ outputUrl: studioCreations.outputUrl, thumbnailUrl: studioCreations.thumbnailUrl })
      .from(studioCreations)
      .where(eq(studioCreations.relationshipId, collectionId)),
    countRows(chatMessages, sql`${chatMessages.importId} in ${importSub}`),
    countRows(memoryCandidates, eq(memoryCandidates.relationshipId, collectionId)),
    countRows(candidateChunkCache, sql`${candidateChunkCache.importId} in ${importSub}`),
    countRows(memoryPerspectives, sql`${memoryPerspectives.memoryId} in ${memSub}`),
    countRows(
      storyContributions,
      sql`(${storyContributions.collectionId} = ${collectionId} or ${storyContributions.storyId} in ${storySub})`,
    ),
    countRows(subscriptions, eq(subscriptions.relationshipId, collectionId)),
    countRows(activityEvents, eq(activityEvents.collectionId, collectionId)),
    countRows(notifications, eq(notifications.collectionId, collectionId)),
    countRows(processingJobs, eq(processingJobs.relationshipId, collectionId)),
    db.select().from(collectionMembers).where(eq(collectionMembers.collectionId, collectionId)),
    countRows(
      collectionInvites,
      and(eq(collectionInvites.collectionId, collectionId), eq(collectionInvites.status, 'PENDING')),
    ),
    db
      .select({ imageUrl: wrappedSlides.imageUrl })
      .from(wrappedSlides)
      .where(sql`${wrappedSlides.wrappedId} in ${wrappedSub}`),
  ]);

  const activeMemberCount = memberRows.filter((m) => m.status === 'ACTIVE').length;

  // Storage keys are collected before the rows are removed.
  const storageKeys: string[] = [];
  const coverKey = storageKeyFromPublicUrl(rel.coverImageUrl);
  if (coverKey) storageKeys.push(coverKey);
  for (const imp of importRows) {
    if (imp.storageKey) storageKeys.push(imp.storageKey);
  }
  for (const media of chatMediaRows) {
    if (media.storageReference) storageKeys.push(media.storageReference);
  }
  for (const media of userMediaRows) {
    if (media.storageKey) storageKeys.push(media.storageKey);
  }
  for (const contribution of contributionRows) {
    if (contribution.mediaStorageKey) storageKeys.push(contribution.mediaStorageKey);
  }
  for (const slide of wrappedSlideRows) {
    const key = storageKeyFromPublicUrl(slide.imageUrl);
    if (key) storageKeys.push(key);
  }

  const studioOutputUrls: string[] = [];
  for (const creation of studioRows) {
    if (creation.outputUrl) studioOutputUrls.push(creation.outputUrl);
    if (creation.thumbnailUrl) studioOutputUrls.push(creation.thumbnailUrl);
  }

  const mediaFileCount = chatMediaRows.length + userMediaRows.length;
  const totals: CollectionDeletionImpact['totals'] = {
    memories: memoryCount,
    stories: storyCount,
    wrapped: wrappedCount,
    uploads: importRows.length,
    mediaFiles: mediaFileCount,
    studioCreations: studioRows.length,
    membersAffected: activeMemberCount,
  };

  const items: DeletionImpactItem[] = [
    {
      key: 'memories',
      label: 'Memories',
      count: memoryCount,
      description: 'Every memory in this collection, including ones added by other members.',
    },
    {
      key: 'stories',
      label: 'Stories',
      count: storyCount,
      description: `Every generated story and its chapters (${chapterCount} chapter(s) in total).`,
    },
    {
      key: 'wrapped',
      label: 'Wrapped retrospectives',
      count: wrappedCount,
      description: `Every recap generated from this collection. Includes ${wrappedSlideCount} slide(s).`,
    },
    {
      key: 'uploads',
      label: 'Chat imports',
      count: importRows.length,
      description: 'Uploaded chat exports with their parsed data and analysis.',
    },
    {
      key: 'messages',
      label: 'Imported messages',
      count: messageCount,
      description: `Plus ${candidateCount} memory candidate(s) and ${chunkCacheCount} analysis cache entry(ies).`,
    },
    {
      key: 'media',
      label: 'Media files',
      count: mediaFileCount,
      description: 'Imported chat media and member-added media. Files are removed from storage too.',
    },
    {
      key: 'perspectives',
      label: 'Perspectives',
      count: perspectiveCount,
      description: 'Member perspectives attached to this collection’s memories.',
    },
    {
      key: 'storyContributions',
      label: 'Story contributions',
      count: storyContributionCount,
      description: 'Text and media contributions members added to these stories.',
    },
    {
      key: 'studio',
      label: 'Studio creations',
      count: studioRows.length,
      description: 'Studio creations generated from this collection, including their render files.',
    },
    {
      key: 'members',
      label: 'Members lose access',
      count: activeMemberCount,
      description: `Active members who will be removed, plus ${pendingInviteCount} pending invite(s) that stop working.`,
    },
    {
      key: 'related',
      label: 'Related activity',
      count: activityCount + notificationCount + subscriptionCount + processingJobCount,
      description: `Activity events (${activityCount}), notifications (${notificationCount}), processing jobs (${processingJobCount}) and subscription records (${subscriptionCount}).`,
    },
  ];

  return {
    collectionId,
    title: collectionTitle(rel),
    createdAt: rel.createdAt,
    isOwner,
    role: member.role,
    memberCount: memberRows.length,
    activeMemberCount,
    pendingInviteCount,
    items,
    storageKeys,
    studioOutputUrls,
    totals,
  };
}

/**
 * Read-only preview of what deleting this collection would destroy.
 * Any ACTIVE member may read it (they can already see these numbers), but
 * `viewer.canDelete` is only true for the real owner — the UI uses that to
 * decide between "Delete Collection" and "Leave Collection".
 */
export async function getCollectionDeletionImpact(
  userId: string,
  collectionId: string,
): Promise<CollectionDeletionImpact> {
  const plan = await loadCollectionDeletionPlan(userId, collectionId, false);
  return {
    generatedAt: new Date().toISOString(),
    collection: {
      id: plan.collectionId,
      title: plan.title,
      createdAt: plan.createdAt.toISOString(),
      memberCount: plan.memberCount,
      activeMemberCount: plan.activeMemberCount,
      pendingInviteCount: plan.pendingInviteCount,
    },
    viewer: {
      role: plan.role,
      canDelete: plan.isOwner,
      reason: plan.isOwner ? null : 'Only the collection owner can delete this collection.',
    },
    items: plan.items,
    totals: plan.totals,
    storageObjects: plan.storageKeys.length + plan.studioOutputUrls.length,
  };
}

/**
 * Permanently deletes a collection and its dependents.
 *
 * Requires the literal DELETE confirmation, an ACTIVE membership and real
 * ownership (`relationships.user1_id`). Runs in one transaction, verifies the
 * removal, then cleans owned storage with a reported outcome.
 */
export async function deleteCollection(
  userId: string,
  collectionId: string,
  confirmation: unknown,
  deps: CollectionDeletionDeps = {},
): Promise<CollectionDeletionResult> {
  assertDeleteConfirmation(confirmation);

  const plan = await loadCollectionDeletionPlan(userId, collectionId, true);
  const storage = deps.storage ?? createDeletionStorageProvider();

  await db.transaction(async (tx) => {
    await tx.delete(relationships).where(eq(relationships.id, collectionId));
  });

  const warnings: string[] = [];

  // Verify rather than assume — a partial failure must not be reported as success.
  const remaining = await db
    .select({ id: relationships.id })
    .from(relationships)
    .where(eq(relationships.id, collectionId))
    .limit(1);
  if (remaining.length > 0) {
    throw new AppError(
      500,
      'Collection deletion did not complete, so it was not confirmed. Please retry or contact support.',
      'COLLECTION_DELETE_INCOMPLETE',
    );
  }

  const storageCleanup = await deleteStorageObjects(plan.storageKeys, storage);
  const studioCleanup = await deleteStudioOutputs(plan.studioOutputUrls);
  if (storageCleanup.failed.length > 0) {
    warnings.push(`${storageCleanup.failed.length} media file(s) could not be removed from storage.`);
  }
  if (studioCleanup.failed.length > 0) {
    warnings.push(`${studioCleanup.failed.length} Studio file(s) could not be removed from storage.`);
  }

  return {
    deleted: true,
    deletedAt: new Date().toISOString(),
    collection: { id: plan.collectionId, title: plan.title },
    deletedCounts: plan.totals,
    storageCleanup,
    studioCleanup,
    warnings,
  };
}