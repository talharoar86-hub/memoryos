'use client';

import { useCallback, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { ApiError, Memory } from '@memoryos/api-client';
import { useMemory } from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { MemoriesEmptyIllustration } from '@/components/empty-states/MemoriesEmptyIllustration';
import { MemoryDetailHeader } from './MemoryDetailHeader';

export function useMemoryFlow() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || '');
  const state = useMemory(id);
  const back = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push(`/memories/${id}`);
  }, [router, id]);
  return {
    id,
    router,
    back,
    memory: state.data,
    loading: state.loading,
    error: state.error,
    refetch: state.refetch,
  };
}

export function MemoryFlowGate({
  title,
  loading,
  error,
  memory,
  onBack,
  onRetry,
  children,
}: {
  title: string;
  loading: boolean;
  error: ApiError | null;
  memory: Memory | null;
  onBack: () => void;
  onRetry: () => void;
  children: (memory: Memory) => ReactNode;
}) {
  if (loading && !memory) {
    return (
      <div className="memory-detail-page mdx mdx-flow" aria-busy="true" aria-label={`Loading ${title}`}>
        <MemoryDetailHeader onBack={onBack} title={title} />
        <div className="skeleton mdx-skel-title" />
        <div className="skeleton mdx-skel-line" />
        <div className="skeleton mdx-skel-hero" />
      </div>
    );
  }

  if (error || !memory) {
    const missing = !memory || error?.status === 404;
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <MemoryDetailHeader onBack={onBack} title={title} />
        {missing ? (
          <EmptyState
            icon={<MemoriesEmptyIllustration />}
            title="Memory not found"
            description="This memory may have been deleted or you don't have access to it."
            actionLabel="Back"
            onAction={onBack}
          />
        ) : (
          <ErrorState message="Something went wrong while opening this screen." onRetry={onRetry} />
        )}
      </div>
    );
  }

  return <>{children(memory)}</>;
}
