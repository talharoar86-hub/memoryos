import * as path from 'path';

/** True when `candidate` is a path strictly inside `rootDir` after normalization. */
export function isInsideRoot(rootDir: string, candidate: string): boolean {
  const root = path.resolve(rootDir);
  const target = path.resolve(candidate);
  const relative = path.relative(root, target);
  if (relative === '' || path.isAbsolute(relative)) return false;
  return !relative.split(/[/\\]/).includes('..');
}

/**
 * Resolve `key` against `rootDir` and return the absolute path only when it
 * stays inside that directory. Traversal, absolute keys, and empty keys return null.
 * This function does not read the filesystem.
 */
export function resolveContainedPath(rootDir: string, key: string): string | null {
  if (typeof key !== 'string') return null;
  if (key.length === 0 || key.includes('\0') || key.includes(':')) return null;

  const normalized = key.replace(/\\/g, '/');
  if (normalized.startsWith('/') || path.posix.isAbsolute(normalized) || path.win32.isAbsolute(key)) {
    return null;
  }

  const segments = normalized.split('/');
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    return null;
  }

  const root = path.resolve(rootDir);
  const resolved = path.resolve(root, ...segments);
  if (!isInsideRoot(root, resolved)) return null;
  return resolved;
}
