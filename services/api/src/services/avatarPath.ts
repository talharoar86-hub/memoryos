import path from 'path';
import { resolveContainedPath } from '@memoryos/storage';
import { AppError } from '../middleware/errorHandler';

const AVATAR_PREFIX = 'avatars/';

function invalidAvatarPath(): AppError {
  return new AppError(400, 'Invalid avatar path', 'VALIDATION_ERROR');
}

/** Decode a route key, including double-encoding, without touching the filesystem. */
export function decodeAvatarKey(rawKey: string | undefined): string {
  if (!rawKey) return '';
  let current = rawKey;
  for (let i = 0; i < 3; i += 1) {
    if (!current.includes('%')) break;
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw invalidAvatarPath();
    }
    if (next === current) break;
    current = next;
  }
  return current;
}

export function assertSafeRelativeKey(key: string): void {
  if (!key || key.includes('\0') || key.includes(':')) throw invalidAvatarPath();
  const normalized = key.replace(/\\/g, '/');
  if (normalized.startsWith('/') || path.posix.isAbsolute(normalized) || path.win32.isAbsolute(key)) {
    throw invalidAvatarPath();
  }
  const segments = normalized.split('/');
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    throw invalidAvatarPath();
  }
}

/** Storage key relative to the media root. Rejects traversal before any read. */
export function resolveAvatarStorageKey(rawKey: string | undefined): string {
  const key = decodeAvatarKey(rawKey);
  assertSafeRelativeKey(key);
  const storageKey = key.startsWith(AVATAR_PREFIX) ? key : `${AVATAR_PREFIX}${key}`;
  assertSafeRelativeKey(storageKey);
  if (!storageKey.startsWith(AVATAR_PREFIX) || storageKey === AVATAR_PREFIX) {
    throw invalidAvatarPath();
  }
  return storageKey;
}

/**
 * Absolute path of an avatar inside `mediaRoot/avatars`.
 * Throws when the resolved path would leave that directory. Does not read the file.
 */
export function resolveAvatarFilePath(mediaRoot: string, rawKey: string | undefined): string {
  const storageKey = resolveAvatarStorageKey(rawKey);
  const relative = storageKey.slice(AVATAR_PREFIX.length);
  const avatarRoot = path.resolve(mediaRoot, 'avatars');
  const resolved = resolveContainedPath(avatarRoot, relative);
  if (!resolved) throw invalidAvatarPath();
  return resolved;
}
