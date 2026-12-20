'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ApiError,
  Memory,
  MemoryCollection,
  RelatedMessage,
  Story,
  Chapter,
  WrappedStatusResponse,
  StudioTemplate,
  StudioTheme,
  StudioCreation,
  StudioGenerationJob,
  MemoryCandidate,
  ImportStatusResponse,
  StoryGenerateResponse,
  WrappedGenerateResponse,
  WrappedLibraryItem,
  WrappedCollectionOption,
  Relationship,
  ChatParticipant,
  ImportParticipantsResponse,
  ParticipantPatch,
  CurrentUser,
  UserPreferences,
  CollectionSettings,
  CollectionSettingsResponse,
  AccountDeletionImpact,
  AccountDeletionResult,
  CollectionDeletionImpact,
  CollectionDeletionResult,
  CollectionHeader,
  AppNotification,
  apiClient,
  authReady,
} from '@memoryos/api-client';
import { CACHE_TTL_MS, cachedFetch, isFresh, peekCache, setCache, invalidateCache, subscribeCache } from '@/lib/queryCache';
import { memoriesQueryKeys } from '@/lib/memoryQueryKeys';

interface UseDataResult<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
  refetch: () => void;
}

export function useMemories(refetchInterval?: number) {
  const result = useCachedResource(memoriesQueryKeys.global, useCallback(() => apiClient.getMemories(), []));
  return result;
}

export function useMemory(id: string, refetchInterval?: number) {
  return useDetail(`memory:${id}`, useCallback(() => apiClient.getMemory(id), [id]), !!id, refetchInterval);
}

export function useMemoryCollections(refetchInterval?: number) {
  return useCachedResource<{ data: MemoryCollection[]; meta: { total: number } }>(
    'memory-imports:global',
    useCallback(() => apiClient.getMemoryCollections(), []),
  );
}

export function useMemoryCollection(id: string, refetchInterval?: number) {
  return useCachedResource<{ data: Memory[]; meta: { total: number } }>(
    `memory-imports:${id}`,
    useCallback(() => apiClient.getMemoryCollection(id), [id]),
    !!id,
  );
}

export function useMemoryRelatedMessages(id: string, refetchInterval?: number, enabled = true, limit = 20) {
  return useDetail(
    `memory:${id}:related:${limit}`,
    useCallback(() => apiClient.getMemoryRelatedMessages(id, { limit }), [id, limit]),
    !!id && enabled,
    refetchInterval,
  );
}

