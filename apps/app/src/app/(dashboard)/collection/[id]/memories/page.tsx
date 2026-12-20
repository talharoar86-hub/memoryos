'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  useCollectionHeader,
  useCollectionMembers,
  useCurrentUser,
  useUpdateMemoryFavorite,
  useDeleteMemory,
  invalidateCache,
} from '@/hooks/useData';
import { useMemoryLibrary } from '@/hooks/useMemoryLibrary';
import { MemoryCard } from '@/components/MemoryCard';
import { AddMemoryModal } from '@/components/AddMemoryModal';
import { EditMemoryModal } from '@/components/EditMemoryModal';
import {
  MemoryEmptyState,
  MemoryLoadingState,
  MemoryErrorState,
  MemoryNoResultsState,
  MemoryMascotFeedback,
} from '@/mascot';
import { asMemoryQuotes } from '@/lib/memoryQuotes';
import { memoryListKeysToInvalidate } from '@/lib/memoryQueryKeys';
import { withReturnTo } from '@/lib/returnTo';
import { clearMemoryDeparture, relocateMemoryInListCaches } from '@/lib/memoryListCache';
import { apiClient, type Memory } from '@memoryos/api-client';

type SourceFilter = 'ALL' | 'AI' | 'MANUAL';
type MediaFilter = 'ALL' | 'MEDIA';
type PrivacyFilter = 'ALL' | 'SHARED' | 'PRIVATE';
type SortBy = 'NEWEST' | 'OLDEST' | 'RECENT_ADDED';
type MascotFeedback = 'none' | 'saved' | 'deleted' | 'wave';
type CollectionPerson = { userId: string; displayName: string; avatarUrl?: string | null };

function memoryExcerpt(memory: Memory): string {
  const description = (memory.description || '').trim();
  if (description) return description;
  return asMemoryQuotes(memory.quotes)[0]?.text?.trim() || '';
}

function memoryPeople(memory: Memory): string[] {
  if (memory.participantNames && memory.participantNames.length > 0) {
    return memory.participantNames.filter(Boolean);
  }
  return Array.from(new Set(asMemoryQuotes(memory.quotes).map((q) => q.speaker).filter(Boolean)));
}

function asSourceFilter(value: string): SourceFilter {
  switch (value) {
    case 'ALL':
    case 'AI':
    case 'MANUAL':
      return value;
    default:
      return 'ALL';
  }
}

