import crypto from 'crypto';
import path from 'path';
import { FastifyInstance } from 'fastify';
import { AuthenticatedRequest } from '../auth/middleware';
import { AppError } from '../middleware/errorHandler';
import { getOrCreateMemoryOSUser, updateUserProfile } from '../services/user';
import { deleteAccount, getAccountDeletionImpact } from '../services/accountDeletion';
import { DeleteConfirmationSchema, UpdateUserProfileSchema } from '@memoryos/schemas';
import { createStorageProvider } from '@memoryos/storage';
import { resolveMemoryOsUser } from '../auth/requestUser';

const MEDIA_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/media');
const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: MEDIA_STORAGE_DIR,
});

export async function userRoutes(fastify: FastifyInstance) {
  fastify.get('/api/me', async (request: AuthenticatedRequest, reply) => {
    const maskedId = request.clerkUserId ? `${request.clerkUserId.substring(0, 8)}...` : 'missing';
    request.log.info(`[users] GET /api/me clerkUserId=${maskedId} authenticated=${!!request.clerkUserId}`);

    if (!request.clerkUserId || !request.email) {
      request.log.warn(`[users] /api/me rejected: clerkUserId=${maskedId} email=${request.email ? 'present' : 'missing'}`);
      throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    }

    const name = [request.firstName, request.lastName].filter(Boolean).join(' ') || null;

    const { user } = await getOrCreateMemoryOSUser({
      clerkUserId: request.clerkUserId,
      email: request.email,
      name,
      avatarUrl: request.imageUrl || null,
    });

    return reply.send({
      id: user.id,
      clerkUserId: user.clerkUserId,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio || null,
      role: user.role,
      preferences: user.preferences,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    });
  });

  fastify.patch('/api/me', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);

    const parseResult = UpdateUserProfileSchema.safeParse(request.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      throw new AppError(400, firstIssue?.message || 'Invalid user update payload', 'VALIDATION_ERROR');
    }

    const updated = await updateUserProfile(user.id, parseResult.data);

    return reply.send({
      id: updated.id,
      clerkUserId: updated.clerkUserId,
      email: updated.email,
      name: updated.name,
      avatarUrl: updated.avatarUrl,
      bio: updated.bio || null,
      role: updated.role,
      preferences: updated.preferences,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  });

  fastify.post('/api/me/avatar', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);

    const file = await request.file();
    if (!file) throw new AppError(422, 'An image file is required', 'VALIDATION_ERROR');

    const buffer = await file.toBuffer();
    const ext = path.extname(file.filename || '') || '.png';
    const key = `avatars/${user.id}/${crypto.randomUUID()}${ext}`;

    await storageProvider.upload({
      filename: file.filename,
      buffer,
      size: buffer.length,
      mimeType: file.mimetype,
    }, key);

    const avatarUrl = `/api/avatars/${encodeURIComponent(key)}`;
    const updated = await updateUserProfile(user.id, { avatarUrl });

    return reply.status(200).send({
      avatarUrl: updated.avatarUrl,
      user: {
        id: updated.id,
        name: updated.name,
        avatarUrl: updated.avatarUrl,
        bio: updated.bio,
        preferences: updated.preferences,
      },
    });
  });

  // ── Danger Zone: global account deletion ─────────────────────────────────

  /**
   * Read-only preview of exactly what an account deletion would remove, derived
   * from the real foreign-key graph (never estimated).
   */
  fastify.get('/api/me/deletion-impact', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);
    return reply.send(await getAccountDeletionImpact(user.id));
  });

  /**
   * Permanently deletes the authenticated account: profile, owned memories,
   * stories, Wrapped, uploads, media, collections they belong to, Studio
   * creations and every dependent record — plus owned storage objects — and
   * finally the sign-in identity.
   */
  fastify.delete('/api/me', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);

    const parseResult = DeleteConfirmationSchema.safeParse(request.body ?? {});
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      throw new AppError(400, firstIssue?.message || 'Type DELETE to confirm', 'VALIDATION_ERROR');
    }

    const result = await deleteAccount(user.id, parseResult.data.confirmation);
    return reply.status(200).send(result);
  });
}