import type { FastifyReply } from 'fastify';
import sharp from 'sharp';
import { isRasterImage } from './imageThumb';

export const CARD_THUMB_WIDTH = 400;

/** Display width the media route actually thumbnails. Wider `w` values return the original file. */
export function thumbnailMediaPath(url: string, mimeType?: string | null, category?: string | null): string {
  const kind = `${category || ''} ${mimeType || ''}`.toLowerCase();
  if (!kind.includes('image') || !url.includes('/api/')) return url;
  if (/[?&]w=\d+/.test(url)) return url.replace(/([?&]w=)\d+/, `$1${CARD_THUMB_WIDTH}`);
  return `${url}${url.includes('?') ? '&' : '?'}w=${CARD_THUMB_WIDTH}`;
}

const CACHE_LIMIT = 200;
const cache = new Map<string, Buffer>();

export async function toCardThumbnail(buf: Buffer, cacheKey: string): Promise<Buffer> {
  const hit = cache.get(cacheKey);
  if (hit) {
    cache.delete(cacheKey);
    cache.set(cacheKey, hit);
    return hit;
  }

  const out = await sharp(buf, { animated: false })
    .rotate()
    .resize({ width: CARD_THUMB_WIDTH, withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer();

  cache.set(cacheKey, out);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    cache.delete(oldest);
  }
  return out;
}

export async function sendStoredMedia(
  reply: FastifyReply,
  buf: Buffer,
  options: {
    mimeType?: string | null;
    category?: string | null;
    cacheKey: string;
    width?: number;
    cacheControl?: string;
  },
) {
  const width = options.width ?? 0;
  const cacheControl = options.cacheControl ?? 'private, max-age=86400';
  const wantThumb = width > 0 && width <= CARD_THUMB_WIDTH && isRasterImage(options.mimeType, options.category);
  if (wantThumb) {
    try {
      const thumb = await toCardThumbnail(buf, `${options.cacheKey}:w${CARD_THUMB_WIDTH}`);
      reply.header('Content-Type', 'image/webp');
      reply.header('Cache-Control', cacheControl);
      return reply.send(thumb);
    } catch {
      // Corrupt or unsupported bytes still return the original file.
    }
  }
  reply.header('Content-Type', options.mimeType || 'application/octet-stream');
  reply.header('Cache-Control', options.cacheControl ?? 'private, max-age=3600');
  return reply.send(buf);
}
