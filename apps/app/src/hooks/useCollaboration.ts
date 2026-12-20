'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiClient, authReady } from '@memoryos/api-client';
import { cachedQuery, getCached, invalidateCache } from '@/lib/queryCache';

interface Result<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
  refetch: () => void;
}

function useCachedResource<T>(key: string, fetcher: () => Promise<T>, enabled = true): Result<T> {
  const [data, setData] = useState<T | null>(() => (enabled ? getCached<T>(key) ?? null : null));
  const [loading, setLoading] = useState(!data && enabled);
  const [error, setError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  const refetch = useCallback(() => {
    invalidateCache(key);
    setTick((t) => t + 1);
  }, [key]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const cached = getCached<T>(key);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    authReady.then(() => cachedQuery(key, fetcher)).then((result) => {
      if (!cancelled) {
        setData(result);
        setLoading(false);
        setError(null);
      }
    }).catch((err) => {
      if (!cancelled) {
        setError(err as ApiError);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [key, enabled, tick, fetcher]);

  return { data, loading, error, refetch };
}

export function useCollection(id: string) {
  return useCachedResource(`collection:${id}`, useCallback(() => apiClient.getCollection(id), [id]), !!id);
}

export function useCollectionMembers(id: string) {
  return useCachedResource(`collection:${id}:members`, useCallback(() => apiClient.getCollectionMembers(id), [id]), !!id);
}

export function useCollectionActivity(id: string) {
  return useCachedResource(`collection:${id}:activity`, useCallback(() => apiClient.getCollectionActivity(id), [id]), !!id);
}

export function useCollectionTimeline(id: string, filter: string) {
  return useCachedResource(`collection:${id}:timeline:${filter}`, useCallback(() => apiClient.getCollectionTimeline(id, filter), [id, filter]), !!id);
}

export function useOnThisDay(id: string) {
  return useCachedResource(`collection:${id}:on-this-day`, useCallback(() => apiClient.getOnThisDay(id), [id]), !!id);
}

export function useCollectionInvites(id: string) {
  return useCachedResource(`collection:${id}:invites`, useCallback(() => apiClient.getCollectionInvites(id), [id]), !!id);
}

export function useMemoryPerspectives(id: string) {
  return useCachedResource(`memory:${id}:perspectives`, useCallback(() => apiClient.getMemoryPerspectives(id), [id]), !!id);
}

export function useMemoryQuestions(id: string) {
  return useCachedResource(`memory:${id}:questions`, useCallback(() => apiClient.getMemoryQuestions(id), [id]), !!id);
}

export function useNotifications() {
  return useCachedResource('notifications', useCallback(() => apiClient.getNotifications(), []), true);
}

export function useStoryPerspectives(id: string) {
  return useCachedResource(`story:${id}:perspectives`, useCallback(() => apiClient.getStoryPerspectives(id), [id]), !!id);
}

export { invalidateCache };
