/** Cache keys for memory list queries. Keep global and collection scopes separate. */
export const memoriesQueryKeys = {
  global: 'memories:global',
  collection: (collectionId: string) => `memories:collection:${collectionId}` as const,
} as const;

export type MemoriesScope =
  | { kind: 'global' }
  | { kind: 'collection'; collectionId: string };

/** Paged library cache. Starts with the list key so prefix invalidation clears it. */
export function memoryPageCacheKey(scope: MemoriesScope, token: string): string {
  const base = (() => {
    switch (scope.kind) {
      case 'global':
        return `${memoriesQueryKeys.global}:page`;
      case 'collection':
        return `${memoriesQueryKeys.collection(scope.collectionId)}:page`;
      default: {
        const _exhaustive: never = scope;
        return _exhaustive;
      }
    }
  })();
  return token ? `${base}|${token}` : base;
}

export function memoriesQueryKey(scope: MemoriesScope): string {
  switch (scope.kind) {
    case 'global':
      return memoriesQueryKeys.global;
    case 'collection':
      return memoriesQueryKeys.collection(scope.collectionId);
    default: {
      const _exhaustive: never = scope;
      return _exhaustive;
    }
  }
}

/**
 * Keys to drop after a mutation.
 * Collection writes refresh that collection AND the global list.
 * They must not prefix-invalidate other collections (`memories:`).
 */
export function memoryListKeysToInvalidate(scope: MemoriesScope): string[] {
  switch (scope.kind) {
    case 'global':
      return [memoriesQueryKeys.global];
    case 'collection':
      return [memoriesQueryKeys.collection(scope.collectionId), memoriesQueryKeys.global];
    default: {
      const _exhaustive: never = scope;
      return _exhaustive;
    }
  }
}
