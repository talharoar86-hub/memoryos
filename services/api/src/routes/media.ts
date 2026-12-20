import { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { chatImports, chatMedia } from '@memoryos/database/src/schema';
import { assertCollectionAccess } from '../services/collaboration';
import { createStorageProvider } from '@memoryos/storage';
import path from 'path';
import { sendStoredMedia } from '../services/imageThumbnail';

const MEDIA_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/media');
const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: MEDIA_STORAGE_DIR,
});

export async function mediaRoutes(fastify: FastifyInstance) {
  fastify.get('/api/media/chat/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);
    const { id } = request.params as { id: string };
    const rows = await db.select().from(chatMedia).where(eq(chatMedia.id, id)).limit(1);
    if (!rows.length) throw new AppError(404, 'Media not found', 'NOT_FOUND');
    const media = rows[0];
    const imp = await db.select().from(chatImports).where(eq(chatImports.id, media.importId)).limit(1);
    if (!imp.length) throw new AppError(404, 'Media not found', 'NOT_FOUND');
    await assertCollectionAccess(user.id, imp[0].relationshipId);
    if (!media.storageReference) throw new AppError(404, 'Media file not found', 'NOT_FOUND');
    const buf = await storageProvider.retrieve(media.storageReference);
    if (!buf) throw new AppError(404, 'Media file not found', 'NOT_FOUND');
    const width = Number((request.query as { w?: string }).w || 0);
    return sendStoredMedia(reply, buf, {
      mimeType: media.mimeType,
      category: media.mediaType,
      cacheKey: `${media.id}:${media.updatedAt.toISOString()}`,
      width,
    });
  });
}
