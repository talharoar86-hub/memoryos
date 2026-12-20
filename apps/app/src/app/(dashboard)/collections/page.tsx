'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCollections } from '@/hooks/useData';
import { useCreateFlow } from '@/components/CreateFlow';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { CollectionCard } from '@/components/CollectionCard';
import { HomeEmptyIllustration } from '@/components/empty-states/HomeEmptyIllustration';
import { CategoryMark } from '@/components/collection/CategoryMark';
import { COLLECTION_CATEGORIES, type CollectionCategoryId, isCollectionCategory } from '@/lib/collectionCategory';

type FilterId = 'all' | CollectionCategoryId;

function CategoryRail({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({
      left: el.scrollLeft > 4,
      right: max - el.scrollLeft > 4,
    });
  }, []);

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el) return;
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer.disconnect();
    };
  }, [update, children]);

  function move(direction: -1 | 1) {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(160, Math.round(el.clientWidth * 0.72)), behavior: 'smooth' });
  }

  return (
    <div className="clib-rail">
      {edges.left && (
        <button type="button" className="clib-rail-arrow clib-rail-arrow-left" onClick={() => move(-1)} aria-label="Previous categories">
          <span aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </span>
        </button>
      )}
      <div ref={scroller} className="clib-filters" role="tablist" aria-label="Collection categories">
        {children}
      </div>
      {edges.right && (
        <button type="button" className="clib-rail-arrow clib-rail-arrow-right" onClick={() => move(1)} aria-label="Next categories">
          <span aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}

export default function CollectionsPage() {
  const { data, loading, error, refreshError, refetch } = useCollections();
  const { openNewCollection } = useCreateFlow();
  const [filter, setFilter] = useState<FilterId>('all');
  const collections = data || [];

  const counts = useMemo(() => {
    const next: Record<FilterId, number> = {
      all: collections.length,
      couple: 0,
      family: 0,
      friends: 0,
      trips: 0,
      personal: 0,
      custom: 0,
    };
    for (const collection of collections) {
      if (isCollectionCategory(collection.category)) next[collection.category] += 1;
    }
    return next;
  }, [collections]);

  const visible = filter === 'all'
    ? collections
    : collections.filter((collection) => collection.category === filter);

  return (
    <div className="clib">
      <div className="clib-head">
        <div>
          <h1>Collections</h1>
          <p>Where each shared story belongs.</p>
        </div>
        <button type="button" className="clib-new" onClick={openNewCollection}>+ New Collection</button>
      </div>

      {refreshError && (
        <p className="clib-refresh" role="status">
          Couldn’t refresh. Showing saved collections.
          <button type="button" onClick={refetch}>Retry</button>
        </p>
      )}

      <CategoryRail>
        <button type="button" className={filter === 'all' ? 'clib-chip clib-chip-on' : 'clib-chip'} onClick={() => setFilter('all')}>
          <CategoryMark id="all" />
          All
          <span>{counts.all}</span>
        </button>
        {COLLECTION_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={filter === item.id ? 'clib-chip clib-chip-on' : 'clib-chip'}
            onClick={() => setFilter(item.id)}
          >
            <CategoryMark id={item.id} />
            {item.label}
            <span>{counts[item.id]}</span>
          </button>
        ))}
      </CategoryRail>

      {loading && collections.length === 0 ? (
        <LoadingState variant="cards" count={3} />
      ) : error && collections.length === 0 ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : collections.length === 0 ? (
        <EmptyState
          icon={<HomeEmptyIllustration />}
          title="No collections yet"
          description="Create a collection for a couple, family, friends, trip, or personal archive."
          actionLabel="+ New Collection"
          onAction={openNewCollection}
        />
      ) : visible.length === 0 ? (
        <div className="clib-empty">
          <img src="/home/empty-collections.svg" alt="" width={84} height={64} />
          <div>
            <h2>No {filter === 'custom' ? 'custom' : filter} collections</h2>
            <p>Create one, or change the category of a collection in its settings.</p>
          </div>
        </div>
      ) : (
        <div className="clib-grid">
          {visible.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
          <button type="button" className="clib-create" onClick={openNewCollection}>
            <span>+</span>
            <strong>Create a new collection</strong>
            <p>Start a new chapter and keep your memories organized.</p>
          </button>
        </div>
      )}
    </div>
  );
}
