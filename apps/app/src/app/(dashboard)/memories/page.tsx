'use client';

import { useState, useCallback, useEffect, useId, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useStories,
  useGenerateStory,
  useUpdateMemoryFavorite,
  useCollections,
  useDeleteMemory,
  invalidateCache,
} from '@/hooks/useData';
import { useMemoryLibrary } from '@/hooks/useMemoryLibrary';
import { useRelationship } from '@/contexts/RelationshipContext';
import { useCreateFlow } from '@/components/CreateFlow';
import { MemoryCard } from '@/components/MemoryCard';
import { SearchBar } from '@/components/SearchBar';
import { AddMemoryModal } from '@/components/AddMemoryModal';
import { EditMemoryModal } from '@/components/EditMemoryModal';
import { ChooseCollectionSheet } from '@/components/ChooseCollectionSheet';
import {
  MemoryEmptyState,
  MemoryLoadingState,
  MemoryErrorState,
  MemoryNoResultsState,
  MemoryInlineStatus,
  MemoryMascotFeedback,
} from '@/mascot';
import { asMemoryQuotes } from '@/lib/memoryQuotes';
import { memoriesQueryKeys } from '@/lib/memoryQueryKeys';
import { clearMemoryDeparture, relocateMemoryInListCaches } from '@/lib/memoryListCache';
import { withReturnTo } from '@/lib/returnTo';
import { apiClient, type Memory } from '@memoryos/api-client';
import { MEMORY_EMOTIONS } from '@/lib/memoryExperience';

type SourceFilter = 'ALL' | 'AI' | 'MANUAL';
type FavoriteFilter = 'ALL' | 'FAVORITES';
type MediaFilter = 'ALL' | 'MEDIA';
type SortBy = 'NEWEST' | 'OLDEST' | 'RECENT_UPDATED' | 'TITLE';
type PrivacyFilter = 'ALL' | 'SHARED' | 'PRIVATE';
type MascotFeedback = 'none' | 'saved' | 'deleted';

function memoryExcerpt(memory: Memory): string {
  const description = (memory.description || '').trim();
  if (description) return description;
  const quote = asMemoryQuotes(memory.quotes)[0]?.text?.trim();
  return quote || '';
}

function memoryPeople(memory: Memory): string[] {
  if (memory.participantNames && memory.participantNames.length > 0) {
    return memory.participantNames.filter(Boolean);
  }
  return Array.from(new Set(asMemoryQuotes(memory.quotes).map((q) => q.speaker).filter(Boolean)));
}

function asSourceFilter(value: string): SourceFilter {
  switch (value) {
    case 'AI':
    case 'MANUAL':
      return value;
    default:
      return 'ALL';
  }
}

function asFavoriteFilter(value: string): FavoriteFilter {
  return value === 'FAVORITES' ? 'FAVORITES' : 'ALL';
}

function asMediaFilter(value: string): MediaFilter {
  return value === 'MEDIA' ? 'MEDIA' : 'ALL';
}

