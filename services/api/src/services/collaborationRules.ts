export type MemberRole = 'OWNER' | 'EDITOR' | 'CONTRIBUTOR' | 'VIEWER';
export type MemberStatus = 'INVITED' | 'ACTIVE' | 'LEFT' | 'REMOVED';
export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'REVOKED';
export type PerspectiveVisibility = 'SHARED' | 'PRIVATE';

export interface CollectionPolicy {
  editorCanInvite: boolean;
  contributorCanRequest: boolean;
  contributorCanCreatePolls: boolean;
  viewerCanComment: boolean;
  viewerCanVote: boolean;
  allowMemberMediaUploads: boolean;
}

export function normalizeRole(role: string): MemberRole {
  switch (role) {
    case 'OWNER':
      return 'OWNER';
    case 'EDITOR':
    case 'ADMIN':
      return 'EDITOR';
    case 'VIEWER':
      return 'VIEWER';
    case 'MEMBER':
    case 'CONTRIBUTOR':
      return 'CONTRIBUTOR';
    default:
      return 'VIEWER';
  }
}

export function readPolicy(settings: {
  editorCanInvite?: boolean;
  contributorCanRequest?: boolean;
  contributorCanCreatePolls?: boolean;
  viewerCanComment?: boolean;
  viewerCanVote?: boolean;
  allowMemberMediaUploads?: boolean;
} | null | undefined): CollectionPolicy {
  return {
    editorCanInvite: settings?.editorCanInvite !== false,
    contributorCanRequest: settings?.contributorCanRequest === true,
    contributorCanCreatePolls: settings?.contributorCanCreatePolls === true,
    viewerCanComment: settings?.viewerCanComment === true,
    viewerCanVote: settings?.viewerCanVote === true,
    allowMemberMediaUploads: settings?.allowMemberMediaUploads !== false,
  };
}

export function permissionSummary(role: string, policy: CollectionPolicy): string[] {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case 'OWNER':
      return ['Full control, including privacy, roles, and deletion'];
    case 'EDITOR':
      return [
        'Add their own side and publish the story',
        policy.editorCanInvite ? 'Can invite members' : 'Cannot invite members',
        'Can review suggestions and close polls',
      ];
    case 'CONTRIBUTOR':
      return [
        'Add their own side and suggest story changes',
        policy.contributorCanRequest ? 'Can request contributions' : 'Cannot request contributions',
        policy.contributorCanCreatePolls ? 'Can create polls' : 'Cannot create polls',
      ];
    case 'VIEWER':
      return [
        'Can view this collection',
        policy.viewerCanComment ? 'Can comment' : 'Cannot comment',
        policy.viewerCanVote ? 'Can vote on polls' : 'Cannot vote',
      ];
    default: {
      const unreachable: never = normalized;
      return unreachable;
    }
  }
}

function active(status: string): boolean {
  return status === 'ACTIVE';
}

export function generateInviteToken(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nodeCrypto = require('crypto') as typeof import('crypto');
    return nodeCrypto.randomBytes(32).toString('hex');
  }
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function inviteExpiresAt(from = new Date(), days = 14): Date {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export function resolveInviteStatus(invite: {
  status: string;
  expiresAt: Date | string;
}): InviteStatus {
  if (invite.status === 'REVOKED') return 'REVOKED';
  if (invite.status === 'DECLINED') return 'DECLINED';
  if (invite.status === 'ACCEPTED') return 'ACCEPTED';
  const expires = invite.expiresAt instanceof Date ? invite.expiresAt : new Date(invite.expiresAt);
  if (invite.status === 'PENDING' && expires.getTime() < Date.now()) return 'EXPIRED';
  if (invite.status === 'EXPIRED') return 'EXPIRED';
  return 'PENDING';
}

export function canInvite(role: string, status: string, editorCanInvite = true): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  if (normalized === 'OWNER') return true;
  if (normalized === 'EDITOR') return editorCanInvite !== false;
  return false;
}

