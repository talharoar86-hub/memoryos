'use client';

import React from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useWrappedById } from '@/hooks/useData';
import { safeReturnTo, withReturnTo } from '@/lib/returnTo';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

/**
 * LEGACY COMPATIBILITY REDIRECT — /wrapped/:id
 *
 * The canonical Wrapped detail is /collection/:collectionId/wrapped/:wrappedId.
 * This route resolves the Wrapped's collection via the authorized API (server
 * enforces access) and redirects into the collection route. Not a product surface.
 */
export default function LegacyWrappedRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const { data: wrapped, loading, error, refetch } = useWrappedById(id);

  React.useEffect(() => {
    if (wrapped?.relationshipId) {
      const rt = searchParams?.get('returnTo');
      const base = `/collection/${wrapped.relationshipId}/wrapped/${id}`;
      const target = rt ? withReturnTo(base, safeReturnTo(rt, `/collection/${wrapped.relationshipId}/wrapped`)) : base;
      router.replace(target);
    }
  }, [wrapped?.relationshipId, id, router, searchParams]);

  if (!loading && (error || !wrapped)) {
    return (
      <div className="wrapped-report-page">
        <div className="wrapped-report-container">
          <ErrorState
            title={error?.status === 403 ? 'Access denied' : "Couldn't load your Wrapped"}
            message={error?.message || 'This Wrapped may have been removed or you don\u2019t have access to it.'}
            onRetry={refetch}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="wrapped-report-page">
      <div className="wrapped-report-container">
        <LoadingState variant="full" />
      </div>
    </div>
  );
}
