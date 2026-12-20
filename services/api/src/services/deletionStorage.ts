import path from 'path';
import * as fs from 'fs';
import { createStorageProvider, type StorageProvider } from '@memoryos/storage';

/**
 * Storage cleanup helpers shared by the destructive flows (account deletion and
 * collection deletion).
 *
 * Rules:
 *  - Only objects this API actually owns are ever touched. External URLs
 *    (http/https) are ignored, so we can never delete third-party assets.
 *  - Cleanup is best-effort but never silent: every failure is returned in a
 *    report that the caller surfaces in the API response and the logs.
 */

export const MEDIA_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/media');
export const STUDIO_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/studio');

const AVATAR_URL_PREFIX = '/api/avatars/';
const COLLECTION_COVER_URL_PREFIX = '/api/collection-cover/';
const STUDIO_OUTPUT_URL_PREFIX = '/api/studio/output/';

export interface StorageCleanupReport {
  attempted: number;
  deleted: number;
  failed: Array<{ key: string; error: string }>;
}

export function createDeletionStorageProvider(): StorageProvider {
  return createStorageProvider({
    provider: process.env.STORAGE_PROVIDER,
    localBasePath: MEDIA_STORAGE_DIR,
  });
}

/**
 * Maps a public API URL back to the storage key it was served from.
 *
 * Mirrors `routes/assets.ts` exactly:
 *  - `/api/avatars/<key>`           -> `avatars/<key>` (the avatar route is double-prefixed)
 *  - `/api/collection-cover/<key>`  -> `<key>`
 * Anything else (external CDN URL, unknown route) resolves to null.
 */
export function storageKeyFromPublicUrl(url?: string | null): string | null {
  if (!url) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    return null;
  }
  if (decoded.startsWith(AVATAR_URL_PREFIX)) {
    const inner = decoded.slice(AVATAR_URL_PREFIX.length);
    return inner ? `avatars/${inner}` : null;
  }
  if (decoded.startsWith(COLLECTION_COVER_URL_PREFIX)) {
    const inner = decoded.slice(COLLECTION_COVER_URL_PREFIX.length);
    return inner || null;
  }
  return null;
}

function isOwnedKey(key: string | null | undefined): key is string {
  if (!key) return false;
  if (key.startsWith('http://') || key.startsWith('https://')) return false;
  return true;
}

/** Deletes media-bucket objects, returning a truthful per-key report. */
export async function deleteStorageObjects(
  keys: Iterable<string | null | undefined>,
  provider: StorageProvider,
): Promise<StorageCleanupReport> {
  const unique = Array.from(new Set(Array.from(keys).filter(isOwnedKey)));
  const report: StorageCleanupReport = { attempted: unique.length, deleted: 0, failed: [] };

  for (const key of unique) {
    try {
      await provider.delete(key);
      report.deleted += 1;
    } catch (err) {
      report.failed.push({ key, error: (err as Error).message });
    }
  }

  return report;
}

/**
 * Deletes Studio render outputs. Studio keeps its own on-disk directory
 * (identical to the cleanup already performed by
 * `DELETE /api/studio/creations/:id`), so it is handled separately.
 */
export async function deleteStudioOutputs(
  urls: Iterable<string | null | undefined>,
): Promise<StorageCleanupReport> {
  const keys = new Set<string>();
  for (const url of urls) {
    if (!url) continue;
    let decoded = url;
    try {
      decoded = decodeURIComponent(url);
    } catch {
      continue;
    }
    if (!decoded.startsWith(STUDIO_OUTPUT_URL_PREFIX)) continue;
    const rawKey = decoded.slice(STUDIO_OUTPUT_URL_PREFIX.length);
    if (!rawKey) continue;
    // basename() prevents any traversal outside the studio storage directory.
    keys.add(path.basename(rawKey));
  }

  const report: StorageCleanupReport = { attempted: keys.size, deleted: 0, failed: [] };

  for (const key of keys) {
    try {
      await fs.promises.unlink(path.join(STUDIO_STORAGE_DIR, key));
      report.deleted += 1;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      // A missing file is already the desired end state — not a failure.
      if (code === 'ENOENT') {
        report.deleted += 1;
        continue;
      }
      report.failed.push({ key, error: (err as Error).message });
    }
  }

  return report;
}