/**
 * Effective media rule: the owner can always upload. Editors and contributors
 * can upload while allowMemberMediaUploads is on (default on). Viewers cannot,
 * and that setting does not grant them an upload. Removed and left members cannot.
 */
import {
  eligibleMentionIds,
  mentionDedupeKey,
  mentionQueryAtCursor,
  retainedMentionIds,
} from '../../../../packages/api-client/src/mentions';

export {
  eligibleMentionIds,
  mentionDedupeKey,
  mentionQueryAtCursor,
  retainedMentionIds,
};

export function canUploadCollectionMedia(role: string, status: string, allowMemberMediaUploads: boolean | undefined): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  if (normalized === 'OWNER') return true;
  if (normalized === 'EDITOR' || normalized === 'CONTRIBUTOR') return allowMemberMediaUploads !== false;
  return false;
}

export function canManageMembers(role: string, status: string): boolean {
  return normalizeRole(role) === 'OWNER' && active(status);
}

export function canRemoveMember(actorRole: string, targetRole: string, targetUserId: string, actorUserId: string): boolean {
  if (normalizeRole(actorRole) !== 'OWNER') return false;
  if (normalizeRole(targetRole) === 'OWNER') return false;
  if (targetUserId === actorUserId) return false;
  return true;
}

export function canLeaveCollection(role: string): boolean {
  return normalizeRole(role) !== 'OWNER';
}

export function canAddPerspective(role: string, status: string): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  return normalized === 'OWNER' || normalized === 'EDITOR' || normalized === 'CONTRIBUTOR';
}

export function canPublishStory(role: string, status: string): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  return normalized === 'OWNER' || normalized === 'EDITOR';
}

export function canSuggestStory(role: string, status: string): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  return normalized === 'OWNER' || normalized === 'EDITOR' || normalized === 'CONTRIBUTOR';
}

export function canComment(role: string, status: string, viewerCanComment: boolean): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  if (normalized === 'VIEWER') return viewerCanComment === true;
  return normalized === 'OWNER' || normalized === 'EDITOR' || normalized === 'CONTRIBUTOR';
}

export function canCreateRequest(role: string, status: string, contributorCanRequest: boolean): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  if (normalized === 'OWNER' || normalized === 'EDITOR') return true;
  if (normalized === 'CONTRIBUTOR') return contributorCanRequest === true;
  return false;
}

export function canCreatePoll(role: string, status: string, contributorCanCreatePolls: boolean): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  if (normalized === 'OWNER' || normalized === 'EDITOR') return true;
  if (normalized === 'CONTRIBUTOR') return contributorCanCreatePolls === true;
  return false;
}

export function canVote(role: string, status: string, viewerCanVote: boolean): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  if (normalized === 'VIEWER') return viewerCanVote === true;
  return normalized === 'OWNER' || normalized === 'EDITOR' || normalized === 'CONTRIBUTOR';
}

export function canReviewSuggestions(role: string, status: string): boolean {
  if (!active(status)) return false;
  const normalized = normalizeRole(role);
  return normalized === 'OWNER' || normalized === 'EDITOR';
}

export function canAssignRole(actorRole: string, nextRole: string): boolean {
  if (normalizeRole(actorRole) !== 'OWNER') return false;
  const next = normalizeRole(nextRole);
  return next === 'EDITOR' || next === 'CONTRIBUTOR' || next === 'VIEWER';
}

/**
 * Active members are included by membership.
 * A relationship row still grants access when no membership exists yet.
 * LEFT and REMOVED memberships block that legacy path, including user1/user2.
 */
export function accessibleCollectionIds(input: {
  memberships: { id: string; status: string }[];
  relationshipIds: string[];
}): string[] {
  const blocked = new Set(
    input.memberships
      .filter((row) => row.status === 'REMOVED' || row.status === 'LEFT')
      .map((row) => row.id),
  );
  const active = input.memberships
    .filter((row) => row.status === 'ACTIVE')
    .map((row) => row.id);
  const legacy = input.relationshipIds.filter((id) => !blocked.has(id));
  return Array.from(new Set([...active, ...legacy]));
}

