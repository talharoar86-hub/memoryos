'use client';

import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useWrappedById } from '@/hooks/useData';
import { safeReturnTo, withReturnTo } from '@/lib/returnTo';

/**
 * Wrapped processing screen.
 *
 * Real backend state is the source of truth — we poll the persisted Wrapped
 * and map its status to copy + a subtle animated visual. No fake percentages,
 * no fake countdowns. On COMPLETED we navigate to /wrapped/:id.
 */

const STATUS_COPY: Record<string, string> = {
  QUEUED: 'Preparing your Wrapped…',
  PROCESSING: 'Reading through the conversation…',
  ANALYZING: 'Finding patterns and memorable moments…',
  GENERATING: 'Designing your recap…',
  COMPLETED: 'Your Wrapped is ready.',
  FAILED: "We couldn't create this Wrapped.",
};

export default function WrappedProcessingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const wrappedId = searchParams.get('wrappedId') || '';
  // Preserve originating context (e.g. a collection Wrapped tab) through
  // processing so the finished Wrapped's Back returns to the right place.
  const returnTo = safeReturnTo(searchParams.get('returnTo'), '/collections');
  const navigatedRef = useRef(false);

  const {
    data: wrapped,
    loading,
    error,
    refetch,
  } = useWrappedById(wrappedId, 2500);

  // Navigate ONLY when the backend confirms COMPLETED. Route into the canonical
  // collection Wrapped detail (collectionId === relationshipId), preserving the
  // originating context for Back. Never route to a global /wrapped surface.
  useEffect(() => {
    if (wrapped && wrapped.status === 'COMPLETED' && !navigatedRef.current && wrappedId) {
      navigatedRef.current = true;
      const collectionId = wrapped.relationshipId;
      const dest = collectionId
        ? `/collection/${collectionId}/wrapped/${wrappedId}`
        : `/wrapped/${wrappedId}`;
      router.replace(withReturnTo(dest, returnTo));
    }
  }, [wrapped, wrappedId, router, returnTo]);

  const status = wrapped?.status || null;
  const copy = status ? STATUS_COPY[status] || 'Working on your Wrapped…' : error ? STATUS_COPY.FAILED : 'Preparing your Wrapped…';
  const failed = status === 'FAILED' || (!status && !!error);

  return (
    <div className="wrapped-processing-page">
      <div className="wrapped-processing-card">
        <div className={`wrapped-processing-orb ${failed ? 'wrapped-processing-orb-failed' : ''}`} aria-hidden="true">
          <div className="wrapped-processing-orb-inner" />
          <div className="wrapped-processing-orb-ring" />
        </div>
        <h1 className="wrapped-processing-title">Creating your Wrapped</h1>
        <p className="wrapped-processing-subtitle">
          {failed
            ? "We're looking through this conversation but ran into an issue."
            : "We're looking through this conversation for the moments worth remembering."}
        </p>
        {!failed && (
          <div className="wrapped-processing-status">
            <span className="wrapped-processing-dot" aria-hidden="true" />
            {copy}
          </div>
        )}
        {loading && !wrapped && (
          <p className="wrapped-processing-hint">Preparing your Wrapped…</p>
        )}
        <p className="wrapped-processing-note">This may take a little while.</p>
        {failed && (
          <div className="wrapped-processing-actions">
            <button className="btn btn-primary" onClick={() => router.push(returnTo)}>
              Back to Wrappeds
            </button>
            <button className="btn btn-secondary" onClick={refetch}>
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}