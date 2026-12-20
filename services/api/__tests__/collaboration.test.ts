import { describe, it, expect } from 'vitest';
import {
  canInvite,
  canLeaveCollection,
  canRemoveMember,
  canViewPerspective,
  filterPerspectivesForViewer,
  notificationDeepLink,
  onThisDayMatch,
  onThisDayLocalRanges,
  reflectionPrompts,
  resolveInviteStatus,
} from '../src/services/collaborationRules';

describe('collaboration permissions', () => {
  it('does not let a member remove the owner', () => {
    expect(canRemoveMember('MEMBER', 'OWNER', 'owner', 'member')).toBe(false);
    expect(canRemoveMember('OWNER', 'OWNER', 'owner', 'owner2')).toBe(false);
    expect(canRemoveMember('OWNER', 'MEMBER', 'member', 'owner')).toBe(true);
  });

  it('does not let owners leave', () => {
    expect(canLeaveCollection('OWNER')).toBe(false);
    expect(canLeaveCollection('MEMBER')).toBe(true);
  });

  it('only owners can invite', () => {
    expect(canInvite('OWNER', 'ACTIVE')).toBe(true);
    expect(canInvite('MEMBER', 'ACTIVE')).toBe(false);
  });
});

describe('invite status', () => {
  it('expires pending invites', () => {
    expect(resolveInviteStatus({ status: 'PENDING', expiresAt: new Date(Date.now() - 1000) })).toBe('EXPIRED');
    expect(resolveInviteStatus({ status: 'REVOKED', expiresAt: new Date(Date.now() + 10000) })).toBe('REVOKED');
    expect(resolveInviteStatus({ status: 'ACCEPTED', expiresAt: new Date(Date.now() - 1000) })).toBe('ACCEPTED');
  });
});

describe('perspective privacy', () => {
  it('hides private perspectives from other members', () => {
    const rows = [
      { userId: 'a', visibility: 'PRIVATE', body: 'secret' },
      { userId: 'a', visibility: 'SHARED', body: 'ok' },
      { userId: 'b', visibility: 'SHARED', body: 'hi' },
    ];
    expect(canViewPerspective('b', rows[0])).toBe(false);
    expect(filterPerspectivesForViewer('b', rows).map((r) => r.body)).toEqual(['ok', 'hi']);
    expect(filterPerspectivesForViewer('a', rows)).toHaveLength(3);
  });
});

describe('notification deep links', () => {
  it('routes to the exact entity', () => {
    expect(notificationDeepLink('PERSPECTIVE_ADDED', 'mem-1')).toBe('/memories/mem-1');
    expect(notificationDeepLink('MEDIA_ADDED', 'mem-2')).toBe('/memories/mem-2');
    expect(notificationDeepLink('STORY_CREATED', 'story-1')).toBe('/stories/story-1');
    expect(notificationDeepLink('WRAPPED_CREATED', 'wrap-1')).toBe('/wrapped/wrap-1');
  });
});

describe('on this day and questions', () => {
  it('matches month/day from a prior year only', () => {
    const now = new Date('2026-09-10T12:00:00');
    expect(onThisDayMatch(new Date('2024-09-10T08:00:00'), now)).toBe(true);
    expect(onThisDayMatch(new Date('2026-09-10T08:00:00'), now)).toBe(false);
    expect(onThisDayMatch(new Date('2024-08-10T08:00:00'), now)).toBe(false);
    const ranges = onThisDayLocalRanges(now, 3);
    expect(ranges.some((r) => r.start.getFullYear() === 2024)).toBe(true);
  });

  it('builds prompts from the real memory title', () => {
    const prompts = reflectionPrompts('Our First Trip');
    expect(prompts[0]).toContain('Our First Trip');
    expect(prompts.length).toBeGreaterThan(0);
  });
});
