import { FastifyRequest, FastifyReply } from 'fastify';
import type { users } from '@memoryos/database/src/schema';
import { verifyClerkRequest, clerkRouteNeedsProfile } from './clerk';
import { AppError } from '../middleware/errorHandler';

export interface AuthenticatedRequest extends FastifyRequest {
  clerkUserId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  imageUrl?: string;
  memoryOsUser?: typeof users.$inferSelect;
}

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  try {
    const fetchProfile = clerkRouteNeedsProfile(request.url);
    const payload = await verifyClerkRequest(request.headers as Record<string, string | undefined>, {
      fetchProfile,
    });
    (request as AuthenticatedRequest).clerkUserId = payload.clerkUserId;
    (request as AuthenticatedRequest).email = payload.email;
    (request as AuthenticatedRequest).firstName = payload.firstName;
    (request as AuthenticatedRequest).lastName = payload.lastName;
    (request as AuthenticatedRequest).imageUrl = payload.imageUrl;
    request.log.info(`[auth] authenticated=true hasEmail=${!!payload.email} fetchProfile=${fetchProfile}`);
  } catch (error) {
    request.log.warn(`[auth] authenticated=false reason=${(error as Error).message?.substring(0, 80)}`);
    throw new AppError(401, 'Invalid or expired session', 'AUTH_INVALID_TOKEN');
  }
}