export function isSecurityEvent(eventType: string): boolean {
  switch (eventType) {
    case 'ROLE_CHANGED':
    case 'MEMBER_REMOVED':
    case 'PRIVACY_CHANGED':
    case 'OWNERSHIP_TRANSFER':
    case 'INVITE_REVOKED':
      return true;
    default:
      return false;
  }
}

export function roleLabel(role: string): string {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case 'OWNER':
      return 'Owner';
    case 'EDITOR':
      return 'Editor';
    case 'CONTRIBUTOR':
      return 'Contributor';
    case 'VIEWER':
      return 'Viewer';
    default: {
      const unreachable: never = normalized;
      return unreachable;
    }
  }
}

export function canViewPerspective(viewerUserId: string, perspective: { userId: string; visibility: string }): boolean {
  if (perspective.userId === viewerUserId) return true;
  return perspective.visibility === 'SHARED';
}

export function filterPerspectivesForViewer<T extends { userId: string; visibility: string }>(
  viewerUserId: string,
  perspectives: T[],
): T[] {
  return perspectives.filter((p) => canViewPerspective(viewerUserId, p));
}

export function notificationDeepLink(
  type: string,
  entityId: string | null | undefined,
  collectionId?: string | null,
  anchor?: string | null,
  entityType?: string | null,
): string {
  if (!entityId && !collectionId) return '/home';
  switch (type) {
    case 'COMMENT_ADDED':
    case 'COMMENT_REPLY':
    case 'COMMENT_MENTION':
      if (entityType === 'STORY' && collectionId && entityId) {
        return `/collection/${collectionId}/story/${entityId}${anchor ? `#comment-${anchor}` : ''}`;
      }
      if (entityType === 'POLL' && collectionId && entityId) {
        return `/collection/${collectionId}/polls/${entityId}${anchor ? `#comment-${anchor}` : ''}`;
      }
      return entityId ? `/memories/${entityId}${anchor ? `#comment-${anchor}` : ''}` : '/home';
    case 'REQUEST_RECEIVED':
    case 'REQUEST_DECLINED':
    case 'REQUEST_CANCELLED':
      return collectionId ? `/collection/${collectionId}/requests/${entityId}` : '/notifications';
    case 'REQUEST_COMPLETED':
      return entityId ? `/memories/${entityId}` : '/home';
    case 'STORY_SUGGESTION':
    case 'SUGGESTION_DECIDED':
      return collectionId ? `/collection/${collectionId}/suggestions/${entityId}` : '/home';
    case 'POLL_OPENED':
    case 'POLL_CLOSED':
    case 'POLL_REMINDER':
      return collectionId ? `/collection/${collectionId}/polls/${entityId}` : '/home';
    case 'ROLE_CHANGED':
    case 'MEMBER_REMOVED':
    case 'PRIVACY_CHANGED':
    case 'OWNERSHIP_TRANSFER':
    case 'INVITE_ACCEPTED':
    case 'INVITE_DECLINED':
      return collectionId ? `/collection/${collectionId}/members` : '/home';
    case 'PERSPECTIVE_ADDED':
    case 'MEDIA_ADDED':
    case 'QUESTION_ANSWERED':
    case 'MEMORY_KEPT':
    case 'MEMORY_UPDATED':
      return entityId ? `/memories/${entityId}` : '/home';
    case 'STORY_UPDATED':
    case 'STORY_CREATED':
    case 'STORY_CONTRIBUTION_ADDED':
      // Canonical collection route when we know the collection; else legacy
      // /stories/:id (which redirects into the collection route). For a
      // contribution the entityId is the storyId (the reader shows contributions).
      if (!entityId) return collectionId ? `/collection/${collectionId}` : '/home';
      return collectionId ? `/collection/${collectionId}/story/${entityId}` : `/stories/${entityId}`;
    case 'WRAPPED_CREATED':
      if (!entityId) return collectionId ? `/collection/${collectionId}` : '/home';
      return collectionId ? `/collection/${collectionId}/wrapped/${entityId}` : `/wrapped/${entityId}`;
    case 'STUDIO_CREATED':
      return `/studio/creations/${entityId}`;
    case 'ACCESS_REVOKED':
      return '/home';
    case 'MEMBER_JOINED':
      return entityId ? `/collection/${entityId}` : '/home';
    default:
      return entityId ? `/collection/${entityId}` : '/home';
  }
}

