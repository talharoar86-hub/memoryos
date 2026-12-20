'use client';

import { useEffect, useState } from 'react';
import { apiClient, type AiUnderstanding, type ApiError } from '@memoryos/api-client';
import { DetailCard } from './MemoryOverview';

const UNAVAILABLE = 'AI understanding isn\'t available for this memory yet.';

export function MemoryUnderstanding({ memoryId }: { memoryId: string }) {
  const [analysis, setAnalysis] = useState<AiUnderstanding | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let polls = 0;

    function load(preparing = false) {
      apiClient.getMemoryUnderstanding(memoryId).then((result) => {
        if (cancelled) return;
        setAnalysis(result);
        setError(null);
        if (result.status === 'queued' && polls < 8) {
          polls += 1;
          timer = setTimeout(() => load(true), 2000);
        }
      }).catch((err: ApiError) => {
        if (!cancelled && !preparing) setError(err);
      });
    }

    load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [memoryId, reloadKey]);

  async function prepare() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const queued = await apiClient.prepareMemoryUnderstanding(memoryId);
      setAnalysis(queued);
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err as ApiError);
    } finally {
      setBusy(false);
    }
  }

  const restricted = error?.status === 403;

  const summary = analysis?.summary || analysis?.whyItMatters || '';
  const hasMore = Boolean(
    analysis?.available && (
      (analysis.summary && analysis.whyItMatters)
      || analysis.importance
      || analysis.milestoneType
      || analysis.themes.length > 0
      || analysis.confidence
      || analysis.insights.length > 0
    ),
  );

  return (
    <DetailCard title="AI Understanding" icon={<SparkIcon />}>
      <div id="ai-understanding">
      {!analysis && !error && <p className="mdx-sheet-note">Loading AI understanding.</p>}
      {restricted && <p className="mdx-restricted">This memory is private.</p>}
      {!restricted && error && <p className="mdx-source-line">{error.message}</p>}
      {analysis && !analysis.available && (
        <>
          <p className="mdx-source-line">{analysis.message || UNAVAILABLE}</p>
          {analysis.status !== 'queued' && (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { void prepare(); }}>
              {busy ? 'Preparing…' : 'Prepare AI understanding'}
            </button>
          )}
        </>
      )}
      {analysis?.available && (
        <div className="mdx-signal-list">
          {summary ? <p className="mdx-story">{summary}</p> : (
            <p className="mdx-source-line">No additional notes were stored for this memory.</p>
          )}
          {expanded && (
            <>
              {analysis.summary && analysis.whyItMatters && (
                <p><strong>Why this memory matters</strong><span>{analysis.whyItMatters}</span></p>
              )}
              {analysis.importance && (
                <p><strong>Importance</strong><span>{analysis.importance}</span></p>
              )}
              {analysis.milestoneType && (
                <p><strong>Milestone</strong><span>{analysis.milestoneType}</span></p>
              )}
              {analysis.themes.length > 0 && (
                <p><strong>Themes</strong><span>{analysis.themes.join(', ')}</span></p>
              )}
              {analysis.confidence && (
                <p><strong>Confidence</strong><span>{analysis.confidence}</span></p>
              )}
              {analysis.insights.length > 0 && (
                <>
                  <p><strong>MemoryOS noticed</strong></p>
                  {analysis.insights.map((insight) => <p key={insight.id}>{insight.text}</p>)}
                </>
              )}
              <p className="mdx-source-line">
                {[analysis.model, analysis.modelVersion, analysis.generatedAt ? new Date(analysis.generatedAt).toLocaleDateString() : null].filter(Boolean).join(' · ')}
              </p>
            </>
          )}
          {hasMore && (
            <button type="button" className="mdx-more" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
      )}
      </div>
    </DetailCard>
  );
}

function SparkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3l1.6 5.2L19 10l-5.4 1.8L12 17l-1.6-5.2L5 10l5.4-1.8L12 3z" />
      <path d="M18 14l.7 2.1L21 17l-2.3.8L18 20l-.7-2.2L15 17l2.3-.9L18 14z" />
    </svg>
  );
}
