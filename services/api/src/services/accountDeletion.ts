import { and, eq, inArray, notInArray, or, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';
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
  users,
  wrapped,
  wrappedSlides,
} from '@memoryos/database/src/schema';
import { deleteClerkUserIdentity } from '../auth/clerk';
import { collectionTitle } from './collaborationRules';
import {
  createDeletionStorageProvider,
  deleteStorageObjects,
  deleteStudioOutputs,
  storageKeyFromPublicUrl,
  type StorageCleanupReport,
} from './deletionStorage';

/**
 * Global account deletion.
 *
 * The impact is derived from the REAL foreign-key graph — every count below is
 * a `count(*)` over rows that PostgreSQL will actually remove when the `users`
 * row is deleted (directly, or through the `relationships` cascade, since a
 * collection is deleted when either party's user row disappears).
 *
 * Nothing here is estimated, sampled or hard-coded.
 */

export interface DeletionImpactItem {
  key: string;
  label: string;
  count: number;
  description: string;
}

export interface AccountDeletionImpact {
  generatedAt: string;
  account: { id: string; email: string; name: string | null };
  /** Every collection that will be destroyed, with the caller's role in it. */
  collections: Array<{ id: string; title: string; role: 'OWNER' | 'PARTNER' }>;
  /** Only the items with count > 0 are rendered; zero-count rows are still returned for transparency. */
  items: DeletionImpactItem[];
  totals: {
    collections: number;
    memories: number;
    stories: number;
    wrapped: number;
    uploads: number;
    mediaFiles: number;
    studioCreations: number;
  };
  storageObjects: number;
}

export interface DeleteAccountDeps {
  /** Overridable so tests never touch the real identity provider. */
  deleteIdentity?: (clerkUserId: string) => Promise<void>;
  storage?: StorageProvider;
}

export interface AccountDeletionResult {
  deleted: true;
  deletedAt: string;
  account: { id: string; clerkUserId: string; email: string };
  deletedCounts: AccountDeletionImpact['totals'] & { membershipsRemoved: number };
  storageCleanup: StorageCleanupReport;
  studioCleanup: StorageCleanupReport;
  identityDeletion: 'deleted' | 'failed';
  warnings: string[];
}

interface AccountDeletionPlan {
  user: typeof users.$inferSelect;
  collections: Array<{ id: string; title: string; role: 'OWNER' | 'PARTNER' }>;
  collectionIds: string[];
  items: DeletionImpactItem[];
  storageKeys: string[];
  studioOutputUrls: string[];
  totals: AccountDeletionImpact['totals'];
  membershipsRemoved: number;
}

export function assertDeleteConfirmation(confirmation: unknown): void {
  if (confirmation !== 'DELETE') {
    throw new AppError(400, 'Type DELETE to confirm this action', 'CONFIRMATION_REQUIRED');
  }
}

async function countRows(table: PgTable, condition: SQL | undefined): Promise<number> {
  const rows = await db.select({ count: sql<number>`count(*)::int` }).from(table).where(condition);
  return Number(rows[0]?.count || 0);
}