function asMediaFilter(value: string): MediaFilter {
  switch (value) {
    case 'ALL':
    case 'MEDIA':
      return value;
    default:
      return 'ALL';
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

function asSortBy(value: string): SortBy {
  switch (value) {
    case 'NEWEST':
    case 'OLDEST':
    case 'RECENT_ADDED':
      return value;
    default:
      return 'NEWEST';
  }
}

export default function CollectionMemoriesPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const { data: header } = useCollectionHeader(id);
  const { data: membersPayload } = useCollectionMembers(id);
  const { data: currentUser } = useCurrentUser();
  const { update: updateFavorite } = useUpdateMemoryFavorite();
  const { remove: deleteMemory, loading: deleting } = useDeleteMemory();

  const sourceFilter = asSourceFilter(searchParams.get('source') || 'ALL');
  const mediaFilter = asMediaFilter(searchParams.get('media') || 'ALL');
  const privacyFilter = asPrivacyFilter(searchParams.get('privacy') || 'ALL');
  const yearFilter = searchParams.get('year') || 'ALL';
  const memberFilter = searchParams.get('member') || 'ALL';
  const sortBy = asSortBy(searchParams.get('sort') || 'NEWEST');
  const archiveFilter = searchParams.get('archive') === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';
  const viewingArchive = archiveFilter === 'ARCHIVED';

  const [addOpen, setAddOpen] = useState(() => searchParams?.get('addMemory') === '1');
  const [filtersOpen, setFiltersOpen] = useState(
    () => sourceFilter !== 'ALL' || mediaFilter !== 'ALL' || privacyFilter !== 'ALL' || yearFilter !== 'ALL' || memberFilter !== 'ALL' || sortBy !== 'NEWEST',
  );
  const [editing, setEditing] = useState<Memory | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Memory | null>(null);
  const [pendingArchive, setPendingArchive] = useState<Memory | null>(null);
  const [feedback, setFeedback] = useState<MascotFeedback>('none');
  const [localMemories, setLocalMemories] = useState<Memory[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const {
    memories: serverMemories,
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
  } = useMemoryLibrary({
    source: sourceFilter,
    media: mediaFilter,
    privacy: privacyFilter,
    year: yearFilter !== 'ALL' ? yearFilter : undefined,
    sort: sortBy,
    member: memberFilter !== 'ALL' ? memberFilter : undefined,
    archive: viewingArchive ? 'ARCHIVED' : undefined,
  }, { collectionId: id });

  const members = useMemo((): CollectionPerson[] => {
    const list = (membersPayload?.data || header?.members || []) as CollectionPerson[];
    return list.filter((member) => Boolean(member.userId && member.displayName));
  }, [membersPayload, header?.members]);
  const memberByUserId = useMemo(() => {
    const map = new Map<string, { displayName: string; avatarUrl?: string | null }>();
    for (const member of members) {
      if (!member.userId || !member.displayName) continue;
      map.set(member.userId, { displayName: member.displayName, avatarUrl: member.avatarUrl });
    }
    return map;
  }, [members]);

  const replaceParams = useCallback((patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value || value === 'ALL' || value === 'ACTIVE') next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `/collection/${id}/memories?${qs}` : `/collection/${id}/memories`, { scroll: false });
  }, [router, searchParams, id]);

  useEffect(() => {
    if (searchParams?.get('addMemory') === '1') setAddOpen(true);
  }, [searchParams]);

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

  const confirmArchive = useCallback(async () => {
    if (!pendingArchive) return;
    const memoryId = pendingArchive.id;
    const nextArchived = !viewingArchive;
    relocateMemoryInListCaches(
      { ...pendingArchive, isArchived: nextArchived, status: nextArchived ? 'archived' : 'saved' },
      nextArchived,
    );
    removeMemory(memoryId);
    setLocalMemories((prev) => prev.filter((memory) => memory.id !== memoryId));
    setPendingArchive(null);
    try {
      await apiClient.updateMemoryArchived(memoryId, nextArchived);
    } catch {
      clearMemoryDeparture(memoryId);
      setToast('Your changes weren\'t saved.');
      refetch();
    }
  }, [pendingArchive, viewingArchive, removeMemory, refetch]);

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

  function closeAdd() {
    setAddOpen(false);
    if (searchParams.get('addMemory') === '1') {
      const next = new URLSearchParams(searchParams.toString());
      next.delete('addMemory');
      const qs = next.toString();
      router.replace(qs ? `/collection/${id}/memories?${qs}` : `/collection/${id}/memories`, { scroll: false });
    }
  }

  function handleSaved(newMemory?: Memory) {
    closeAdd();
    if (newMemory) {
      setLocalMemories((prev) => [newMemory, ...prev.filter((m) => m.id !== newMemory.id)]);
      const fromOtherMember = Boolean(currentUser?.id && newMemory.ownerId && newMemory.ownerId !== currentUser.id);
      setFeedback(fromOtherMember ? 'wave' : 'saved');
    } else {
      setFeedback('saved');
    }
    refetch();
  }

  function handleEdited(memory: Memory) {
    setEditing(null);
    setLocalMemories((prev) => prev.map((item) => (item.id === memory.id ? { ...item, ...memory } : item)));
    setFeedback('saved');
    refetch();
  }

  const confirmDelete = useCallback(async () => {
    if (!pendingDelete) return;
    const ok = await deleteMemory(pendingDelete.id);
    if (!ok) {
      setToast('Could not delete this memory.');
      setPendingDelete(null);
      return;
    }
    for (const key of memoryListKeysToInvalidate({ kind: 'collection', collectionId: id })) {
      invalidateCache(key);
    }
    removeMemory(pendingDelete.id);
    setLocalMemories((prev) => prev.filter((m) => m.id !== pendingDelete.id));
    setPendingDelete(null);
    setFeedback('deleted');
  }, [pendingDelete, deleteMemory, id, removeMemory]);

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

  const addedByFor = useCallback((memory: Memory) => {
    const isYou = Boolean(currentUser?.id && memory.ownerId === currentUser.id);
    if (isYou) {
      return { displayName: currentUser?.name || 'you', avatarUrl: currentUser?.avatarUrl, isYou: true };
    }
    const member = memory.ownerId ? memberByUserId.get(memory.ownerId) : undefined;
    if (!member) return undefined;
    return { displayName: member.displayName, avatarUrl: member.avatarUrl, isYou: false };
  }, [currentUser, memberByUserId]);

  const filtersActive = sourceFilter !== 'ALL' || mediaFilter !== 'ALL' || privacyFilter !== 'ALL' || yearFilter !== 'ALL' || memberFilter !== 'ALL' || sortBy !== 'NEWEST';
  const hasRows = visibleMemories.length > 0;
  const showEmpty = ready && !hasRows && !filtersActive && !viewingArchive;
  const showArchiveEmpty = ready && !hasRows && viewingArchive && !filtersActive;
  const showNoResults = ready && !hasRows && filtersActive;
  const collectionTitle = header?.title || 'Collection';
  const returnTo = `/collection/${id}/memories`;

  return (
    <>
      {!ready && loading ? (
        <MemoryLoadingState surface="collection" />
      ) : error && !hasRows ? (
        <MemoryErrorState surface="collection" onRetry={refetch} />
      ) : (
        <>
          {refreshError && (
            <p className="cmem-refresh" role="status">
              Couldn&apos;t refresh.
              <button type="button" onClick={refetch}>Retry</button>
            </p>
          )}

          <section className="cmem">
            <header className="cmem-head">
              <h2>Memories</h2>
              <p>Moments belonging to this shared story.</p>
            </header>

            <div className="cmem-toolbar">
              <div className="cmem-tabs" role="tablist" aria-label="Collection memories">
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
              <div className="cmem-actions">
                <button
                  type="button"
                  className={`cmem-filter${filtersOpen || filtersActive ? ' cmem-filter-on' : ''}`}
                  aria-pressed={filtersOpen}
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  Filter{filtersActive ? ' · On' : ''}
                </button>
                <button type="button" className="cmem-add" onClick={() => setAddOpen(true)}>
                  Add Memory
                </button>
              </div>
            </div>

          {filtersOpen && (
            <div className="memories-toolbar-dropdowns memories-filter-panel">
              {members.length > 0 && (
                <div className="memories-select-container">
                  <select
                    className="memories-dropdown-select"
                    value={memberFilter}
                    onChange={(e) => replaceParams({ member: e.target.value })}
                    aria-label="Filter by member"
                  >
                    <option value="ALL">All members</option>
                    {members.map((member: CollectionPerson) => (
                      <option key={member.userId} value={member.userId}>
                        {member.displayName}{currentUser?.id === member.userId ? ' (you)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="memories-select-container">
                <select
                  className="memories-dropdown-select"
                  value={sourceFilter}
                  onChange={(e) => replaceParams({ source: e.target.value })}
                  aria-label="Filter by source"
                >
                  <option value="ALL">All sources</option>
                  <option value="AI">Imported</option>
                  <option value="MANUAL">Manual</option>
                </select>
              </div>
              <div className="memories-select-container">
                <select
                  className="memories-dropdown-select"
                  value={mediaFilter}
                  onChange={(e) => replaceParams({ media: e.target.value })}
                  aria-label="Filter by media"
                >
                  <option value="ALL">Any media</option>
                  <option value="MEDIA">With media</option>
                </select>
              </div>
              <div className="memories-select-container">
                <select
                  className="memories-dropdown-select"
                  value={privacyFilter}
                  onChange={(e) => replaceParams({ privacy: e.target.value })}
                  aria-label="Filter by visibility"
                >
                  <option value="ALL">All visibility</option>
                  <option value="SHARED">Shared</option>
                  <option value="PRIVATE">Private</option>
                </select>
              </div>
              <div className="memories-select-container">
                <select
                  className="memories-dropdown-select"
                  value={yearFilter}
                  onChange={(e) => replaceParams({ year: e.target.value })}
                  aria-label="Filter by year"
                >
                  <option value="ALL">All dates</option>
                  {years.map((year) => (
                    <option key={year} value={String(year)}>{year}</option>
                  ))}
                </select>
              </div>
              <div className="memories-select-container">
                <select
                  className="memories-dropdown-select"
                  value={sortBy}
                  onChange={(e) => replaceParams({ sort: e.target.value })}
                  aria-label="Sort memories"
                >
                  <option value="NEWEST">Newest date</option>
                  <option value="OLDEST">Oldest date</option>
                  <option value="RECENT_ADDED">Recently added</option>
                </select>
              </div>
            </div>
          )}

          {showEmpty ? (
            <MemoryEmptyState
              surface="collection"
              onAdd={() => setAddOpen(true)}
              onImport={() => router.push(`/create-story?collectionId=${encodeURIComponent(id)}`)}
            />
          ) : showArchiveEmpty ? (
            <MemoryNoResultsState
              surface="collection"
              supporting="Archived memories from this collection show up here. Restore one to put it back in Memories."
            />
          ) : showNoResults ? (
            <MemoryNoResultsState surface="collection" />
          ) : (
            <div className="memory-grid memories-library-grid">
              {visibleMemories.map((memory) => {
                const canManage = Boolean(currentUser?.id && memory.ownerId === currentUser.id);
                return (
                  <MemoryCard
                    key={memory.id}
                    variant="library"
                    hideCollection
                    actionsAsMenu
                    memory={memory}
                    excerpt={memoryExcerpt(memory)}
                    people={memoryPeople(memory)}
                    addedBy={addedByFor(memory)}
                    onOpen={() => router.push(withReturnTo(`/memories/${memory.id}`, returnTo))}
                    onFavorite={(m) => { void handleFavorite(m); }}
                    onEdit={canManage ? setEditing : undefined}
                    onDelete={canManage ? setPendingDelete : undefined}
                    onArchive={canManage ? setPendingArchive : undefined}
                    archiveLabel={viewingArchive ? 'Restore' : 'Archive'}
                    onShare={(m) => { void shareMemory(m); }}
                  />
                );
              })}
            </div>
          )}
          {hasMore && hasRows && (
            <div ref={sentinelRef} className="memories-load-more">
              <button type="button" className="btn btn-secondary" onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
          </section>
        </>
      )}

      {feedback !== 'none' && (
        <MemoryMascotFeedback
          surface="collection"
          state={feedback === 'saved' ? 'celebrate' : feedback === 'wave' ? 'wave' : 'deleted'}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}

      <AddMemoryModal
        collectionId={id}
        open={addOpen}
        onClose={closeAdd}
        onSaved={handleSaved}
      />

      <EditMemoryModal
        memory={editing}
        open={!!editing}
        onClose={() => setEditing(null)}
        onSaved={handleEdited}
      />

      {pendingArchive && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Archive memory">
          <div className="modal">
            <h2 className="modal-title">{viewingArchive ? 'Restore this memory?' : 'Archive this memory?'}</h2>
            <p className="modal-text">
              {viewingArchive
                ? 'It will show in this collection\'s Memories tab again.'
                : 'It leaves this collection\'s main list. Open the Archived tab to restore it.'}
            </p>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setPendingArchive(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => void confirmArchive()}>
                {viewingArchive ? 'Restore' : 'Archive'}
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
              This removes it from {collectionTitle}. Imported chats stay unchanged.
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
    </>
  );
}
