'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  Memory,
  MemoryListParams,
  MemoryListPage,
  apiClient,
  authReady,
} from '@memoryos/api-client';
import { CACHE_TTL_MS, cachedFetch, isFresh, peekCache, setCache, subscribeCache } from '@/lib/queryCache';
import { memoryPageCacheKey, type MemoriesScope } from '@/lib/memoryQueryKeys';
import { currentListEpoch, memoryLeftViewAfter } from '@/lib/memoryListCache';

const PAGE_SIZE = 24;

export interface MemoryLibraryQuery {
  relationshipId?: string;
  q?: string;
  type?: MemoryListParams['type'];
  source?: MemoryListParams['source'];
  media?: MemoryListParams['media'];
  privacy?: MemoryListParams['privacy'];
  year?: string;
  sort?: MemoryListParams['sort'];
  member?: string;
  archive?: MemoryListParams['archive'];
  emotion?: string;
  tag?: string;
}

function libraryToken(query: MemoryLibraryQuery): string {
  const parts: Array<[string, string | undefined]> = [
    ['relationship', query.relationshipId],
    ['q', query.q],
    ['type', query.type],
    ['source', query.source],
    ['media', query.media],
    ['privacy', query.privacy],
    ['year', query.year],
    ['sort', query.sort && query.sort !== 'NEWEST' ? query.sort : undefined],
    ['member', query.member],
    ['archive', query.archive],
    ['emotion', query.emotion],
    ['tag', query.tag],
  ];
  return parts
    .filter((entry): entry is [string, string] => Boolean(entry[1] && entry[1] !== 'ALL'))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
}

function scopeFor(query: MemoryLibraryQuery, collectionId?: string): MemoriesScope {
  if (collectionId) return { kind: 'collection', collectionId };
  return { kind: 'global' };
}