function FilterMenu({
  label,
  value,
  idleValue,
  options,
  onChange,
}: {
  label: string;
  value: string;
  idleValue: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const active = value !== idleValue;
  const current = options.find((option) => option.value === value)?.label || label;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onOther = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== id) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('gmem-menu', onOther);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('gmem-menu', onOther);
    };
  }, [id, open]);

  const toggle = () => {
    setOpen((nextOpen) => {
      const next = !nextOpen;
      if (next) {
        const trigger = rootRef.current?.querySelector('button');
        if (trigger) {
          const rect = trigger.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          const spaceAbove = rect.top;
          setDropUp(spaceBelow < 260 && spaceAbove > spaceBelow);
        }
        window.dispatchEvent(new CustomEvent('gmem-menu', { detail: id }));
      }
      return next;
    });
  };

  return (
    <div ref={rootRef} className={`gmem-menu${open ? ' is-open' : ''}${dropUp ? ' is-up' : ''}`}>
      <button
        type="button"
        className={`gmem-menu-trigger${active ? ' is-on' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
      >
        <span>{active ? `${label} · ${current}` : label}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="gmem-menu-list" role="listbox" aria-label={label}>
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`gmem-menu-option${selected ? ' is-selected' : ''}`}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span>{option.label}</span>
                {selected && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function asSortBy(value: string): SortBy {
  switch (value) {
    case 'NEWEST':
    case 'OLDEST':
    case 'RECENT_UPDATED':
    case 'TITLE':
      return value;
    default:
      return 'NEWEST';
  }
}

function asPrivacyFilter(value: string): PrivacyFilter {
  switch (value) {
    case 'ALL':
    case 'SHARED':
    case 'PRIVATE':
      return value;
    default:
      return 'ALL';
  }
}

export default function MemoriesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { relationship } = useRelationship();
  const { openNewCollection } = useCreateFlow();
  const { data: collections, loading: collectionsLoading } = useCollections();
  const { data: stories } = useStories();
  const { generate: generateStory, loading: generatingStory, error: storyError } = useGenerateStory();
  const { update: updateFavorite } = useUpdateMemoryFavorite();
  const { remove: deleteMemory, loading: deleting } = useDeleteMemory();

  const journeyReady = searchParams.get('journey') === 'ready';
  const keptCount = Number(searchParams.get('keptCount') || 0);
  const journeyRelationshipId = searchParams.get('relationshipId') || relationship?.id || '';

  const search = searchParams.get('q') || '';
  const collectionFilter = searchParams.get('collection') || 'ALL';
  const sourceFilter = asSourceFilter(searchParams.get('source') || 'ALL');
  const favoriteFilter = asFavoriteFilter(searchParams.get('favorite') || 'ALL');
  const mediaFilter = asMediaFilter(searchParams.get('media') || 'ALL');
  const archiveFilter = searchParams.get('archive') === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';
  const emotionFilter = searchParams.get('emotion') || 'ALL';
  const tagFilter = searchParams.get('tag') || '';
  const privacyFilter = asPrivacyFilter(searchParams.get('privacy') || 'ALL');
  const yearFilter = searchParams.get('year') || 'ALL';
  const sortBy = asSortBy(searchParams.get('sort') || 'NEWEST');

  const [searchDraft, setSearchDraft] = useState(search);
  const [searching, setSearching] = useState(false);
  const [addCollectionId, setAddCollectionId] = useState<string | null>(null);
  const [pickingCollection, setPickingCollection] = useState(false);
  const [editing, setEditing] = useState<Memory | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Memory | null>(null);
  const [pendingArchive, setPendingArchive] = useState<Memory | null>(null);
  const [feedback, setFeedback] = useState<MascotFeedback>('none');
  const [localMemories, setLocalMemories] = useState<Memory[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const searchTimer = useRef<number | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const {
    memories: serverMemories,
    total,
    years,
    hasMore,
    ready,
    loading: memoriesLoading,
    loadingMore,
    error: memoriesError,
    refreshError,
    refetch: refetchMemories,
    loadMore,
    patchMemory,
    removeMemory,
  } = useMemoryLibrary({
    relationshipId: collectionFilter !== 'ALL' ? collectionFilter : undefined,
    q: search.trim() || undefined,
    type: favoriteFilter,
    source: sourceFilter,
    media: mediaFilter,
    archive: archiveFilter === 'ARCHIVED' ? 'ARCHIVED' : undefined,
    emotion: emotionFilter !== 'ALL' ? emotionFilter : undefined,
    tag: tagFilter || undefined,
    privacy: privacyFilter,
    year: yearFilter !== 'ALL' ? yearFilter : undefined,
    sort: sortBy,
  });

  const collectionNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of collections || []) map.set(c.id, c.title);
    return map;
  }, [collections]);

  const replaceParams = useCallback((patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value || value === 'ALL' || value === 'ACTIVE') next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `/memories?${qs}` : '/memories', { scroll: false });
  }, [router, searchParams]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    if (searchDraft === search) {
      setSearching(false);
      return;
    }
    setSearching(true);
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      replaceParams({ q: searchDraft.trim() });
      setSearching(false);
    }, 220);
    return () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current);
    };
  }, [searchDraft, search, replaceParams]);

  useEffect(() => {
    if (!toast && feedback === 'none') return;
    const t = window.setTimeout(() => {
      setToast(null);
      setFeedback('none');
    }, 2400);
    return () => window.clearTimeout(t);
  }, [toast, feedback]);

  const handleFavorite = useCallback(async (memory: Memory) => {
    const next = !memory.isFavorite;
    patchMemory(memory.id, { isFavorite: next });
    const updated = await updateFavorite(memory.id, next);
    if (!updated) patchMemory(memory.id, { isFavorite: !!memory.isFavorite });
    return updated;
  }, [updateFavorite, patchMemory]);

  const handleContinueToStory = useCallback(async () => {
    if (!journeyRelationshipId || keptCount <= 0) return;
    const existingStory = stories?.find((story) => story.relationshipId === journeyRelationshipId);
    if (existingStory) {
      router.push(`/collection/${journeyRelationshipId}/story/${existingStory.id}`);
      return;
    }
    try {
      const result = await generateStory(journeyRelationshipId, null, `Story of ${keptCount} memories`);
      if (result) router.push(`/collection/${journeyRelationshipId}/story/${result.id}`);
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
        ? err.message
        : 'Failed to generate story. Please try again.';
      setToast(message);
    }
  }, [journeyRelationshipId, keptCount, stories, generateStory, router, setToast]);

  const visibleMemories = useMemo(() => {
    const serverIds = new Set(serverMemories.map((memory) => memory.id));
    return [...localMemories.filter((memory) => !serverIds.has(memory.id)), ...serverMemories];
  }, [serverMemories, localMemories]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    }, { rootMargin: '480px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore, visibleMemories.length]);

  const startAddMemory = useCallback(() => {
    if (collectionsLoading && !collections) return;
    const list = collections || [];
    if (list.length === 0) {
      setPickingCollection(true);
      return;
    }
    if (list.length === 1) {
      setAddCollectionId(list[0].id);
      return;
    }
    setPickingCollection(true);
  }, [collections, collectionsLoading]);

  const handleSaved = useCallback((memory: Memory) => {
    setAddCollectionId(null);
    setFeedback('saved');
    router.push(`/memories/${memory.id}?saved=1`);
  }, [router]);

  const confirmArchive = useCallback(async () => {
    if (!pendingArchive) return;
    const id = pendingArchive.id;
    const nextArchived = archiveFilter !== 'ARCHIVED';
    relocateMemoryInListCaches(
      { ...pendingArchive, isArchived: nextArchived, status: nextArchived ? 'archived' : 'saved' },
      nextArchived,
    );
    removeMemory(id);
    setLocalMemories((prev) => prev.filter((memory) => memory.id !== id));
    setPendingArchive(null);
    try {
      await apiClient.updateMemoryArchived(id, nextArchived);
    } catch {
      clearMemoryDeparture(id);
      setToast('Your changes weren\'t saved.');
      refetchMemories();
    }
  }, [pendingArchive, archiveFilter, removeMemory, refetchMemories]);

  const handleEdited = useCallback((memory: Memory) => {
    setEditing(null);
    setLocalMemories((prev) => prev.map((m) => (m.id === memory.id ? { ...m, ...memory } : m)));
    setFeedback('saved');
    refetchMemories();
  }, [refetchMemories]);

  const confirmDelete = useCallback(async () => {
    if (!pendingDelete) return;
    const ok = await deleteMemory(pendingDelete.id);
    if (!ok) {
      setToast('Could not delete this memory.');
      setPendingDelete(null);
      return;
    }
    if (pendingDelete.relationshipId) {
      invalidateCache(memoriesQueryKeys.collection(pendingDelete.relationshipId));
    }
    invalidateCache(memoriesQueryKeys.global);
    removeMemory(pendingDelete.id);
    setLocalMemories((prev) => prev.filter((m) => m.id !== pendingDelete.id));
    setPendingDelete(null);
    setFeedback('deleted');
  }, [pendingDelete, deleteMemory, removeMemory]);

  const shareMemory = useCallback(async (memory: Memory) => {
    const shareText = asMemoryQuotes(memory.quotes)[0]?.text || memory.description || memory.title;
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/memories/${memory.id}` : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: memory.title, text: shareText, url: shareUrl });
        return;
      }
    } catch {
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl || shareText);
        setToast('Link copied');
      }
    } catch {
      setToast('Sharing is not available');
    }
  }, []);

  const searchActive = searchDraft.trim().length > 0 || search.trim().length > 0;
  const viewingArchive = archiveFilter === 'ARCHIVED';
  const filtersActive = collectionFilter !== 'ALL' || sourceFilter !== 'ALL' || favoriteFilter !== 'ALL' || mediaFilter !== 'ALL' || privacyFilter !== 'ALL' || yearFilter !== 'ALL' || emotionFilter !== 'ALL' || tagFilter.length > 0 || sortBy !== 'NEWEST' || search.trim().length > 0;
  const hasRows = visibleMemories.length > 0;
  const showEmpty = ready && !hasRows && !filtersActive && !searching && !viewingArchive;
  const showArchiveEmpty = ready && !hasRows && viewingArchive && !filtersActive && !searching;
  const showNoResults = ready && !hasRows && (filtersActive || searching) && !showArchiveEmpty;

  return (
    <div className="memories-page">
      {journeyReady && keptCount > 0 && (
        <div className="memory-journey-banner">
          <div>
            <p className="memory-journey-eyebrow">Your memories are ready.</p>
            <p className="memory-journey-count">{keptCount} saved memor{keptCount === 1 ? 'y' : 'ies'}.</p>
          </div>
          <button className="btn btn-primary" onClick={handleContinueToStory} disabled={generatingStory}>
            {generatingStory ? 'Building Our Story...' : 'Continue to Our Story'}
          </button>
          {storyError && <p className="memory-journey-error">{storyError.message}</p>}
        </div>
      )}

      <div className="page-header memories-page-header">
        <div className="page-header-text">
          <div className="page-title-row">
            <h1 className="page-title">Memories</h1>
            {ready && total > 0 && (
              <span className="page-count-badge">{total}</span>
            )}
          </div>
          <p className="page-subtitle">Everything worth remembering, in one place.</p>
        </div>
        <div className="memories-header-actions">
          <button type="button" className="btn btn-primary" onClick={startAddMemory}>
            + Add Memory
          </button>
        </div>
      </div>

      <div className="gmem">
      <div className="cmem-tabs" role="tablist" aria-label="Memories">
        <button
          type="button"
          role="tab"
          aria-selected={!viewingArchive}
          className={`cmem-tab${!viewingArchive ? ' cmem-tab-on' : ''}`}
          onClick={() => replaceParams({ archive: 'ACTIVE' })}
        >
          Memories
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewingArchive}
          className={`cmem-tab${viewingArchive ? ' cmem-tab-on' : ''}`}
          onClick={() => replaceParams({ archive: 'ARCHIVED' })}
        >
          Archived
        </button>
      </div>

      {refreshError && (
        <p role="status">Couldn’t refresh. Showing saved memories. <button type="button" className="btn btn-secondary" onClick={refetchMemories}>Retry</button></p>
      )}

      {!ready && memoriesLoading ? (
        <MemoryLoadingState surface="global" />
      ) : memoriesError && !hasRows ? (
        <MemoryErrorState surface="global" onRetry={refetchMemories} />
      ) : showEmpty ? (
        <MemoryEmptyState
          surface="global"
          onAdd={startAddMemory}
          onImport={() => router.push('/create-story')}
        />
      ) : (
        <>
          <div className="memories-toolbar">
            <div className="memories-toolbar-search">
              <SearchBar value={searchDraft} onChange={setSearchDraft} placeholder="Search your memories..." />
            </div>
          </div>

          <div className="gmem-filters">
            <FilterMenu
              label="Collection"
              value={collectionFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'All collections' },
                ...(collections || []).map((collection) => ({ value: collection.id, label: collection.title })),
              ]}
              onChange={(collection) => replaceParams({ collection })}
            />
            <FilterMenu
              label="Year"
              value={yearFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'Any year' },
                ...years.map((year) => ({ value: String(year), label: String(year) })),
              ]}
              onChange={(year) => replaceParams({ year })}
            />
            <FilterMenu
              label="Type"
              value={mediaFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'All types' },
                { value: 'MEDIA', label: 'With media' },
              ]}
              onChange={(media) => replaceParams({ media })}
            />
            <FilterMenu
              label="Privacy"
              value={privacyFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'Any privacy' },
                { value: 'PRIVATE', label: 'Private' },
                { value: 'SHARED', label: 'Members only' },
              ]}
              onChange={(privacy) => replaceParams({ privacy })}
            />
            <FilterMenu
              label="Favorite"
              value={favoriteFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'All memories' },
                { value: 'FAVORITES', label: 'Favorites' },
              ]}
              onChange={(favorite) => replaceParams({ favorite })}
            />
            <FilterMenu
              label="Source"
              value={sourceFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'Any source' },
                { value: 'MANUAL', label: 'Manual' },
                { value: 'AI', label: 'Imported' },
              ]}
              onChange={(source) => replaceParams({ source })}
            />
            <FilterMenu
              label="Sort"
              value={sortBy}
              idleValue="NEWEST"
              options={[
                { value: 'NEWEST', label: 'Newest' },
                { value: 'OLDEST', label: 'Oldest' },
                { value: 'RECENT_UPDATED', label: 'Recently updated' },
              ]}
              onChange={(sort) => replaceParams({ sort })}
            />
            <FilterMenu
              label="Emotion"
              value={emotionFilter}
              idleValue="ALL"
              options={[
                { value: 'ALL', label: 'Any emotion' },
                ...MEMORY_EMOTIONS.map((emotion) => ({ value: emotion, label: emotion })),
              ]}
              onChange={(emotion) => replaceParams({ emotion })}
            />
            <label className={`gmem-tag${tagFilter ? ' is-on' : ''}`}>
              <input
                value={tagFilter}
                placeholder="Tag"
                aria-label="Tag"
                onChange={(e) => replaceParams({ tag: e.target.value.trim() })}
              />
            </label>
          </div>

          {searching && searchActive && (
            <MemoryInlineStatus surface="global" state="searching" />
          )}

          {showArchiveEmpty ? (
            <MemoryNoResultsState
              surface="global"
              supporting="Archived memories show up here. Restore one to put it back in Memories."
            />
          ) : showNoResults ? (
            <MemoryNoResultsState
              surface="global"
              supporting={searchActive ? 'Try another search.' : 'Try another filter.'}
            />
          ) : (
            <div className="memory-grid memories-library-grid">
              {visibleMemories.map((memory) => {
                const collectionTitle = memory.relationshipId
                  ? collectionNameById.get(memory.relationshipId) || memory.collectionName || 'Collection'
                  : 'Personal';
                return (
                  <MemoryCard
                    key={memory.id}
                    variant="library"
                    actionsAsMenu
                    memory={memory}
                    collectionTitle={collectionTitle}
                    excerpt={memoryExcerpt(memory)}
                    people={memoryPeople(memory)}
                    onOpen={() => router.push(withReturnTo(`/memories/${memory.id}`, '/memories'))}
                    onFavorite={(m) => { void handleFavorite(m); }}
                    onEdit={setEditing}
                    onDelete={setPendingDelete}
                    onArchive={setPendingArchive}
                    archiveLabel={archiveFilter === 'ARCHIVED' ? 'Restore' : 'Archive'}
                    onStudio={(m) => router.push(`/studio/create?sourceType=MEMORY&sourceId=${m.id}&memoryId=${m.id}${m.relationshipId ? `&collectionId=${m.relationshipId}` : ''}`)}
                    onEvidence={memory.source === 'AI' ? (m) => router.push(`/memories/${m.id}#evidence`) : undefined}
                    onShare={(m) => { void shareMemory(m); }}
                  />
                );
              })}
            </div>
          )}
          {hasMore && (
            <div ref={sentinelRef} className="memories-load-more">
              <button type="button" className="btn btn-secondary" onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
      </div>

      {feedback !== 'none' && (
        <MemoryMascotFeedback
          surface="global"
          state={feedback === 'saved' ? 'celebrate' : 'deleted'}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}

      <ChooseCollectionSheet
        open={pickingCollection}
        title="Add Memory"
        subtitle="Choose the collection this memory belongs to."
        collections={collections || []}
        onClose={() => setPickingCollection(false)}
        onSelect={(id) => {
          setPickingCollection(false);
          setAddCollectionId(id);
        }}
        onCreateCollection={() => {
          setPickingCollection(false);
          openNewCollection();
        }}
      />

      {addCollectionId && (
        <AddMemoryModal
          collectionId={addCollectionId}
          open
          onClose={() => setAddCollectionId(null)}
          onSaved={handleSaved}
        />
      )}

      <EditMemoryModal
        memory={editing}
        open={!!editing}
        onClose={() => setEditing(null)}
        onSaved={handleEdited}
      />

      {pendingArchive && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Archive memory">
          <div className="modal">
            <h2 className="modal-title">{archiveFilter === 'ARCHIVED' ? 'Restore this memory?' : 'Archive this memory?'}</h2>
            <p className="modal-text">
              {archiveFilter === 'ARCHIVED'
                ? 'It will show in your memories again.'
                : 'Archived memories leave this list. Open the Archived tab to restore them.'}
            </p>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setPendingArchive(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => void confirmArchive()}>
                {archiveFilter === 'ARCHIVED' ? 'Restore' : 'Archive'}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Delete memory">
          <div className="modal">
            <h2 className="modal-title">Delete this memory?</h2>
            <p className="modal-text">
              {pendingDelete.source === 'AI'
                ? 'This removes the memory from your collection. Your original import remains available.'
                : 'This removes the memory from your collection.'}
            </p>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setPendingDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={() => void confirmDelete()} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete Memory'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
