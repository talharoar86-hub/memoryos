'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useStudioCreations } from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StudioEmptyIllustration } from '@/components/empty-states/StudioEmptyIllustration';
import { StudioCreationCard } from '@/components/StudioCreationCard';

const STATUS_FILTERS = ['All', 'Completed', 'Processing', 'Failed'] as const;
type StatusFilter = typeof STATUS_FILTERS[number];

export default function CreationsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: creations, loading, error, refetch } = useStudioCreations();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  const hasCreations = creations && creations.length > 0;

  const filteredCreations = creations?.filter((creation) => {
    if (statusFilter === 'All') return true;
    return creation.status === statusFilter.toUpperCase();
  });

  return (
    <div className="studio-creations-page">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">My Creations</h1>
          <p className="page-subtitle">All your generated artworks and designs.</p>
        </div>
      </div>

      <div className="studio-tabs">
        <button
          type="button"
          className={`studio-tab ${pathname === '/studio' || pathname.startsWith('/studio/templates') || pathname.startsWith('/studio/create') ? 'studio-tab-active' : ''}`}
          onClick={() => router.push('/studio')}
        >
          Explore
        </button>
        <button
          type="button"
          className={`studio-tab ${pathname === '/studio/creations' || pathname.startsWith('/studio/creations/') ? 'studio-tab-active' : ''}`}
          onClick={() => router.push('/studio/creations')}
        >
          My Creations
        </button>
      </div>

      {loading && !creations ? (
        <LoadingState variant="cards" count={3} />
      ) : error && !creations ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !hasCreations ? (
        <EmptyState
          icon={<StudioEmptyIllustration />}
          title="No creations yet"
          description="Choose a template and turn a memory into something you can keep."
          actionLabel="Explore Studio"
          onAction={() => router.push('/studio')}
        />
      ) : (
        <>
          <div className="filter-chips">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                className={`filter-chip ${statusFilter === status ? 'filter-chip-active' : ''}`}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredCreations && filteredCreations.length > 0 ? (
            <div className="studio-creations-grid">
              {filteredCreations.map((creation) => (
                <StudioCreationCard key={creation.id} creation={creation} />
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon={<StudioEmptyIllustration />}
              title="No creations match this filter"
              description="Try a different status filter."
            />
          )}
        </>
      )}
    </div>
  );
}