export function useMemoryLibrary(query: MemoryLibraryQuery, options?: { collectionId?: string; enabled?: boolean }) {
  const enabled = options?.enabled !== false;
  const collectionId = options?.collectionId;
  const token = libraryToken(collectionId ? { ...query, relationshipId: undefined } : query);
  const cacheKey = memoryPageCacheKey(scopeFor(query, collectionId), token);
  const paramsRef = useRef<MemoryListParams>({});
  paramsRef.current = {
    relationshipId: collectionId || query.relationshipId,
    q: query.q,
    type: query.type,
    source: query.source,
    media: query.media,
    privacy: query.privacy,
    year: query.year,
    sort: query.sort,
    member: query.member,
    archive: query.archive,
    emotion: query.emotion,
    tag: query.tag,
    limit: PAGE_SIZE,
  };

  const keyRef = useRef(cacheKey);
  keyRef.current = cacheKey;
  const genRef = useRef(0);
  const cursorRef = useRef<string | null>(null);
  const loadingMoreRef = useRef(false);
  const appendedRef = useRef(false);

  const [pages, setPages] = useState<Memory[][]>([]);
  const [total, setTotal] = useState(0);
  const [years, setYears] = useState<number[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [refreshError, setRefreshError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) return;
    const gen = ++genRef.current;
    loadingMoreRef.current = false;
    appendedRef.current = false;
    const cached = peekCache<MemoryListPage>(cacheKey);
    const viewingArchived = paramsRef.current.archive === 'ARCHIVED';
    if (cached?.data && cached.meta) {
      const data = cached.data.filter((memory) => !memoryLeftViewAfter(memory.id, viewingArchived, 0));
      setPages([data]);
      setTotal(Math.max(0, cached.meta.total - (cached.data.length - data.length)));
      setYears(cached.meta.years || []);
      cursorRef.current = cached.meta.nextCursor;
      setHasMore(Boolean(cached.meta.nextCursor));
      setReady(true);
      setLoading(false);
      setError(null);
    } else {
      setPages([]);
      setTotal(0);
      setYears([]);
      cursorRef.current = null;
      setHasMore(false);
      setReady(false);
      setLoading(true);
      setError(null);
    }
    setRefreshError(null);

    if (tick === 0 && isFresh(cacheKey, CACHE_TTL_MS)) return;

    let cancelled = false;
    const startedEpoch = currentListEpoch();
    authReady
      .then(() => cachedFetch(
        cacheKey,
        () => apiClient.getMemoryPage({ ...paramsRef.current, cursor: undefined }),
        { force: tick > 0 },
      ))
      .then((page) => {
        if (cancelled || genRef.current !== gen) return;
        const viewingArchived = paramsRef.current.archive === 'ARCHIVED';
        const data = page.data.filter((memory) => !memoryLeftViewAfter(memory.id, viewingArchived, startedEpoch));
        const removed = page.data.length - data.length;
        const nextPage = removed === 0 ? page : {
          ...page,
          data,
          meta: { ...page.meta, total: Math.max(0, page.meta.total - removed) },
        };
        if (removed > 0) setCache(cacheKey, nextPage);
        setTotal(nextPage.meta.total);
        setYears(nextPage.meta.years || []);
        if (!appendedRef.current) {
          setPages([nextPage.data]);
          cursorRef.current = nextPage.meta.nextCursor;
          setHasMore(Boolean(nextPage.meta.nextCursor));
        }
        setReady(true);
        setLoading(false);
        setError(null);
        setRefreshError(null);
      })
      .catch((err) => {
        if (cancelled || genRef.current !== gen) return;
        const stillCached = peekCache<MemoryListPage>(cacheKey);
        if (stillCached?.data) {
        const viewingArchived = paramsRef.current.archive === 'ARCHIVED';
        const data = stillCached.data.filter((memory) => !memoryLeftViewAfter(memory.id, viewingArchived, 0));
        setPages([data]);
        setTotal(Math.max(0, stillCached.meta.total - (stillCached.data.length - data.length)));
          setYears(stillCached.meta.years || []);
          cursorRef.current = stillCached.meta.nextCursor;
          setHasMore(Boolean(stillCached.meta.nextCursor));
          setReady(true);
          setLoading(false);
          setRefreshError(err as ApiError);
          return;
        }
        setError(err as ApiError);
        setReady(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, enabled, tick]);

  useEffect(() => {
    const unsubscribe = subscribeCache(() => {
      const viewingArchived = paramsRef.current.archive === 'ARCHIVED';
      setPages((prev) => {
        let removed = 0;
        const next = prev.map((page) => {
          const filtered = page.filter((memory) => !memoryLeftViewAfter(memory.id, viewingArchived, 0));
          removed += page.length - filtered.length;
          return filtered;
        });
        return removed === 0 ? prev : next;
      });
    });
    return () => {
      unsubscribe();
    };
  }, [cacheKey]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current) return;
    const cursor = cursorRef.current;
    if (!cursor) return;
    const gen = genRef.current;
    appendedRef.current = true;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const page = await apiClient.getMemoryPage({ ...paramsRef.current, cursor });
      if (genRef.current !== gen) return;
      setPages((prev) => [...prev, page.data]);
      cursorRef.current = page.meta.nextCursor;
      setHasMore(Boolean(page.meta.nextCursor));
      setTotal(page.meta.total);
      setRefreshError(null);
    } catch (err) {
      if (genRef.current === gen) setRefreshError(err as ApiError);
    } finally {
      loadingMoreRef.current = false;
      if (genRef.current === gen) setLoadingMore(false);
    }
  }, []);

  const patchMemory = useCallback((id: string, partial: Partial<Memory>) => {
    setPages((prev) => prev.map((page) => page.map((memory) => (memory.id === id ? { ...memory, ...partial } : memory))));
    const cached = peekCache<MemoryListPage>(keyRef.current);
    if (cached?.data) {
      setCache(keyRef.current, {
        ...cached,
        data: cached.data.map((memory) => (memory.id === id ? { ...memory, ...partial } : memory)),
      });
    }
  }, []);

  const removeMemory = useCallback((id: string) => {
    setPages((prev) => prev.map((page) => page.filter((memory) => memory.id !== id)));
    setTotal((value) => Math.max(0, value - 1));
    const cached = peekCache<MemoryListPage>(keyRef.current);
    if (cached?.data) {
      setCache(keyRef.current, {
        ...cached,
        data: cached.data.filter((memory) => memory.id !== id),
        meta: { ...cached.meta, total: Math.max(0, cached.meta.total - 1) },
      });
    }
  }, []);

  const memories = pages.flat();

  return {
    memories,
    total,
    years,
    hasMore,
    ready,
    loading,
    loadingMore,
    error,
    refreshError,
    refetch,
    loadMore,
    patchMemory,
    removeMemory,
  };
}
