import { describe, expect, it } from 'vitest';
import {
  accessibleCollectionIds,
  canComment,
  canCreatePoll,
  canCreateRequest,
  canInvite,
  canPublishStory,
  canReviewSuggestions,
  canSuggestStory,
  canVote,
  canLeaveCollection,
  canUploadCollectionMedia,
  canRemoveMember,
  canViewPerspective,
  filterPerspectivesForViewer,
  generateInviteToken,
  eligibleMentionIds,
  mentionNotificationPlan,
  mentionQueryAtCursor,
  notificationDeepLink,
  retainedMentionIds,
  onThisDayMatch,
  onThisDayLocalRanges,
  reflectionPrompts,
  resolveInviteStatus,
} from '../services/collaborationRules';

describe('collaboration permissions', () => {
  it('only owners can invite and manage members', () => {
    expect(canInvite('OWNER', 'ACTIVE')).toBe(true);
    expect(canInvite('MEMBER', 'ACTIVE')).toBe(false);
    expect(canRemoveMember('OWNER', 'MEMBER', 'b', 'a')).toBe(true);
    expect(canRemoveMember('OWNER', 'OWNER', 'a', 'b')).toBe(false);
    expect(canRemoveMember('MEMBER', 'MEMBER', 'b', 'a')).toBe(false);
    expect(canLeaveCollection('MEMBER')).toBe(true);
    expect(canLeaveCollection('EDITOR')).toBe(true);
    expect(canLeaveCollection('VIEWER')).toBe(true);
    expect(canLeaveCollection('OWNER')).toBe(false);
  });

  it('lets editors invite only when the owner allows it', () => {
    expect(canInvite('EDITOR', 'ACTIVE', true)).toBe(true);
    expect(canInvite('EDITOR', 'ACTIVE', false)).toBe(false);
    expect(canInvite('MEMBER', 'ACTIVE', true)).toBe(false);
    expect(canInvite('CONTRIBUTOR', 'ACTIVE', true)).toBe(false);
    expect(canInvite('OWNER', 'ACTIVE', false)).toBe(true);
    expect(canInvite('OWNER', 'INVITED', true)).toBe(false);
    expect(canInvite('MEMBER', 'LEFT', true)).toBe(false);
    expect(canInvite('VIEWER', 'ACTIVE', true)).toBe(false);
  });

  it('lets owners upload media and members only when the collection allows it', () => {
    expect(canUploadCollectionMedia('OWNER', 'ACTIVE', false)).toBe(true);
    expect(canUploadCollectionMedia('MEMBER', 'ACTIVE', false)).toBe(false);
    expect(canUploadCollectionMedia('MEMBER', 'ACTIVE', true)).toBe(true);
    expect(canUploadCollectionMedia('MEMBER', 'ACTIVE', undefined)).toBe(true);
    expect(canUploadCollectionMedia('MEMBER', 'INVITED', true)).toBe(false);
    expect(canUploadCollectionMedia('VIEWER', 'ACTIVE', true)).toBe(false);
    expect(canUploadCollectionMedia('EDITOR', 'ACTIVE', false)).toBe(false);
    expect(canUploadCollectionMedia('EDITOR', 'ACTIVE', true)).toBe(true);
    expect(canUploadCollectionMedia('CONTRIBUTOR', 'REMOVED', true)).toBe(false);
  });

  it('keeps removed relationship owners out of collection lists', () => {
    expect(accessibleCollectionIds({
      memberships: [{ id: 'col-1', status: 'REMOVED' }],
      relationshipIds: ['col-1'],
    })).toEqual([]);
    expect(accessibleCollectionIds({
      memberships: [{ id: 'col-1', status: 'LEFT' }, { id: 'col-2', status: 'ACTIVE' }],
      relationshipIds: ['col-1'],
    })).toEqual(['col-2']);
    expect(accessibleCollectionIds({
      memberships: [],
      relationshipIds: ['col-legacy'],
    })).toEqual(['col-legacy']);
  });

  it('hides private perspectives from other members', () => {
    const rows = [
      { userId: 'a', visibility: 'PRIVATE', body: 'secret' },
      { userId: 'b', visibility: 'SHARED', body: 'open' },
    ];
    expect(canViewPerspective('a', rows[0])).toBe(true);
    expect(canViewPerspective('b', rows[0])).toBe(false);
    expect(filterPerspectivesForViewer('b', rows).map((r) => r.body)).toEqual(['open']);
  });
});

