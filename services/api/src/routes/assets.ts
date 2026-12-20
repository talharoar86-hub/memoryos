import path from 'path';
import { FastifyInstance } from 'fastify';
import { createStorageProvider } from '@memoryos/storage';
import { AppError } from '../middleware/errorHandler';
import { resolveAvatarFilePath, resolveAvatarStorageKey } from '../services/avatarPath';
import { sendStoredMedia } from '../services/imageThumbnail';

export const DEFAULT_MEDIA_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/media');

type AssetRouteOptions = {
  mediaRoot?: string;
};

function decodeStorageKey(rawKey: string | undefined): string {
  if (!rawKey) return '';
  try {
    return decodeURIComponent(rawKey);
  } catch {
    return rawKey;
  }
}

function contentTypeForKey(key: string): string {
  const ext = path.extname(key).toLowerCase();
  switch (ext) {
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    default:
      return 'image/jpeg';
  }
}

export async function assetRoutes(fastify: FastifyInstance, options: AssetRouteOptions = {}) {
  const mediaRoot = options.mediaRoot ?? DEFAULT_MEDIA_STORAGE_DIR;
  const storageProvider = createStorageProvider({
    provider: options.mediaRoot ? 'local' : process.env.STORAGE_PROVIDER,
    localBasePath: mediaRoot,
  });

  fastify.get('/api/assets/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    return reply.send({ id, url: `https://example.com/assets/${id}` });
  });

  fastify.get('/api/avatars/*', async (request, reply) => {
    const rawKey = (request.params as { '*': string })['*'];
    const storageKey = resolveAvatarStorageKey(rawKey);
    resolveAvatarFilePath(mediaRoot, rawKey);
    const buf = await storageProvider.retrieve(storageKey);
    if (!buf) throw new AppError(404, 'Avatar not found', 'NOT_FOUND');
    reply.header('Content-Type', contentTypeForKey(storageKey));
    reply.header('Cache-Control', 'private, max-age=3600');
    return reply.send(buf);
  });

  fastify.get('/api/collection-cover/*', async (request, reply) => {
    const rawKey = (request.params as { '*': string })['*'];
    const key = decodeStorageKey(rawKey);
    if (!key || key.includes('..')) {
      throw new AppError(400, 'Invalid cover path', 'VALIDATION_ERROR');
    }
    const buf = await storageProvider.retrieve(key);
    if (!buf) throw new AppError(404, 'Cover image not found', 'NOT_FOUND');
    const width = Number((request.query as { w?: string }).w || 0);
    return sendStoredMedia(reply, buf, {
      mimeType: contentTypeForKey(key),
      category: 'image',
      cacheKey: `collection-cover:${key}`,
      width,
    });
  });
}