export function mentionNotificationPlan(input: {
  commentId: string;
  mentionIds: string[];
  entityType: string;
  entityId: string;
  collectionId: string;
}): Array<{ recipientId: string; dedupeKey: string; href: string }> {
  return input.mentionIds.map((recipientId) => ({
    recipientId,
    dedupeKey: mentionDedupeKey(input.commentId),
    href: notificationDeepLink('COMMENT_MENTION', input.entityId, input.collectionId, input.commentId, input.entityType),
  }));
}

export function collectionTitle(relationship: { partnerName?: string | null }): string {
  const name = (relationship.partnerName || '').trim();
  return name || 'Our Story';
}

export const COLLECTION_CATEGORY_IDS = ['couple', 'family', 'friends', 'trips', 'personal', 'custom'] as const;
export type CollectionCategoryId = (typeof COLLECTION_CATEGORY_IDS)[number];

export function readCollectionCategory(settings: { category?: unknown; categoryLabel?: unknown } | null | undefined): {
  category: CollectionCategoryId | null;
  categoryLabel: string | null;
} {
  const raw = typeof settings?.category === 'string' ? settings.category : '';
  const category = (COLLECTION_CATEGORY_IDS as readonly string[]).includes(raw) ? raw as CollectionCategoryId : null;
  const label = typeof settings?.categoryLabel === 'string' ? settings.categoryLabel.trim().slice(0, 24) : '';
  return {
    category,
    categoryLabel: category === 'custom' && label ? label : null,
  };
}

export function displayNameFor(user: { name?: string | null; email?: string | null }, fallback = 'Member'): string {
  if (user.name && user.name.trim()) return user.name.trim();
  if (user.email) {
    const local = user.email.split('@')[0];
    if (local) return local;
  }
  return fallback;
}

export function onThisDayMatch(source: Date | string, now = new Date()): boolean {
  const d = source instanceof Date ? source : new Date(source);
  if (Number.isNaN(d.getTime())) return false;
  return d.getMonth() === now.getMonth() && d.getDate() === now.getDate() && d.getFullYear() < now.getFullYear();
}

/** Inclusive start / exclusive end local calendar days for prior years (indexable sent_at / date predicates). */
export function onThisDayLocalRanges(now = new Date(), yearsBack = 60): { start: Date; end: Date }[] {
  const month = now.getMonth();
  const day = now.getDate();
  const yearNow = now.getFullYear();
  const ranges: { start: Date; end: Date }[] = [];
  const startYear = Math.max(1970, yearNow - yearsBack);
  for (let y = startYear; y < yearNow; y++) {
    ranges.push({
      start: new Date(y, month, day, 0, 0, 0, 0),
      end: new Date(y, month, day + 1, 0, 0, 0, 0),
    });
  }
  return ranges;
}

export function yearsAgo(source: Date | string, now = new Date()): number {
  const d = source instanceof Date ? source : new Date(source);
  return now.getFullYear() - d.getFullYear();
}

export function reflectionPrompts(memoryTitle: string): string[] {
  const title = memoryTitle.trim() || 'this moment';
  return [
    `What do you remember most about ${title}?`,
    'What happened after this?',
  ];
}