async function loadAccountDeletionPlan(userId: string): Promise<AccountDeletionPlan> {
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (userRows.length === 0) {
    throw new AppError(404, 'Account not found', 'NOT_FOUND');
  }
  const user = userRows[0];

  // A user row deletion cascades to every relationship they belong to as
  // user1_id OR user2_id, so both sides are genuinely destroyed.
  const relRows = await db
    .select()
    .from(relationships)
    .where(or(eq(relationships.user1Id, userId), eq(relationships.user2Id, userId)));
  const collectionIds = relRows.map((r) => r.id);
  const collections: AccountDeletionPlan['collections'] = relRows.map((r) => ({
    id: r.id,
    title: collectionTitle(r),
    role: r.user1Id === userId ? 'OWNER' : 'PARTNER',
  }));

  // Sub-selects mirror the FK graph so we never materialise huge id lists.
  const relSub = sql`(select id from relationships where user1_id = ${userId} or user2_id = ${userId})`;
  const memSub = sql`(select id from memories where owner_id = ${userId} or relationship_id in (select id from relationships where user1_id = ${userId} or user2_id = ${userId}))`;
  const storySub = sql`(select id from stories where user_id = ${userId} or relationship_id in (select id from relationships where user1_id = ${userId} or user2_id = ${userId}))`;
  const importSub = sql`(select id from chat_imports where user_id = ${userId} or relationship_id in (select id from relationships where user1_id = ${userId} or user2_id = ${userId}))`;
  const wrappedSub = sql`(select id from wrapped where user_id = ${userId} or relationship_id in (select id from relationships where user1_id = ${userId} or user2_id = ${userId}))`;

  const byCollection = (relationshipColumn: AnyPgColumn) =>
    collectionIds.length ? inArray(relationshipColumn, collectionIds) : undefined;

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
    membershipRemovedCount,
    wrappedSlideRows,
  ] = await Promise.all([
    countRows(memories, or(eq(memories.ownerId, userId), byCollection(memories.relationshipId))),
    countRows(stories, or(eq(stories.userId, userId), byCollection(stories.relationshipId))),
    countRows(chapters, sql`${chapters.storyId} in ${storySub}`),
    countRows(wrapped, or(eq(wrapped.userId, userId), byCollection(wrapped.relationshipId))),
    countRows(wrappedSlides, sql`${wrappedSlides.wrappedId} in ${wrappedSub}`),
    db
      .select({ id: chatImports.id, storageKey: chatImports.storageKey })
      .from(chatImports)
      .where(or(eq(chatImports.userId, userId), byCollection(chatImports.relationshipId))),
    db.select({ storageReference: chatMedia.storageReference }).from(chatMedia).where(sql`${chatMedia.importId} in ${importSub}`),
    db
      .select({ storageKey: userAddedMedia.storageKey })
      .from(userAddedMedia)
      .where(sql`(${userAddedMedia.addedByUserId} = ${userId} or ${userAddedMedia.memoryId} in ${memSub})`),
    db
      .select({ mediaStorageKey: storyContributions.mediaStorageKey })
      .from(storyContributions)
      .where(
        sql`(${storyContributions.userId} = ${userId} or ${storyContributions.storyId} in ${storySub} or ${storyContributions.collectionId} in ${relSub})`,
      ),
    db
      .select({ outputUrl: studioCreations.outputUrl, thumbnailUrl: studioCreations.thumbnailUrl })
      .from(studioCreations)
      .where(or(eq(studioCreations.userId, userId), byCollection(studioCreations.relationshipId))),
    countRows(chatMessages, sql`${chatMessages.importId} in ${importSub}`),
    countRows(
      memoryCandidates,
      sql`(${memoryCandidates.importId} in ${importSub} or ${memoryCandidates.relationshipId} in ${relSub})`,
    ),
    countRows(candidateChunkCache, sql`${candidateChunkCache.importId} in ${importSub}`),
    countRows(
      memoryPerspectives,
      sql`(${memoryPerspectives.userId} = ${userId} or ${memoryPerspectives.memoryId} in ${memSub})`,
    ),
    countRows(
      storyContributions,
      sql`(${storyContributions.userId} = ${userId} or ${storyContributions.storyId} in ${storySub} or ${storyContributions.collectionId} in ${relSub})`,
    ),
    countRows(subscriptions, or(eq(subscriptions.userId, userId), byCollection(subscriptions.relationshipId))),
    countRows(activityEvents, sql`(${activityEvents.actorUserId} = ${userId} or ${activityEvents.collectionId} in ${relSub})`),
    countRows(
      notifications,
      or(eq(notifications.recipientUserId, userId), sql`${notifications.collectionId} in ${relSub}`),
    ),
    countRows(
      processingJobs,
      or(eq(processingJobs.userId, userId), byCollection(processingJobs.relationshipId)),
    ),
    countRows(
      collectionMembers,
      and(
        eq(collectionMembers.userId, userId),
        collectionIds.length ? notInArray(collectionMembers.collectionId, collectionIds) : undefined,
      ),
    ),
    db.select({ imageUrl: wrappedSlides.imageUrl }).from(wrappedSlides).where(sql`${wrappedSlides.wrappedId} in ${wrappedSub}`),
  ]);

  // Storage keys must be collected BEFORE the rows disappear.
  const storageKeys: string[] = [];
  for (const rel of relRows) {
    const key = storageKeyFromPublicUrl(rel.coverImageUrl);
    if (key) storageKeys.push(key);
  }
  const avatarKey = storageKeyFromPublicUrl(user.avatarUrl);
  if (avatarKey) storageKeys.push(avatarKey);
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
  const totals: AccountDeletionImpact['totals'] = {
    collections: collections.length,
    memories: memoryCount,
    stories: storyCount,
    wrapped: wrappedCount,
    uploads: importRows.length,
    mediaFiles: mediaFileCount,
    studioCreations: studioRows.length,
  };

  // Only items that genuinely get deleted are listed by the UI (count > 0).
  const items: DeletionImpactItem[] = [
    {
      key: 'profile',
      label: 'Your profile',
      count: 1,
      description: 'Name, bio, avatar and saved preferences.',
    },
    {
      key: 'collectionsOwned',
      label: 'Collections you own',
      count: collections.filter((c) => c.role === 'OWNER').length,
      description: 'Each one is deleted together with everything stored inside it.',
    },
    {
      key: 'collectionsShared',
      label: 'Collections where you are the partner',
      count: collections.filter((c) => c.role === 'PARTNER').length,
      description: 'Shared collections — these are deleted for every member.',
    },
    {
      key: 'memories',
      label: 'Memories',
      count: memoryCount,
      description: 'Memories you own plus every memory inside the deleted collections.',
    },
    {
      key: 'stories',
      label: 'Stories',
      count: storyCount,
      description: `Stories you generated plus every story in the deleted collections. Includes ${chapterCount} chapter(s).`,
    },
    {
      key: 'wrapped',
      label: 'Wrapped retrospectives',
      count: wrappedCount,
      description: `Recaps you generated plus those in the deleted collections. Includes ${wrappedSlideCount} slide(s).`,
    },
    {
      key: 'uploads',
      label: 'Chat imports',
      count: importRows.length,
      description: 'Uploaded chat exports along with their parsed data and analysis.',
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
      description: 'Imported chat media and media you added. Files are removed from storage too.',
    },
    {
      key: 'studio',
      label: 'Studio creations',
      count: studioRows.length,
      description: 'Generated Studio creations and their render files.',
    },
    {
      key: 'perspectives',
      label: 'Perspectives you wrote',
      count: perspectiveCount,
      description: 'Your point of view added to memories, including memories owned by others.',
    },
    {
      key: 'storyContributions',
      label: 'Story contributions',
      count: storyContributionCount,
      description: 'Text and media contributions you added to stories.',
    },
    {
      key: 'memberships',
      label: 'Memberships in other collections',
      count: membershipRemovedCount,
      description: 'Collections owned by someone else stay, but you are removed from them.',
    },
    {
      key: 'related',
      label: 'Related activity',
      count: activityCount + notificationCount + subscriptionCount + processingJobCount,
      description: `Activity events (${activityCount}), notifications (${notificationCount}), processing jobs (${processingJobCount}) and subscription records (${subscriptionCount}).`,
    },
  ];

  return {
    user,
    collections,
    collectionIds,
    items,
    storageKeys,
    studioOutputUrls,
    membershipsRemoved: membershipRemovedCount,
    totals,
  };
}