describe('roles and mentions', () => {
  it('records the fixed capability matrix', () => {
    const roles = ['OWNER', 'EDITOR', 'CONTRIBUTOR', 'VIEWER'] as const;
    const matrix = Object.fromEntries(roles.map((role) => [role, {
      publish: canPublishStory(role, 'ACTIVE'),
      suggest: canSuggestStory(role, 'ACTIVE'),
      comment: canComment(role, 'ACTIVE', false),
      request: canCreateRequest(role, 'ACTIVE', false),
      poll: canCreatePoll(role, 'ACTIVE', false),
      vote: canVote(role, 'ACTIVE', false),
      review: canReviewSuggestions(role, 'ACTIVE'),
      uploadWhenOff: canUploadCollectionMedia(role, 'ACTIVE', false),
    }]));
    expect(matrix.OWNER).toEqual({ publish: true, suggest: true, comment: true, request: true, poll: true, vote: true, review: true, uploadWhenOff: true });
    expect(matrix.EDITOR).toEqual({ publish: true, suggest: true, comment: true, request: true, poll: true, vote: true, review: true, uploadWhenOff: false });
    expect(matrix.CONTRIBUTOR).toEqual({ publish: false, suggest: true, comment: true, request: false, poll: false, vote: true, review: false, uploadWhenOff: false });
    expect(matrix.VIEWER).toEqual({ publish: false, suggest: false, comment: false, request: false, poll: false, vote: false, review: false, uploadWhenOff: false });
    expect(canComment('VIEWER', 'ACTIVE', true)).toBe(true);
    expect(canVote('VIEWER', 'ACTIVE', true)).toBe(true);
    expect(canCreateRequest('CONTRIBUTOR', 'ACTIVE', true)).toBe(true);
    expect(canCreatePoll('CONTRIBUTOR', 'ACTIVE', true)).toBe(true);
    expect(canUploadCollectionMedia('EDITOR', 'ACTIVE', true)).toBe(true);
    expect(canUploadCollectionMedia('CONTRIBUTOR', 'ACTIVE', true)).toBe(true);
  });

  it('applies the media rule to every role', () => {
    expect(canUploadCollectionMedia('OWNER', 'ACTIVE', false)).toBe(true);
    expect(canUploadCollectionMedia('EDITOR', 'ACTIVE', true)).toBe(true);
    expect(canUploadCollectionMedia('EDITOR', 'ACTIVE', false)).toBe(false);
    expect(canUploadCollectionMedia('CONTRIBUTOR', 'ACTIVE', true)).toBe(true);
    expect(canUploadCollectionMedia('CONTRIBUTOR', 'ACTIVE', false)).toBe(false);
    expect(canUploadCollectionMedia('VIEWER', 'ACTIVE', true)).toBe(false);
    expect(canUploadCollectionMedia('VIEWER', 'REMOVED', true)).toBe(false);
  });

  it('keeps one mention notification and drops ineligible ids', () => {
    expect(mentionQueryAtCursor('hello @ar', 9)).toBe('ar');
    expect(mentionQueryAtCursor('hello @ar', 5)).toBeNull();
    expect(retainedMentionIds('thanks @Arooj', [
      { userId: 'm1', displayName: 'Arooj' },
      { userId: 'm2', displayName: 'Sam' },
    ])).toEqual(['m1']);
    expect(eligibleMentionIds({
      actorId: 'me',
      requestedIds: ['me', 'm1', 'stranger', 'm1', ''],
      activeMemberIds: ['me', 'm1'],
    })).toEqual(['m1']);
    const plan = mentionNotificationPlan({
      commentId: 'c1',
      mentionIds: ['m1'],
      entityType: 'MEMORY',
      entityId: 'mem-1',
      collectionId: 'col-1',
    });
    expect(plan).toEqual([{
      recipientId: 'm1',
      dedupeKey: 'mention:c1',
      href: '/memories/mem-1#comment-c1',
    }]);
  });
});

