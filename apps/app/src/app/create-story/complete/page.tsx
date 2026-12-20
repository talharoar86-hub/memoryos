'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import { useImportStatus, useMemoryCandidates } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export const dynamic = 'force-dynamic';

function AnalysisCompletePageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const importId = searchParams.get('importId') || '';
  const { data: status, loading, error, refetch } = useImportStatus(importId, importId ? 2000 : 0);
  const { data: candidatesData } = useMemoryCandidates(importId ? { importId } : undefined);
  const candidateCount = candidatesData?.meta.total || 0;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleParticipants = useCallback(() => {
    router.push(`/create-story/participants?importId=${importId}`);
  }, [router, importId]);

  if (!mounted || !importId) {
    return (
      <div className="analysis-complete-page">
        <LoadingState variant="full" />
      </div>
    );
  }

  if (loading && !status) {
    return (
      <div className="analysis-complete-page">
        <LoadingState variant="full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="analysis-complete-page">
        <div className="analysis-complete-content">
          <h1 className="analysis-complete-title">Something went wrong</h1>
          <p className="analysis-complete-subtitle">{error.message}</p>
          <div className="analysis-complete-actions">
            <button className="btn btn-primary" onClick={() => refetch()}>Try Again</button>
            <button className="btn btn-secondary" onClick={() => router.push('/create-story')}>Upload Another Chat</button>
          </div>
        </div>
      </div>
    );
  }

  if (status?.status === 'FAILED') {
    return (
      <div className="analysis-complete-page">
        <div className="analysis-complete-content">
          <h1 className="analysis-complete-title">We couldn't process your chat.</h1>
          <p className="analysis-complete-subtitle">{status.errorMessage || 'Something went wrong during processing.'}</p>
          <div className="analysis-complete-actions">
            <button className="btn btn-primary" onClick={() => router.push('/create-story')}>Try Again</button>
            <button className="btn btn-secondary" onClick={() => router.push('/create-story')}>Upload Another Chat</button>
          </div>
        </div>
      </div>
    );
  }

  if (status?.status === 'COMPLETED') {
    return (
      <div className="analysis-complete-page">
        <div className="analysis-complete-content">
          <div className="analysis-complete-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#2D8A5E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
        <h1 className="analysis-complete-title">Found {candidateCount} meaningful moment{candidateCount === 1 ? '' : 's'}</h1>
        <p className="analysis-complete-subtitle">
          Confirm the people in your chat, then review each moment and decide what belongs in your story.
        </p>
        <div className="analysis-complete-actions">
          <button className="btn btn-primary btn-lg" onClick={handleParticipants}>
            Confirm Names
          </button>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="analysis-complete-page">
      <LoadingState variant="full" />
    </div>
  );
}

export default function AnalysisCompletePage() {
  return (
    <Suspense fallback={
      <div className="analysis-complete-page">
        <LoadingState variant="full" />
      </div>
    }>
      <AnalysisCompletePageInner />
    </Suspense>
  );
}
