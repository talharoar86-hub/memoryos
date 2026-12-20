'use client';

import { useRouter } from 'next/navigation';
import type { Memory } from '@memoryos/api-client';
import { useCollectionWrapped } from '@/hooks/useData';
import { MemorySheet } from './MemorySheet';
import { USE_IN_WRAPPED, wrappedDestination } from './wrappedAction';

export function AddToWrappedSheet({ memory, onClose }: { memory: Memory; onClose: () => void }) {
  const router = useRouter();
  const collectionId = memory.relationshipId || '';
  const { data, loading, error, refetch } = useCollectionWrapped(collectionId);
  const items = data || [];
  const destination = wrappedDestination(collectionId, items.map((item) => item.id));

  function openWrapped(href: string) {
    onClose();
    router.push(href);
  }

  return (
    <MemorySheet title={USE_IN_WRAPPED.action} onClose={onClose}>
      <p className="mdx-sheet-note">{USE_IN_WRAPPED.explanation}</p>
      {!collectionId && <p className="mdx-sheet-note">{USE_IN_WRAPPED.noCollection}</p>}
      {loading && collectionId && <p className="mdx-sheet-note" aria-busy="true">Looking for Wrapped…</p>}
      {error && (
        <p className="mdx-sheet-note">
          Wrapped could not be loaded.{' '}
          <button type="button" className="mdx-link-btn" onClick={() => refetch()}>Retry</button>
        </p>
      )}
      {collectionId && !loading && !error && items.length === 0 && (
        <p className="mdx-sheet-note">{USE_IN_WRAPPED.empty}</p>
      )}
      {items.length > 1 && (
        <div className="mdx-sheet-list">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="mdx-sheet-item"
              onClick={() => openWrapped(`/collection/${collectionId}/wrapped/${item.id}`)}
            >
              {item.title || 'Wrapped'}
              <small>Open</small>
            </button>
          ))}
        </div>
      )}
      {destination && items.length > 0 && (
        <button type="button" className="btn btn-secondary" onClick={() => openWrapped(destination)}>
          Open Wrapped
        </button>
      )}
    </MemorySheet>
  );
}
