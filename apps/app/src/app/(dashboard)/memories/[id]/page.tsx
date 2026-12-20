'use client';

import { useState, useCallback, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useReturnTo } from '@/lib/returnTo';
import {
  useMemory,
  useUpdateMemoryFavorite,
  useDeleteMemory,
} from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { MemoriesEmptyIllustration } from '@/components/empty-states/MemoriesEmptyIllustration';
import { EditMemoryModal } from '@/components/EditMemoryModal';
import { apiClient } from '@memoryos/api-client';
import { isImportedMemory } from '@/lib/memoryExperience';
import { relocateMemoryInListCaches } from '@/lib/memoryListCache';
import { MemoryDetailScreen, MemoryDetailSkeleton } from '@/components/memory/detail/MemoryDetailScreen';
import { MemoryDetailHeader } from '@/components/memory/detail/MemoryDetailHeader';

export default function MemoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const { data: memory, loading, error, refetch } = useMemory(id);
  const { update: updateFavorite, loading: favLoading } = useUpdateMemoryFavorite();
  const { remove: deleteMemory, loading: deleting } = useDeleteMemory();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<string | null>(searchParams.get('saved') === '1' ? 'Memory saved.' : null);
  const [favoriteOn, setFavoriteOn] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const backTo = useReturnTo('/memories');
  const handleBack = useCallback(() => router.push(backTo), [router, backTo]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (memory) setFavoriteOn(!!memory.isFavorite);
  }, [memory]);

  const handleFavorite = useCallback(async () => {
    if (!memory || favLoading) return;
    const next = !favoriteOn;
    setFavoriteOn(next);
    const updated = await updateFavorite(memory.id, next);
    if (!updated) {
      setFavoriteOn(!next);
      setToast('Could not update favorite. Try again.');
    }
  }, [memory, favLoading, favoriteOn, updateFavorite]);

  const handleArchive = useCallback(async () => {
    if (!memory || archiving) return;
    const nextArchived = !(memory.isArchived || memory.status === 'archived');
    setArchiving(true);
    try {
      const updated = await apiClient.updateMemoryArchived(memory.id, nextArchived);
      relocateMemoryInListCaches(updated, nextArchived);
      await refetch();
      setToast(nextArchived ? 'Memory archived.' : 'Memory restored.');
    } catch {
      setToast('Your changes weren\'t saved.');
    } finally {
      setArchiving(false);
    }
  }, [memory, archiving, refetch]);

  const confirmDelete = useCallback(async () => {
    if (!memory) return;
    const ok = await deleteMemory(memory.id);
    if (ok) {
      setShowDeleteModal(false);
      router.push(backTo);
    } else {
      setToast('Could not delete memory. Try again.');
      setShowDeleteModal(false);
    }
  }, [memory, deleteMemory, router, backTo]);
  if (loading) {
    return <MemoryDetailSkeleton onBack={handleBack} />;
  }

  if (error || !memory) {
    const missing = !memory || error?.status === 404;
    const denied = error?.status === 403;
    return (
      <div className="memory-detail-page mdx">
        <MemoryDetailHeader onBack={handleBack} />
        {missing ? (
          <EmptyState
            icon={<MemoriesEmptyIllustration />}
            title="Memory not found"
            description="This memory may have been deleted or you don't have access to it."
            actionLabel="Back to Memories"
            onAction={handleBack}
          />
        ) : denied ? (
          <EmptyState
            icon={<MemoriesEmptyIllustration />}
            title="Access denied"
            description="You don't have permission to view this memory."
            actionLabel="Back to Memories"
            onAction={handleBack}
          />
        ) : (
          <ErrorState message="Something went wrong while opening this memory." onRetry={refetch} />
        )}
      </div>
    );
  }

  return (
    <>
      <MemoryDetailScreen
        memory={memory}
        returnTo={backTo}
        isFavorite={favoriteOn}
        favoriteLoading={favLoading}
        restoring={archiving}
        onBack={handleBack}
        onFavorite={() => { void handleFavorite(); }}
        onEdit={() => setEditing(true)}
        onArchive={() => { void handleArchive(); }}
        onDelete={() => setShowDeleteModal(true)}
      />

      {showDeleteModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Delete memory">
          <div className="modal">
            <h2 className="modal-title">Delete this memory?</h2>
            <p className="modal-text">
              {isImportedMemory(memory)
                ? 'This removes the memory from your collection. Your original import remains available.'
                : 'This removes the memory from your collection.'}
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowDeleteModal(false)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={() => { void confirmDelete(); }} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete Memory'}
              </button>
            </div>
          </div>
        </div>
      )}

      <EditMemoryModal
        memory={editing ? memory : null}
        open={editing}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          setToast('Memory saved.');
          void refetch();
        }}
      />

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
