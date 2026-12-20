'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import { useMemoryCandidates, useKeepMemoryCandidate, useHideMemoryCandidate, useDeleteMemoryCandidate, useGenerateStory, useKeepAllMemoryCandidates } from '@/hooks/useData';
import { useRelationship } from '@/contexts/RelationshipContext';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { MemoriesEmptyIllustration } from '@/components/empty-states/MemoriesEmptyIllustration';
import { confidenceHint } from '@/lib/memoryExperience';
import type { MemoryCandidate } from '@memoryos/api-client';

function reviewConfidence(value?: number | null): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const score = value > 0 && value < 1 ? Math.round(value * 100) : Math.round(value);
  if (score < 0 || score > 100) return null;
  if (score >= 75) return 'High confidence';
  if (score >= 45) return 'Medium confidence';
  return 'Needs review';
}

function reviewPeople(candidate: MemoryCandidate): string[] {
  const snapshot = candidate.aiMetadata?.participantSnapshot as { participants?: Array<{ displayName?: string }> } | undefined;
  if (!Array.isArray(snapshot?.participants)) return [];
  return snapshot.participants.map((person) => (person.displayName || '').trim()).filter(Boolean);
}

export const dynamic = 'force-dynamic';

function MemoryReviewPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const importId = searchParams.get('importId') || '';
  const relationshipId = searchParams.get('relationshipId') || '';
  const { relationship, ready } = useRelationship();
  const activeRelationshipId = relationshipId || relationship?.id || '';
  const candidateParams = importId
    ? { importId }
    : activeRelationshipId
      ? { relationshipId: activeRelationshipId }
      : undefined;
  const { data: candidatesData, loading, error, refetch: refetchCandidates } = useMemoryCandidates(
    candidateParams,
    candidateParams ? 3000 : 0
  );
  const { keep, loading: keeping } = useKeepMemoryCandidate();
  const { hide, loading: hiding } = useHideMemoryCandidate();
  const { remove: deleteCandidate, loading: deletingHidden } = useDeleteMemoryCandidate();
  const { generate: generateStory } = useGenerateStory();
  const { keepAll, loading: keepingAll } = useKeepAllMemoryCandidates();

  const [mounted, setMounted] = useState(false);
  const [reviewTotal, setReviewTotal] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);


  const candidates = candidatesData?.data || [];
  const totalCandidates = reviewTotal ?? candidates.length;
  const pendingCandidates = candidates.filter((candidate) => candidate.status === 'PENDING');
  const keptCount = candidates.filter((candidate) => candidate.status === 'KEPT').length;
  const hiddenCandidates = candidates.filter((candidate) => candidate.status === 'HIDDEN');
  const hiddenCount = hiddenCandidates.length;
  const reviewedCount = keptCount + hiddenCount;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (reviewTotal === null && candidatesData) {
      setReviewTotal(candidates.length);
    }
  }, [candidatesData, candidates.length, reviewTotal]);

  useEffect(() => {
    if (!relationshipId && relationship?.id) {
      const params = new URLSearchParams(searchParams.toString());
      params.set('relationshipId', relationship.id);
      router.replace(`/memories/review?${params.toString()}`);
    }
  }, [relationshipId, relationship, router, searchParams]);

  const handleKeepSelected = useCallback(async () => {
    const ids = selectedIds.filter((id) => pendingCandidates.some((candidate) => candidate.id === id));
    for (const id of ids) {
      await keep(id);
    }
    setSelectedIds([]);
    await refetchCandidates();
  }, [selectedIds, pendingCandidates, keep, refetchCandidates]);

  const handleKeepAll = useCallback(async () => {
    if (!importId && !activeRelationshipId) return;
    const result = await keepAll({
      importId: importId || '',
      relationshipId: activeRelationshipId || '',
    });
    if (result) {
      await refetchCandidates();
    }
  }, [importId, activeRelationshipId, keepAll, refetchCandidates]);

  const handleDeleteHidden = useCallback(async (id: string) => {
    const removed = await deleteCandidate(id);
    if (removed) await refetchCandidates();
  }, [deleteCandidate, refetchCandidates]);

  const handleBuildStory = useCallback(async () => {
    if (!activeRelationshipId) return;
    setGenerating(true);
    setGenerationError(null);
    try {
      // Collection-level story (sourceImportId = null); the label is the title.
      const storyResult = await generateStory(activeRelationshipId, null, `${keptCount} memories`);
      if (storyResult) {
        router.push(`/collection/${activeRelationshipId}/story/${storyResult.id}`);
      }
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
        ? err.message
        : 'Failed to generate story. Please try again.';
      setGenerationError(message);
    } finally {
      setGenerating(false);
    }
  }, [activeRelationshipId, keptCount, generateStory, router]);

  if (!mounted || !ready) {
    return (
      <div className="memory-review-page">
        <LoadingState variant="full" />
      </div>
    );
  }

  if (loading && !candidates.length) {
    return (
      <div className="memory-review-page">
        <LoadingState variant="cards" count={4} message="Finding the moment..." />
      </div>
    );
  }

  if (error && !candidates.length) {
    return (
      <div className="memory-review-page">
        <ErrorState message={error.message} onRetry={refetchCandidates} />
      </div>
    );
  }

  if (reviewTotal === 0 && !loading) {
    return (
      <div className="memory-review-page">
        <EmptyState
          icon={<MemoriesEmptyIllustration />}
          title="No meaningful memories were found yet."
          description="We couldn't find any memories in this chat. Try uploading a different conversation."
          actionLabel="Try Again"
          onAction={() => router.push('/create-story')}
          secondaryActionLabel="Return Home"
          onSecondaryAction={() => router.push('/home')}
        />
      </div>
    );
  }

  if (reviewTotal !== null && totalCandidates > 0 && pendingCandidates.length === 0) {
    return (
      <div className="memory-review-page">
        <div className="review-summary">
          <div className="review-summary-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <h1 className="review-summary-title">Your memories are ready.</h1>
          <p className="review-summary-subtitle">{keptCount} kept · {hiddenCount} hidden</p>

          {hiddenCandidates.length > 0 && (
            <details className="review-hidden-list">
              <summary>Hidden memories ({hiddenCandidates.length})</summary>
              <div className="review-hidden-items">
                {hiddenCandidates.map((candidate) => (
                  <div className="review-hidden-item" key={candidate.id}>
                    <span>{candidate.title}</span>
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleDeleteHidden(candidate.id)}
                      disabled={deletingHidden}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}

          {keptCount === 0 ? (
            <div className="review-summary-actions">
              <p className="review-summary-zero">You haven't kept any memories yet.</p>
              <button className="btn btn-primary" onClick={() => router.push('/memories/review')}>
                Review Memories
              </button>
              <button className="btn btn-secondary" onClick={() => router.push('/home')}>
                Return Home
              </button>
            </div>
          ) : (
            <div className="review-summary-actions">
              {generating ? (
                <LoadingState variant="full" />
              ) : (
                <>
                  <button className="btn btn-primary btn-lg" onClick={handleBuildStory}>
                    Build Our Story
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => router.push(`/memories?journey=ready&keptCount=${keptCount}&relationshipId=${activeRelationshipId}`)}
                  >
                    View Memories
                  </button>
                </>
              )}
              {generationError && (
                <div className="review-summary-error">
                  <ErrorState message={generationError} onRetry={handleBuildStory} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }


  return (
    <div className="memory-review-page">
      <div className="memory-review-header">
        <div>
          <h1 className="page-title">Your memories</h1>
          <p className="page-subtitle">We found these moments in your conversation. Review them before saving.</p>
        </div>
        <div className="memory-review-progress">
          <span className="memory-review-progress-text">
            Memory {Math.min(reviewedCount + 1, totalCandidates)} of {totalCandidates}
          </span>
          <div className="memory-review-progress-bar">
            <div
              className="memory-review-progress-fill"
              style={{ width: `${totalCandidates ? (reviewedCount / totalCandidates) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="memory-review-header-actions">
          {selectedIds.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={() => void handleKeepSelected()} disabled={keeping || hiding}>
              Keep selected
            </button>
          )}
          {importId && pendingCandidates.length > 1 && (
            <button
              className="btn btn-outline btn-sm"
              onClick={handleKeepAll}
              disabled={keepingAll || keeping || hiding || generating}
            >
              {keepingAll ? 'Keeping...' : 'Keep all visible'}
            </button>
          )}
        </div>
      </div>

      <div className="memory-review-list">
        {pendingCandidates.map((candidate) => {
          const people = reviewPeople(candidate);
          const confidence = reviewConfidence(candidate.confidence);
          const evidence = candidate.sourceMessageIds?.length || 0;
          return (
            <article className="memory-review-card" key={candidate.id}>
              <div className="memory-review-card-header">
                <label className="memory-review-select">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(candidate.id)}
                    aria-label={`Select ${candidate.title}`}
                    onChange={(e) => {
                      setSelectedIds((current) => e.target.checked
                        ? [...current, candidate.id]
                        : current.filter((id) => id !== candidate.id));
                    }}
                  />
                  Select
                </label>
                {confidence && (
                  <span className="memory-review-card-confidence" title={confidenceHint()}>
                    {confidence}
                  </span>
                )}
              </div>
              <h2 className="memory-review-card-title">{candidate.title}</h2>
              {candidate.eventDate && (
                <p className="memory-review-card-date">
                  {new Date(candidate.eventDate).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              )}
              {candidate.description && <p className="memory-review-card-description">{candidate.description}</p>}
              {people.length > 0 && <p className="memory-review-card-location">{people.join(' · ')}</p>}
              {evidence > 0 && (
                <p className="memory-review-source-indicator">
                  {evidence} message{evidence === 1 ? '' : 's'}
                </p>
              )}
              <div className="memory-review-card-actions">
                <button className="btn btn-secondary" onClick={() => void hide(candidate.id).then(() => refetchCandidates())} disabled={keeping || hiding}>
                  Hide
                </button>
                <button className="btn btn-primary" onClick={() => void keep(candidate.id).then(() => refetchCandidates())} disabled={keeping || hiding}>
                  Keep
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default function MemoryReviewPage() {
  return (
    <Suspense fallback={
      <div className="memory-review-page">
        <LoadingState variant="full" />
      </div>
    }>
      <MemoryReviewPageInner />
    </Suspense>
  );
}
