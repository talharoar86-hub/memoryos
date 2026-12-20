'use client';

import { useSearchParams } from 'next/navigation';

/**
 * Context-aware back navigation helpers.
 *
 * Detail pages (memory / story / wrapped) can be entered from multiple
 * contexts (a global list, a specific collection, Home, etc). Back must
 * return to the ORIGINATING context, not a single hardcoded route.
 *
 * We carry the origin as an internal `returnTo` path in the query string.
 * `returnTo` is ALWAYS validated against an internal allow-list before use —
 * we never trust an arbitrary redirect target.
 */

// Route prefixes we allow as internal return targets.
const ALLOWED_PREFIXES = [
  '/home',
  '/collections',
  '/collection/',
  '/memories',
  '/stories',
  '/wrapped',
  '/studio',
  '/notifications',
];

function matchesPrefix(path: string, prefix: string): boolean {
  if (path === prefix) return true;
  if (prefix.endsWith('/')) return path.startsWith(prefix);
  if (!path.startsWith(prefix)) return false;
  const rest = path.slice(prefix.length);
  return rest.startsWith('/') || rest.startsWith('?');
}

/**
 * True only for safe, internal, same-origin paths. Rejects absolute URLs,
 * protocol-relative (`//evil.com`), backslashes and control characters.
 */
export function isSafeInternalPath(path: string | null | undefined): path is string {
  if (!path || typeof path !== 'string') return false;
  if (!path.startsWith('/')) return false; // must be an internal absolute path
  if (path.startsWith('//')) return false; // protocol-relative -> external
  if (path.includes('://')) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\\]/.test(path)) return false;
  return ALLOWED_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
}

/** Returns a validated internal path, or `fallback` when invalid/absent. */
export function safeReturnTo(raw: string | null | undefined, fallback: string): string {
  return isSafeInternalPath(raw) ? raw : fallback;
}

/**
 * Reads and validates the `returnTo` query param for the current route,
 * falling back to `fallback` (e.g. the global list) when absent or unsafe.
 */
export function useReturnTo(fallback: string): string {
  const searchParams = useSearchParams();
  const raw = searchParams?.get('returnTo') ?? null;
  return safeReturnTo(raw, fallback);
}

/** Appends a validated `returnTo` to an internal href. */
export function withReturnTo(href: string, returnTo: string): string {
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}returnTo=${encodeURIComponent(returnTo)}`;
}
