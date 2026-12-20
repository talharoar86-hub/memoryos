'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useReturnTo } from '@/lib/returnTo';
import { useWrappedById } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { FamilyWrapped } from '@/components/wrapped/family/FamilyWrapped';
import { apiClient } from '@memoryos/api-client';

function displayTitle(raw: string): string {
  const cleaned = raw.replace(/\.(zip|txt|json|csv|html)$/i, '').replace(/\s*[\u00b7\u2022|\u2013-]\s*wrapped\s*$/i, '').trim();
  return cleaned || 'Our Wrapped';
}

/**
 * Collection-scoped Wrapped detail.
 *
 * Wrapped remains import-level authoritative (sourceImportId), but the UX is
 * collection-scoped: `collectionId` (=== relationshipId) is the context this
 * detail was opened in. When provided we enforce that the Wrapped belongs to
 * that collection (no cross-collection access). Navigation stays inside the
 * collection: Back to /collection/:id/wrapped; Create Another uses ?create=1.
 */
export function WrappedReader({ wrappedId, collectionId }: { wrappedId: string; collectionId?: string }) {
  const router = useRouter();
  const id = wrappedId;
  const { data: wrapped, loading, error, refetch } = useWrappedById(id);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'done'>('idle');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const resolvedCollectionId = collectionId || wrapped?.relationshipId || null;
  const wrappedHome = resolvedCollectionId ? `/collection/${resolvedCollectionId}/wrapped` : '/collections';
  const backTo = useReturnTo(wrappedHome);
  const createAnotherHref = `${wrappedHome}?create=1`;

  const snapshot = (wrapped?.participantSnapshot || {}) as { participants?: { displayName: string; isCurrentUser: boolean }[] };
  const participants = snapshot.participants || [];
  const title = displayTitle(wrapped?.title || participants.map((person) => person.displayName).join(' & ') || 'Our Wrapped');
  const ownershipMismatch = !!collectionId && !!wrapped && wrapped.relationshipId !== collectionId;

  const handleDownload = async () => {
    if (!id) return;
    setDownloadState('downloading');
    setDownloadError(null);
    try {
      await apiClient.downloadWrapped(id);
      setDownloadState('done');
      setTimeout(() => setDownloadState('idle'), 2500);
    } catch {
      setDownloadError('Download failed. Please try again.');
      setDownloadState('idle');
    }
  };

  const handleShare = async () => {
    const shareData = {
      title,
      text: 'My MemoryOS Wrapped',
      url: resolvedCollectionId
        ? `${window.location.origin}/collection/${resolvedCollectionId}/wrapped/${id}`
        : `${window.location.origin}/collection/${wrapped?.relationshipId || ''}/wrapped/${id}`,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // The user closed the share sheet.
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareData.url);
        setDownloadError('Link copied to clipboard.');
        setTimeout(() => setDownloadError(null), 2500);
      } catch {
        setDownloadError('Sharing is not supported here.');
      }
    }
  };

  if (loading && !wrapped) {
    return (
      <div className="wrapped-report-page">
        <div className="wrapped-report-container">
          <LoadingState variant="full" />
        </div>
      </div>
    );
  }

  if ((error && !wrapped) || !wrapped || wrapped.status !== 'COMPLETED' || ownershipMismatch) {
    return (
      <div className="wrapped-report-page">
        <div className="wrapped-report-container">
          <button className="wrapped-report-back" onClick={() => router.push(backTo)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
            All Wrappeds
          </button>
          <ErrorState
            title={ownershipMismatch ? 'Wrapped not found' : error ? "Couldn't load your Wrapped" : 'This Wrapped is not ready yet'}
            message={ownershipMismatch ? "This Wrapped isn't part of this collection." : error?.message || 'Your Wrapped is still being created.'}
            onRetry={refetch}
          />
        </div>
      </div>
    );
  }

  const slides = Array.isArray(wrapped.slides) ? wrapped.slides as Array<{ title?: string; description?: string | null }> : [];

  return (
    <FamilyWrapped
      wrappedId={id}
      title={title}
      createdAt={wrapped.createdAt}
      participants={participants}
      slides={slides}
      analytics={(wrapped.analytics || {}) as Record<string, unknown>}
      onBack={() => router.push(backTo)}
      onDownload={handleDownload}
      onShare={handleShare}
      onCreateAnother={() => router.push(createAnotherHref)}
      downloadState={downloadState}
      feedback={downloadError}
    />
  );
}