describe('invites and deep links', () => {
  it('generates non-guessable tokens', () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a).toHaveLength(64);
    expect(a).not.toEqual(b);
  });

  it('marks expired pending invites as expired', () => {
    expect(resolveInviteStatus({ status: 'PENDING', expiresAt: new Date(Date.now() - 1000) })).toBe('EXPIRED');
    expect(resolveInviteStatus({ status: 'REVOKED', expiresAt: new Date(Date.now() + 10000) })).toBe('REVOKED');
    expect(resolveInviteStatus({ status: 'DECLINED', expiresAt: new Date(Date.now() + 10000) })).toBe('DECLINED');
    expect(resolveInviteStatus({ status: 'ACCEPTED', expiresAt: new Date() })).toBe('ACCEPTED');
  });

  it('deep-links notifications to the exact entity', () => {
    expect(notificationDeepLink('PERSPECTIVE_ADDED', 'mem-1')).toBe('/memories/mem-1');
    expect(notificationDeepLink('MEDIA_ADDED', 'mem-2')).toBe('/memories/mem-2');
    // Without a collection, Story/Wrapped fall back to legacy routes (which redirect).
    expect(notificationDeepLink('STORY_CREATED', 'st-1')).toBe('/stories/st-1');
    expect(notificationDeepLink('WRAPPED_CREATED', 'w-1')).toBe('/wrapped/w-1');
    expect(notificationDeepLink('MEMBER_JOINED', 'col-1')).toBe('/collection/col-1');
    expect(notificationDeepLink('COMMENT_REPLY', 'mem-1', 'col-1', 'c-9')).toBe('/memories/mem-1#comment-c-9');
    expect(notificationDeepLink('REQUEST_RECEIVED', 'req-1', 'col-1')).toBe('/collection/col-1/requests/req-1');
    expect(notificationDeepLink('POLL_OPENED', 'poll-1', 'col-1')).toBe('/collection/col-1/polls/poll-1');
  });

  it('deep-links Story/Wrapped notifications to the collection route when known', () => {
    expect(notificationDeepLink('STORY_CREATED', 'st-1', 'col-1')).toBe('/collection/col-1/story/st-1');
    expect(notificationDeepLink('STORY_UPDATED', 'st-2', 'col-1')).toBe('/collection/col-1/story/st-2');
    expect(notificationDeepLink('WRAPPED_CREATED', 'w-1', 'col-9')).toBe('/collection/col-9/wrapped/w-1');
  });
});

describe('on this day and questions', () => {
  it('matches month/day from a previous year only', () => {
    const now = new Date('2026-09-10T12:00:00Z');
    expect(onThisDayMatch(new Date('2024-09-10T08:00:00Z'), now)).toBe(true);
    expect(onThisDayMatch(new Date('2026-09-10T08:00:00Z'), now)).toBe(false);
    expect(onThisDayMatch(new Date('2024-08-10T08:00:00Z'), now)).toBe(false);
    expect(onThisDayLocalRanges(now, 3).some((r) => r.start.getFullYear() === 2024)).toBe(true);
  });

  it('builds reflection prompts from the real title without inventing facts', () => {
    const prompts = reflectionPrompts('Our First Trip');
    expect(prompts[0]).toContain('Our First Trip');
    expect(prompts).toHaveLength(2);
  });
});
