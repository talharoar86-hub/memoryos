import { createClerkClient } from '@clerk/backend';
import { env } from '../config/env';

export interface ClerkAuthPayload {
  clerkUserId: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  imageUrl?: string;
}

export interface VerifyClerkOptions {
  /** When true, call Clerk users.getUser if email is not already in JWT claims. */
  fetchProfile?: boolean;
}

type ClerkBackendClient = ReturnType<typeof createClerkClient>;

let clerkClient: ClerkBackendClient | null = null;
let clerkClientOverride: any = null;

export function clerkRouteNeedsProfile(url: string): boolean {
  const path = url.split('?')[0];
  return path === '/api/auth/sync' || path === '/api/me';
}

function getClerkClient() {
  if (clerkClientOverride) return clerkClientOverride;
  if (!clerkClient) {
    if (!env.clerkSecretKey) {
      throw new Error('CLERK_SECRET_KEY is not configured');
    }
    clerkClient = createClerkClient({
      secretKey: env.clerkSecretKey,
      publishableKey: env.clerkPublishableKey,
    });
  }
  return clerkClient;
}

/** Test-only: inject a Clerk client (authenticateRequest / users.getUser). */
export function __setClerkClientForTests(client: any) {
  clerkClientOverride = client;
}

export async function verifyClerkRequest(
  headers: Record<string, string | string[] | undefined>,
  options: VerifyClerkOptions = {},
): Promise<ClerkAuthPayload> {
  const client = getClerkClient();

  const request = new Request('https://clerk.example.com', {
    headers: Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v || ''])
    ) as any,
  });

  const requestState = await client.authenticateRequest(request);

  if (requestState.status !== 'signed-in') {
    throw new Error('Unauthorized: Clerk session not found');
  }

  const auth = requestState.toAuth();
  const sessionClaims = auth.sessionClaims as any;
  const clerkUserId = sessionClaims.sub as string;
  if (!clerkUserId) {
    throw new Error('Unauthorized: Clerk subject missing');
  }

  let email = sessionClaims.email as string | undefined;
  let firstName = sessionClaims.given_name as string | undefined;
  let lastName = sessionClaims.family_name as string | undefined;
  let imageUrl = sessionClaims.picture as string | undefined;

  if (options.fetchProfile && !email) {
    try {
      const clerkUser = await client.users.getUser(clerkUserId);
      email = clerkUser.emailAddresses?.[0]?.emailAddress;
      firstName = clerkUser.firstName ?? undefined;
      lastName = clerkUser.lastName ?? undefined;
      imageUrl = clerkUser.imageUrl ?? undefined;
      console.log(`[auth] fetched Clerk user profile for clerkUserId=${clerkUserId.substring(0, 8)}... email=${email ? 'present' : 'missing'}`);
    } catch (err) {
      console.error(`[auth] failed to fetch Clerk user profile:`, (err as Error).message);
    }
  }

  return {
    clerkUserId,
    email,
    firstName,
    lastName,
    imageUrl,
  };
}

/**
 * Permanently deletes the Clerk identity backing a MemoryOS account.
 *
 * Only called by the account-deletion flow, and only after the MemoryOS data
 * has already been removed. Kept here (next to the other Clerk calls) so Clerk
 * SDK usage never leaks into business services.
 */
export async function deleteClerkUserIdentity(clerkUserId: string): Promise<void> {
  const client = getClerkClient();
  await client.users.deleteUser(clerkUserId);
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}