/** Read-only preview of everything a real account deletion would remove. */
export async function getAccountDeletionImpact(userId: string): Promise<AccountDeletionImpact> {
  const plan = await loadAccountDeletionPlan(userId);
  return {
    generatedAt: new Date().toISOString(),
    account: { id: plan.user.id, email: plan.user.email, name: plan.user.name },
    collections: plan.collections,
    items: plan.items,
    totals: plan.totals,
    storageObjects: plan.storageKeys.length + plan.studioOutputUrls.length,
  };
}

/**
 * Permanently deletes an account and everything that genuinely depends on it.
 *
 * Order matters:
 *   plan (real counts + storage keys) -> transactional DB delete -> verify ->
 *   storage cleanup -> identity deletion.
 * DB first means a storage/identity problem can never destroy files while the
 * account survives, and every partial outcome is reported back.
 */
export async function deleteAccount(
  userId: string,
  confirmation: unknown,
  deps: DeleteAccountDeps = {},
): Promise<AccountDeletionResult> {
  assertDeleteConfirmation(confirmation);

  const plan = await loadAccountDeletionPlan(userId);
  const storage = deps.storage ?? createDeletionStorageProvider();

  // Authoritative removal in a single transaction. All dependent rows disappear
  // through the real FK cascades, or the whole statement rolls back.
  await db.transaction(async (tx) => {
    await tx.delete(users).where(eq(users.id, userId));
  });

  const warnings: string[] = [];

  // Verify instead of assuming: a partial failure must never look like success.
  const remainingUser = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  if (remainingUser.length > 0) {
    throw new AppError(
      500,
      'Account deletion did not complete, so it was not confirmed. Please retry or contact support.',
      'ACCOUNT_DELETE_INCOMPLETE',
    );
  }

  if (plan.collectionIds.length) {
    const leftoverCollections = await db
      .select({ id: relationships.id })
      .from(relationships)
      .where(inArray(relationships.id, plan.collectionIds));
    if (leftoverCollections.length > 0) {
      warnings.push(`${leftoverCollections.length} collection(s) still exist after deletion and need manual cleanup.`);
      console.error(
        `[accountDeletion] leftover collections after deleting user ${userId}: ${leftoverCollections.map((c) => c.id).join(', ')}`,
      );
    }
  }

  // Storage cleanup is best effort, but never silent.
  const storageCleanup = await deleteStorageObjects(plan.storageKeys, storage);
  const studioCleanup = await deleteStudioOutputs(plan.studioOutputUrls);
  if (storageCleanup.failed.length > 0) {
    warnings.push(`${storageCleanup.failed.length} media file(s) could not be removed from storage.`);
  }
  if (studioCleanup.failed.length > 0) {
    warnings.push(`${studioCleanup.failed.length} Studio file(s) could not be removed from storage.`);
  }

  // Session/identity termination. The MemoryOS data is already gone, so a
  // failure here is reported to the caller rather than swallowed.
  let identityDeletion: 'deleted' | 'failed' = 'deleted';
  const deleteIdentity = deps.deleteIdentity ?? deleteClerkUserIdentity;
  try {
    await deleteIdentity(plan.user.clerkUserId);
  } catch (err) {
    identityDeletion = 'failed';
    warnings.push(
      'Your MemoryOS data was deleted, but the sign-in identity could not be removed automatically. Please contact support.',
    );
    console.error(
      `[accountDeletion] identity deletion failed for ${plan.user.clerkUserId.substring(0, 8)}...:`,
      (err as Error).message,
    );
  }

  return {
    deleted: true,
    deletedAt: new Date().toISOString(),
    account: {
      id: plan.user.id,
      clerkUserId: plan.user.clerkUserId,
      email: plan.user.email,
    },
    deletedCounts: { ...plan.totals, membershipsRemoved: plan.membershipsRemoved },
    storageCleanup,
    studioCleanup,
    identityDeletion,
    warnings,
  };
}
