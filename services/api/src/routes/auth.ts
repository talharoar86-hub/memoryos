import { FastifyInstance } from 'fastify';
import { AuthenticatedRequest } from '../auth/middleware';
import { AppError } from '../middleware/errorHandler';
import { getOrCreateMemoryOSUser } from '../services/user';

export async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/api/auth/sync', async (request: AuthenticatedRequest, reply) => {
    const maskedId = request.clerkUserId ? `${request.clerkUserId.substring(0, 8)}...` : 'missing';
    request.log.info(`[auth] POST /api/auth/sync clerkUserId=${maskedId} authenticated=${!!request.clerkUserId}`);

    if (!request.clerkUserId || !request.email) {
      request.log.warn(`[auth] /api/auth/sync rejected: clerkUserId=${maskedId} email=${request.email ? 'present' : 'missing'}`);
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const name = [request.firstName, request.lastName].filter(Boolean).join(' ') || null;

    request.log.info(`[auth] getOrCreateMemoryOSUser started`);
    const { user, action } = await getOrCreateMemoryOSUser({
      clerkUserId: request.clerkUserId,
      email: request.email,
      name,
      avatarUrl: request.imageUrl || null,
    });

    request.log.info(`[auth] getOrCreateMemoryOSUser result=action:${action} userId=${user.id}`);

    return reply.send({
      id: user.id,
      clerkUserId: user.clerkUserId,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      action,
    });
  });
}