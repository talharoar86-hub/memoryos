import { eq } from 'drizzle-orm';
import { users } from '@memoryos/database/src/schema';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import type { AuthenticatedRequest } from './middleware';

export async function findMemoryOsUser(request: AuthenticatedRequest) {
  if (!request.clerkUserId) {
    throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
  }
  if (request.memoryOsUser) {
    return request.memoryOsUser;
  }
  const rows = await db.select().from(users).where(eq(users.clerkUserId, request.clerkUserId)).limit(1);
  if (rows.length === 0) return null;
  request.memoryOsUser = rows[0];
  return rows[0];
}

export async function resolveMemoryOsUser(request: AuthenticatedRequest) {
  const user = await findMemoryOsUser(request);
  if (!user) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }
  return user;
}
