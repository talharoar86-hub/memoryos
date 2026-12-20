'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCollectionWrapped, useGenerateWrapped, invalidateCache } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { WrappedLibraryCard } from '@/components/WrappedLibraryCard';
import { withReturnTo } from '@/lib/returnTo';
import { apiClient, type WrappedCollectionOption } from '@memoryos/api-client';

/**
 * Pick the import this collection's Wrapped should be generated from.
 *
 * Wrapped remains IMPORT-LEVEL authoritative (see architecture decision):
 * analytics are derived from one chat import. Inside a collection we do NOT
 * show a picker — we auto-select the most-recent COMPLETED import so the
 * current collection context is used directly. Import traceability
 * (sourceImportId) is preserved.
 */
function pickPrimaryImport(options: WrappedCollectionOption[]): WrappedCollectionOption | null {
  const usable = options.filter((option) => {
    const status = (option.status || '').toUpperCase();
    if (option.messageCount > 0 || option.keptMemoryCount > 0) return status !== 'FAILED' || option.messageCount > 0;
    return status === 'COMPLETED' || status === 'PARTIAL' || status === 'CANDIDATES_READY';
  });
  const withMessages = usable.filter((option) => option.messageCount > 0);
  const pool = withMessages.length > 0 ? withMessages : usable;
  if (pool.length === 0) return null;
  return [...pool].sort((a, b) => {
    const at = a.importDate ? new Date(a.importDate).getTime() : 0;
    const bt = b.importDate ? new Date(b.importDate).getTime() : 0;
    return bt - at;
  })[0];
}

export default function CollectionWrappedPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const returnHere = `/collection/${id}/wrapped`;
  const { data, loading, error, refreshError, refetch } = useCollectionWrapped(id);
  const { generate, loading: generating } = useGenerateWrapped();
  const [genError, setGenError] = useState<string | null>(null);

  const handleCreate = useCallback(async () => {
    setGenError(null);
    // Fetch the collection's imports fresh and auto-select the primary one —
    // no collection picker, the collection is already known.
    let options: WrappedCollectionOption[] = [];
    try {
      const res = await apiClient.getWrappedCollections(id);
      options = res.data || [];
    } catch {
      setGenError('Could not load this collection. Please try again.');
      return;
    }
    const primary = pickPrimaryImport(options);
    if (!primary) {
      setGenError('Import a chat into this collection first to create a Wrapped.');
      return;
    }
    try {
      const result = await generate(id, primary.sourceImportId);
      if (result?.wrappedId) {
        invalidateCache(`wrapped:collection:${id}`);
        invalidateCache('wrapped:global');
        invalidateCache('home');
        invalidateCache(`collection:${id}`);
        const base = `/wrapped/processing?wrappedId=${result.wrappedId}&jobId=${result.jobId || ''}`;
        router.push(withReturnTo(base, returnHere));
        return;
      }
      setGenError('Could not create a Wrapped for this collection. Please try again.');
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
        ? err.message
        : 'Could not create a Wrapped for this collection. Please try again.';
      setGenError(message);
    }
  }, [generate, id, router, returnHere]);

  const handleRebuild = useCallback(async (sourceImportId: string) => {
    setGenError(null);
    try {
      const result = await generate(id, sourceImportId);
      if (result?.wrappedId) {
        invalidateCache(`wrapped:collection:${id}`);
        invalidateCache('wrapped:global');
        invalidateCache('home');
        invalidateCache(`collection:${id}`);
        const base = `/wrapped/processing?wrappedId=${result.wrappedId}&jobId=${result.jobId || ''}`;
        router.push(withReturnTo(base, returnHere));
        return;
      }
      setGenError('Could not create a Wrapped for this conversation. Please try again.');
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
        ? err.message
        : 'Could not create a Wrapped for this conversation. Please try again.';
      setGenError(message);
    }
  }, [generate, id, router, returnHere]);

  const refreshLibrary = useCallback(() => {
    invalidateCache(`wrapped:collection:${id}`);
    refetch();
  }, [id, refetch]);

  // Support the create hub deep-link (?create=1) by starting generation directly
  // — no collection picker, since the collection is already known.
  const createParam = searchParams.get('create');
  useEffect(() => {
    if (createParam === '1' && !generating) {
      void handleCreate();
    }
    // Intentionally run once on mount for the deep-link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createParam]);

  const hasWrapped = !!data && data.length > 0;

  return (
    <>
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">Wrapped</h1>
          <p className="page-subtitle">Your year in memories, beautifully wrapped</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={generating}
          onClick={() => void handleCreate()}
        >
          {generating ? 'Creating…' : hasWrapped ? 'Regenerate Wrapped' : 'Create Wrapped'}
        </button>
      </div>
      {genError && <p role="alert" className="error-message">{genError}</p>}
      {refreshError && <p role="status">Couldn't refresh. <button type="button" className="btn btn-secondary" onClick={refetch}>Retry</button></p>}
      {loading && !data ? (
        <LoadingState variant="cards" count={2} />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !hasWrapped ? (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden>✨</span>
          <h3 className="empty-state-title">No Wrapped yet</h3>
          <p className="empty-state-text">Create your first Wrapped to see your memories transformed into a beautiful year-in-review story.</p>
          <div className="empty-state-actions">
            <button className="btn btn-primary" onClick={() => void handleCreate()}>Create Wrapped</button>
          </div>
        </div>
      ) : (
        <div className="wrapped-grid">
          {data.map((item, index) => {
            const generatingThis = (item.status || '').toUpperCase();
            const inProgress = generatingThis === 'QUEUED' || generatingThis === 'PENDING' || generatingThis === 'PROCESSING' || generatingThis === 'ANALYZING' || generatingThis === 'GENERATING';
            const href = inProgress
              ? withReturnTo(`/wrapped/processing?wrappedId=${item.id}`, returnHere)
              : withReturnTo(`/collection/${id}/wrapped/${item.id}`, returnHere);
            return (
              <WrappedLibraryCard
                key={item.id}
                item={item}
                latest={index === 0}
                href={href}
                busy={generating}
                onRegenerate={(sourceImportId) => void handleRebuild(sourceImportId)}
                onChanged={refreshLibrary}
              />
            );
          })}
        </div>
      )}
    </>
  );
}