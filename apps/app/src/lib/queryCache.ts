const cache = new Map<string, { data: unknown; at: number }>();
const inflight = new Map<string, Promise<unknown>>();
const listeners = new Set<(key: string) => void>();

/** Lists and detail pages stay fresh for a minute. A return visit in that window skips the network. */
export const CACHE_TTL_MS = 60_000;

export function peekCache<T>(key: string): T | null {
  const hit = cache.get(key);
  return hit ? (hit.data as T) : null;
}

export function getCached<T>(key: string): T | undefined {
  return cache.get(key)?.data as T | undefined;
}

export function cacheAge(key: string): number | null {
  const hit = cache.get(key);
  if (!hit) return null;
  return Date.now() - hit.at;
}

export function isFresh(key: string, ttlMs = CACHE_TTL_MS): boolean {
  if (ttlMs <= 0) return false;
  const age = cacheAge(key);
  return age !== null && age < ttlMs;
}

export function subscribeCache(listener: (key: string) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCache<T>(key: string, data: T) {
  cache.set(key, { data, at: Date.now() });
  listeners.forEach((fn) => fn(key));
}

export interface CacheReadOptions {
  ttlMs?: number;
  /** Ignore a fresh entry and hit the network. Explicit retry and polling use this. */
  force?: boolean;
}

async function loadCached<T>(key: string, fetcher: () => Promise<T>, options: { ttlMs: number; force: boolean }): Promise<T> {
  if (!options.force && isFresh(key, options.ttlMs)) {
    return peekCache<T>(key) as T;
  }

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = fetcher()
    .then((data) => {
      setCache(key, data);
      inflight.delete(key);
      return data;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });

  inflight.set(key, promise);
  return promise;
}

export async function cachedQuery<T>(key: string, fetcher: () => Promise<T>, ttlMs = CACHE_TTL_MS): Promise<T> {
  return loadCached(key, fetcher, { ttlMs, force: false });
}

export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  revalidate: boolean | CacheReadOptions = {},
): Promise<T> {
  if (typeof revalidate === 'boolean') {
    return loadCached(key, fetcher, { ttlMs: CACHE_TTL_MS, force: revalidate });
  }
  return loadCached(key, fetcher, {
    ttlMs: revalidate.ttlMs ?? CACHE_TTL_MS,
    force: revalidate.force ?? false,
  });
}

export function updateCacheWhere(prefix: string, update: (key: string, data: unknown) => unknown) {
  for (const key of Array.from(cache.keys())) {
    if (key !== prefix && !key.startsWith(prefix)) continue;
    const hit = cache.get(key);
    if (!hit) continue;
    const next = update(key, hit.data);
    if (next === hit.data) continue;
    cache.set(key, { data: next, at: Date.now() });
  }
  listeners.forEach((fn) => fn(prefix));
}

export function invalidateCache(prefix?: string) {
  if (!prefix) {
    cache.clear();
    listeners.forEach((fn) => fn('*'));
    return;
  }
  for (const key of Array.from(cache.keys())) {
    if (key === prefix || key.startsWith(prefix)) cache.delete(key);
  }
  listeners.forEach((fn) => fn(prefix));
}
