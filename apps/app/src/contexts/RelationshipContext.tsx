'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { apiClient, Relationship, authReady } from '@memoryos/api-client';
import { cachedFetch, peekCache, invalidateCache } from '@/lib/queryCache';

const RELATIONSHIPS_KEY = 'collections:relationships';

interface RelationshipContextValue {
  relationship: Relationship | null;
  relationships: Relationship[];
  ready: boolean;
  error: Error | null;
  refetch: () => void;
}

const RelationshipContext = createContext<RelationshipContextValue | null>(null);

export function RelationshipProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const [relationships, setRelationships] = useState<Relationship[]>(() => peekCache<Relationship[]>(RELATIONSHIPS_KEY) || []);
  const [ready, setReady] = useState(() => !!peekCache<Relationship[]>(RELATIONSHIPS_KEY));
  const [error, setError] = useState<Error | null>(null);

  const fetchRelationships = useCallback(async () => {
    try {
      await authReady;
      const next = await cachedFetch(RELATIONSHIPS_KEY, () => apiClient.getRelationships());
      setRelationships(next);
      setError(null);
    } catch (err) {
      if (!peekCache<Relationship[]>(RELATIONSHIPS_KEY)) {
        setError(err as Error);
      }
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }
    void fetchRelationships();
  }, [enabled, fetchRelationships]);

  const refetch = useCallback(() => {
    invalidateCache(RELATIONSHIPS_KEY);
    invalidateCache('collections:list');
    invalidateCache('home');
    void fetchRelationships();
  }, [fetchRelationships]);

  return (
    <RelationshipContext.Provider
      value={{
        relationship: relationships[0] || null,
        relationships,
        ready,
        error,
        refetch,
      }}
    >
      {children}
    </RelationshipContext.Provider>
  );
}

export function useRelationship() {
  const context = useContext(RelationshipContext);
  if (!context) {
    throw new Error('useRelationship must be used within a RelationshipProvider');
  }
  return context;
}