export function useUpdateMemoryFavorite() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const update = useCallback(async (id: string, isFavorite: boolean): Promise<Memory | null> => {
    setLoading(true);
    setError(null);
    try {
      const updated = await apiClient.updateMemoryFavorite(id, isFavorite);
      const existing = peekCache<Memory>(`memory:${id}`);
      setCache(`memory:${id}`, existing ? { ...existing, ...updated } : updated);
      return updated;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { update, loading, error };
}

export function useDeleteMemory() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const remove = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await apiClient.deleteMemory(id);
      invalidateCache(`memory:${id}`);
      return true;
    } catch (err) {
      setError(err as ApiError);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { remove, loading, error };
}

export function useStories(refetchInterval?: number) {
  return useCachedResource('stories:global', useCallback(() => apiClient.getStories(), []));
}

export function useStory(id: string, refetchInterval?: number) {
  return useDetail(`story:${id}`, useCallback(() => apiClient.getStory(id), [id]), !!id, refetchInterval);
}

export function useStoryChapters(id: string, refetchInterval?: number) {
  return useDetail(
    `story:${id}:chapters`,
    useCallback(() => apiClient.getStoryChapters(id), [id]),
    !!id,
    refetchInterval,
  );
}

export function useStoryMedia(id: string, refetchInterval?: number) {
  return useDetail(
    `story:${id}:media`,
    useCallback(() => apiClient.getStoryMedia(id), [id]),
    !!id,
    refetchInterval,
  );
}

export function useStorySourceMemories(id: string, refetchInterval?: number) {
  return useDetail(
    `story:${id}:sources`,
    useCallback(() => apiClient.getStorySourceMemories(id), [id]),
    !!id,
    refetchInterval,
  );
}

// Story Collaboration — scoped to a single story. Distinct from memory perspectives.
export function useStoryContributions(id: string, includeHidden = false) {
  return useCachedResource(
    includeHidden ? `story-contributions:${id}:hidden` : `story-contributions:${id}`,
    useCallback(() => apiClient.getStoryContributions(id, includeHidden).then((r) => r.data), [id, includeHidden]),
    !!id,
  );
}

export function useWrapped(refetchInterval?: number) {
  return useDetail('wrapped:status', useCallback(() => apiClient.getWrapped(), []), true, refetchInterval);
}
export function useWrappedLibrary(refetchInterval?: number) {
  return useCachedResource('wrapped:global', useCallback(() => apiClient.getWrappedLibrary().then((r) => r.data), []));
}

export function useWrappedCollections(relationshipId: string, refetchInterval?: number) {
  const shouldFetch = !!relationshipId;
  return useCachedResource<WrappedCollectionOption[]>(
    `wrapped-imports:collection:${relationshipId}`,
    useCallback(() => {
      if (!shouldFetch) return Promise.resolve([]);
      return apiClient.getWrappedCollections(relationshipId).then((r) => r.data);
    }, [relationshipId, shouldFetch]),
    shouldFetch,
  );
}

export function useWrappedById(id: string, refetchInterval?: number) {
  return useDetail(`wrapped:${id}`, useCallback(() => apiClient.getWrappedById(id), [id]), !!id, refetchInterval);
}

export function useWrappedSlides(id: string, refetchInterval?: number) {
  return useDetail(
    `wrapped:${id}:slides`,
    useCallback(() => apiClient.getWrappedSlides(id), [id]),
    !!id,
    refetchInterval,
  );
}

export function useStudioTemplates(params?: {
  category?: string;
  type?: string;
  premium?: boolean;
  free?: boolean;
  theme?: string;
  search?: string;
  sort?: string;
  sortDir?: string;
  page?: number;
  limit?: number;
}, refetchInterval?: number) {
  return useCachedResource<StudioTemplate[]>(
    `studio:templates:${JSON.stringify(params || {})}`,
    useCallback(() => apiClient.getStudioTemplates(params).then((r) => r.data), [JSON.stringify(params)]),
  );
}

export function useStudioTemplate(id: string, refetchInterval?: number) {
  return useDetail(`studio:template:${id}`, useCallback(() => apiClient.getStudioTemplate(id), [id]), !!id, refetchInterval);
}

export function useStudioThemes(refetchInterval?: number) {
  return useCachedResource<StudioTheme[]>(
    'studio:themes',
    useCallback(() => apiClient.getStudioThemes().then((r) => r.data), []),
  );
}

export function useStudioCreations(params?: {
  status?: string;
  relationshipId?: string;
}, refetchInterval?: number) {
  return useCachedResource<StudioCreation[]>(
    `studio:creations:${JSON.stringify(params || {})}`,
    useCallback(() => apiClient.getStudioCreations(params).then((r) => r.data), [JSON.stringify(params)]),
  );
}

export function useStudioCreation(id: string, refetchInterval?: number) {
  const shouldFetch = id.length > 0;
  return useDetail(`studio:creation:${id}`, useCallback(() => apiClient.getStudioCreation(id), [id]), shouldFetch, refetchInterval);
}

export function useStudioJob(id: string, refetchInterval?: number) {
  const shouldFetch = id.length > 0;
  return useDetail(`studio:job:${id}`, useCallback(() => apiClient.getStudioJob(id), [id]), shouldFetch, refetchInterval);
}

export function useGenerateStudio() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const generate = useCallback(async (data: {
    templateId: string;
    themeId?: string | null;
    sourceType: 'MEMORY' | 'STORY' | 'WRAPPED' | 'MANUAL';
    sourceId: string;
  }): Promise<{ creation: StudioCreation; job: { id: string; creationId: string; status: string } } | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.generateStudioCreation(data);
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useRelationships(refetchInterval?: number) {
  return useCachedResource('collections:relationships', useCallback(() => apiClient.getRelationships(), []));
}

export function useImport(id: string, refetchInterval?: number) {
  return useDetail(`import:${id}`, useCallback(() => apiClient.getImport(id), [id]), !!id, refetchInterval);
}

export function useImportParticipants(
  importId: string,
  refetchInterval?: number
): UseDataResult<ImportParticipantsResponse> {
  return useDetail(
    `import:${importId}:participants`,
    useCallback(
      () =>
        importId
          ? apiClient.getImportParticipants(importId)
          : Promise.resolve({ data: [], meta: { total: 0 } }),
      [importId],
    ),
    !!importId,
    refetchInterval,
  );
}

export function useUpdateParticipant() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const update = useCallback(
    async (importId: string, participantId: string, data: ParticipantPatch): Promise<ChatParticipant | null> => {
      setLoading(true);
      setError(null);
      try {
        return await apiClient.updateParticipant(importId, participantId, data);
      } catch (err) {
        setError(err as ApiError);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { update, loading, error };
}

export function useRefreshImportNames() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const refresh = useCallback(
    async (importId: string): Promise<{ refreshed: number } | null> => {
      setLoading(true);
      setError(null);
      try {
        return await apiClient.refreshImportNames(importId);
      } catch (err) {
        setError(err as ApiError);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { refresh, loading, error };
}

export function useImportStatus(id: string, refetchInterval?: number) {
  return useDetail(`import:${id}:status`, useCallback(() => apiClient.getImportStatus(id), [id]), !!id, refetchInterval);
}

export function useMemoryCandidates(params?: { relationshipId?: string; importId?: string; status?: string }, refetchInterval?: number) {
  return useDetail(
    `candidates:${JSON.stringify(params || {})}`,
    useCallback(
      () => params
        ? apiClient.getMemoryCandidates(params)
        : Promise.resolve({ data: [], meta: { total: 0 } }),
      [JSON.stringify(params)],
    ),
    true,
    refetchInterval,
  );
}

export function useMemoryCandidate(id: string, refetchInterval?: number) {
  return useDetail(`candidate:${id}`, useCallback(() => apiClient.getMemoryCandidate(id), [id]), !!id, refetchInterval);
}

export function useKeepMemoryCandidate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const keep = useCallback(async (id: string): Promise<MemoryCandidate | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.keepMemoryCandidate(id);
      invalidateCache('memories:');
      invalidateCache('home');
      invalidateCache('collection:');
      invalidateCache('activity:');
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { keep, loading, error };
}

export function useDeleteMemoryCandidate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const remove = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await apiClient.deleteMemoryCandidate(id);
      return true;
    } catch (err) {
      setError(err as ApiError);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { remove, loading, error };
}

export function useHideMemoryCandidate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const hide = useCallback(async (id: string): Promise<MemoryCandidate | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.hideMemoryCandidate(id);
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { hide, loading, error };
}

export function useKeepAllMemoryCandidates() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const keepAll = useCallback(async (params: { importId: string; relationshipId?: string }): Promise<{ kept: number; total: number; errors?: string[] } | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.keepAllMemoryCandidates(params);
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { keepAll, loading, error };
}

export function useGenerateStory() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const generate = useCallback(async (relationshipId: string, sourceImportId?: string | null, title?: string): Promise<StoryGenerateResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.generateStory(relationshipId, sourceImportId ?? null, title);
      invalidateCache('stories:');
      invalidateCache('home');
      invalidateCache(`collection:${relationshipId}`);
      return result;
    } catch (err) {
      setError(err as ApiError);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useGenerateWrapped() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const generate = useCallback(async (relationshipId: string, sourceImportId: string): Promise<WrappedGenerateResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.generateWrapped(relationshipId, sourceImportId);
      invalidateCache('wrapped:');
      invalidateCache('home');
      invalidateCache(`collection:${relationshipId}`);
      return result;
    } catch (err) {
      setError(err as ApiError);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { generate, loading, error };
}

export function useDeleteWrapped() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const remove = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await apiClient.deleteWrapped(id);
      return true;
    } catch (err) {
      setError(err as ApiError);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { remove, loading, error };
}

export function useCreateImport() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const create = useCallback(async (relationshipId: string, file: File): Promise<{ importId: string; jobId: string; status: string } | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.createImport(relationshipId, file);
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { create, loading, error };
}

export function useCachedResource<T>(
  key: string,
  fetcher: () => Promise<T>,
  enabled = true,
  options?: { ttlMs?: number; refetchInterval?: number },
) {
  const refetchInterval = options?.refetchInterval;
  const ttlMs = refetchInterval && refetchInterval > 0 ? 0 : (options?.ttlMs ?? CACHE_TTL_MS);
  const [seenKey, setSeenKey] = useState(key);
  const [data, setData] = useState<T | null>(() => (enabled ? peekCache<T>(key) : null));
  const [loading, setLoading] = useState(() => enabled && !peekCache<T>(key));
  const [error, setError] = useState<ApiError | null>(null);
  const [refreshError, setRefreshError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  const refetch = useCallback(() => setTick((t) => t + 1), []);

  if (seenKey !== key) {
    const next = enabled ? peekCache<T>(key) : null;
    setSeenKey(key);
    setData(next);
    setLoading(enabled && !next);
    setError(null);
    setRefreshError(null);
  }

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const cached = peekCache<T>(key);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    const force = tick > 0 || !isFresh(key, ttlMs);
    if (!force) return;

    authReady
      .then(() => cachedFetch(key, fetcher, { ttlMs, force: tick > 0 }))
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
          setError(null);
          setRefreshError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const stillCached = peekCache<T>(key);
        if (stillCached) {
          setData(stillCached);
          setLoading(false);
          setRefreshError(err as ApiError);
        } else {
          setError(err as ApiError);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, fetcher, enabled, tick, ttlMs]);

  useEffect(() => {
    if (!enabled || !refetchInterval || refetchInterval <= 0) return;
    if (error && (error.status === 401 || error.status === 403)) return;
    const interval = setInterval(() => refetch(), refetchInterval);
    return () => clearInterval(interval);
  }, [enabled, refetchInterval, refetch, error]);

  useEffect(() => {
    if (!enabled) return undefined;
    const unsubscribe = subscribeCache((changed) => {
      if (changed !== key && changed !== '*') return;
      const next = peekCache<T>(key);
      if (next == null) return;
      setData(next);
      setLoading(false);
    });
    return () => {
      unsubscribe();
    };
  }, [key, enabled]);

  return { data, loading, error, refreshError, refetch };
}

/** Refetch while the tab is open, and once when the user comes back to it. */
export function useRefreshWhileVisible(refetch: () => void, intervalMs: number) {
  useEffect(() => {
    if (!intervalMs) return;
    let timer = 0;
    const arm = () => {
      window.clearInterval(timer);
      if (document.visibilityState !== 'visible') return;
      timer = window.setInterval(() => {
        if (document.visibilityState === 'visible') refetch();
      }, intervalMs);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refetch();
    };
    arm();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refetch, intervalMs]);
}

function useDetail<T>(key: string, fetcher: () => Promise<T>, enabled = true, refetchInterval?: number) {
  return useCachedResource(key, fetcher, enabled, { refetchInterval });
}

export function useHomeDashboard() {
  return useCachedResource('home', useCallback(() => apiClient.getHomeDashboard(), []));
}

export function useCollections(enabled = true) {
  return useCachedResource('collections:list', useCallback(() => apiClient.getCollections().then((r) => r.data), []), enabled);
}

export function useCollectionMemories(collectionId: string) {
  return useCachedResource(
    memoriesQueryKeys.collection(collectionId),
    useCallback(() => apiClient.getMemories({ relationshipId: collectionId }), [collectionId]),
    !!collectionId,
  );
}

export function useScopedMemoryPage(collectionId: string) {
  return useCachedResource(
    collectionId ? `memory-detail-related:${collectionId}` : 'memory-detail-related:skip',
    useCallback(
      () => apiClient.getMemoryPage({ relationshipId: collectionId, limit: 24 }),
      [collectionId],
    ),
    !!collectionId,
  );
}

export function useCollectionStories(collectionId: string) {
  return useCachedResource(
    `stories:collection:${collectionId}`,
    useCallback(() => apiClient.getStories({ relationshipId: collectionId }), [collectionId]),
    !!collectionId,
  );
}

export function useArchivedCollectionStories(collectionId: string) {
  return useCachedResource(
    `stories:collection:${collectionId}:archived`,
    useCallback(() => apiClient.getStories({ relationshipId: collectionId, publication: 'archived' }), [collectionId]),
    !!collectionId,
  );
}

export function useCollectionWrapped(collectionId: string) {
  return useCachedResource(
    `wrapped:collection:${collectionId}`,
    useCallback(() => apiClient.getWrappedLibrary({ relationshipId: collectionId }).then((r) => r.data), [collectionId]),
    !!collectionId,
  );
}

export function useCollection(id: string) {
  return useCachedResource(`collection:${id}`, useCallback(() => apiClient.getCollection(id), [id]), !!id);
}

export function useCollectionHeader(id: string) {
  const headerKey = `collection:${id}:header`;
  const result = useCachedResource(
    headerKey,
    useCallback(() => apiClient.getCollectionHeader(id), [id]),
    !!id,
  );

  useEffect(() => {
    if (!id) return;
    const unsubscribe = subscribeCache((key) => {
      const relevant = key === '*' || key === `collection:${id}` || key === headerKey;
      if (relevant && !peekCache<CollectionHeader>(headerKey)) result.refetch();
    });
    return () => {
      unsubscribe();
    };
  }, [headerKey, id, result.refetch]);

  return result;
}

export function useCollectionSettings(id: string) {
  return useCachedResource(`collection:${id}:settings`, useCallback(() => apiClient.getCollectionSettings(id), [id]), !!id);
}

export function useUpdateCollectionSettings(id: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const update = useCallback(async (data: {
    title?: string;
    description?: string | null;
    anniversaryDate?: string | null;
    coverImageUrl?: string | null;
    settings?: Partial<CollectionSettings>;
  }): Promise<CollectionSettingsResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const updated = await apiClient.updateCollectionSettings(id, data);
      invalidateCache(`collection:${id}`);
      invalidateCache(`collection:${id}:settings`);
      invalidateCache('collections:list');
      invalidateCache('home');
      return updated;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, [id]);

  return { update, loading, error };
}

export function useCollectionMembers(id: string) {
  return useCachedResource(`members:collection:${id}`, useCallback(() => apiClient.getCollectionMembers(id), [id]), !!id);
}

export function useCollectionActivity(id: string) {
  return useCachedResource(`activity:collection:${id}`, useCallback(() => apiClient.getCollectionActivity(id), [id]), !!id);
}

export function useCollectionTimeline(id: string, filter: string) {
  return useCachedResource(`timeline:collection:${id}:${filter}`, useCallback(() => apiClient.getCollectionTimeline(id, filter), [id, filter]), !!id);
}

export function useOnThisDay(id: string) {
  return useCachedResource(`on-this-day:collection:${id}`, useCallback(() => apiClient.getOnThisDay(id), [id]), !!id);
}

export function useMemoryPerspectives(id: string) {
  return useCachedResource(`perspectives:${id}`, useCallback(() => apiClient.getMemoryPerspectives(id), [id]));
}

export function useMemoryQuestions(id: string) {
  return useCachedResource(`questions:${id}`, useCallback(() => apiClient.getMemoryQuestions(id), [id]));
}

export function useStoryPerspectives(id: string) {
  return useCachedResource(`story-perspectives:${id}`, useCallback(() => apiClient.getStoryPerspectives(id), [id]));
}

export function useNotifications() {
  return useCachedResource<{ unreadCount: number; data: AppNotification[]; meta: { total: number } }>(
    'notifications',
    useCallback(() => apiClient.getNotifications(), []),
  );
}

export function useInvitePreview(token: string) {
  return useCachedResource(`invite:${token}`, useCallback(() => apiClient.getInvitePreview(token), [token]));
}

export function useCurrentUser() {
  return useCachedResource<CurrentUser>('user:me', useCallback(() => apiClient.getMe(), []));
}

export function useUpdateProfile() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const update = useCallback(async (data: {
    name?: string;
    bio?: string | null;
    avatarUrl?: string | null;
    preferences?: Partial<UserPreferences>;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const updated = await apiClient.updateProfile(data);
      invalidateCache('user:me');
      invalidateCache('home');
      return updated;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { update, loading, error };
}

// ── Danger Zone hooks (destructive flows) ──────────────────────────────────

/** Real impact preview for the account-deletion warning screen. */
export function useAccountDeletionImpact(enabled = true) {
  return useCachedResource<AccountDeletionImpact>(
    'deletion-impact:account',
    useCallback(() => apiClient.getAccountDeletionImpact(), []),
    enabled,
  );
}

/**
 * Deletes the current account and every related record.
 *
 * The cache is cleared on success so no stale collection/memory data survives
 * the deletion; session termination and redirect are handled by the caller.
 */
export function useDeleteAccount() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const remove = useCallback(async (confirmation: string): Promise<AccountDeletionResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.deleteAccount(confirmation);
      invalidateCache();
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { remove, loading, error };
}

/** Real impact preview for the collection Danger Zone. */
export function useCollectionDeletionImpact(collectionId: string, enabled = true) {
  return useCachedResource<CollectionDeletionImpact>(
    `deletion-impact:collection:${collectionId}`,
    useCallback(() => apiClient.getCollectionDeletionImpact(collectionId), [collectionId]),
    !!collectionId && enabled,
  );
}

export function useDeleteCollection(collectionId: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const remove = useCallback(async (confirmation: string): Promise<CollectionDeletionResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.deleteCollection(collectionId, confirmation);
      invalidateCache('collections:list');
      invalidateCache('home');
      invalidateCache(`collection:${collectionId}`);
      invalidateCache(`members:collection:${collectionId}`);
      invalidateCache(`deletion-impact:collection:${collectionId}`);
      return result;
    } catch (err) {
      setError(err as ApiError);
      return null;
    } finally {
      setLoading(false);
    }
  }, [collectionId]);

  return { remove, loading, error };
}

export { invalidateCache };


