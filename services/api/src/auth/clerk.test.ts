import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  __setClerkClientForTests,
  clerkRouteNeedsProfile,
  verifyClerkRequest,
} from './clerk';

afterEach(() => {
  __setClerkClientForTests(null);
});

describe('clerkRouteNeedsProfile', () => {
  it('requires profile only for sync and /api/me', () => {
    expect(clerkRouteNeedsProfile('/api/auth/sync')).toBe(true);
    expect(clerkRouteNeedsProfile('/api/me')).toBe(true);
    expect(clerkRouteNeedsProfile('/api/me/collections')).toBe(false);
    expect(clerkRouteNeedsProfile('/api/home')).toBe(false);
    expect(clerkRouteNeedsProfile('/api/collections')).toBe(false);
    expect(clerkRouteNeedsProfile('/api/collections/abc')).toBe(false);
  });
});

describe('verifyClerkRequest', () => {
  it('rejects unsigned requests', async () => {
    __setClerkClientForTests({
      authenticateRequest: async () => ({ status: 'signed-out', toAuth: () => ({}) }),
      users: { getUser: vi.fn() },
    });
    await expect(verifyClerkRequest({})).rejects.toThrow(/Unauthorized/);
  });

  it('accepts JWT subject without calling users.getUser', async () => {
    const getUser = vi.fn();
    __setClerkClientForTests({
      authenticateRequest: async () => ({
        status: 'signed-in',
        toAuth: () => ({ sessionClaims: { sub: 'user_clerk_sub' } }),
      }),
      users: { getUser },
    });
    const payload = await verifyClerkRequest({}, { fetchProfile: false });
    expect(payload.clerkUserId).toBe('user_clerk_sub');
    expect(getUser).not.toHaveBeenCalled();
  });

  it('calls users.getUser when profile is required and email is missing from claims', async () => {
    const getUser = vi.fn().mockResolvedValue({
      emailAddresses: [{ emailAddress: 'a@example.com' }],
      firstName: 'A',
      lastName: 'B',
      imageUrl: 'https://img',
    });
    __setClerkClientForTests({
      authenticateRequest: async () => ({
        status: 'signed-in',
        toAuth: () => ({ sessionClaims: { sub: 'user_clerk_sub' } }),
      }),
      users: { getUser },
    });
    const payload = await verifyClerkRequest({}, { fetchProfile: true });
    expect(getUser).toHaveBeenCalledWith('user_clerk_sub');
    expect(payload.email).toBe('a@example.com');
  });
});
