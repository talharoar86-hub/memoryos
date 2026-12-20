'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, fetchAuthenticatedBlob, type ApiError, type ExportEntitlements, type ExportTier, type Memory } from '@memoryos/api-client';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';
import { EXPORT_PHASES, exportErrorCopy, exportPhase } from './exportPhase';
import { exportTierLabel, readExportTier } from './sessionState';
import { useExportJob } from './useExportJob';

export function ExportScreen() {
  const flow = useMemoryFlow();
  return (
    <MemoryFlowGate title="Export" loading={flow.loading} error={flow.error} memory={flow.memory} onBack={flow.back} onRetry={flow.refetch}>
      {(memory) => <ExportBody memory={memory} onBack={flow.back} />}
    </MemoryFlowGate>
  );
}

function ExportBody({ memory, onBack }: { memory: Memory; onBack: () => void }) {
  const router = useRouter();
  const tier = readExportTier(memory.id);
  const [entitlements, setEntitlements] = useState<ExportEntitlements | null>(null);
  const [entitlementError, setEntitlementError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiClient.getExportEntitlements().then((result) => {
      if (!cancelled) {
        setEntitlements(result);
        setEntitlementError(null);
      }
    }).catch((err: ApiError) => {
      if (!cancelled) setEntitlementError(err);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (entitlementError) {
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <MemoryDetailHeader onBack={onBack} title="Export" />
        <section className="mdx-card" role="alert">
          <h2 className="mdx-section-title">Export could not be checked</h2>
          <p className="mdx-source-line">{exportErrorCopy(entitlementError.status, entitlementError.code)}</p>
          <button type="button" className="btn btn-primary" onClick={() => setAttempt((current) => current + 1)}>Retry</button>
        </section>
      </div>
    );
  }

  if (!entitlements) {
    return (
      <div className="memory-detail-page mdx mdx-flow" aria-busy="true">
        <MemoryDetailHeader onBack={onBack} title="Export" />
        <div className="skeleton mdx-skel-line" />
      </div>
    );
  }

  if (!entitlements[tier].available) {
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <MemoryDetailHeader onBack={onBack} title="Export" />
        <section className="mdx-card mdx-locked" role="status">
          <p className="mdx-locked-kicker">Coming soon</p>
          <h2>{exportTierLabel(tier)} is not available</h2>
          <p>This quality is a future upgrade. Standard export is available now.</p>
          <button type="button" className="btn btn-primary" onClick={onBack}>Back</button>
        </section>
      </div>
    );
  }

  return <ExportJob memory={memory} tier={tier} onBack={onBack} onPreview={() => router.push(`/memories/${memory.id}/export/preview`)} />;
}

function ExportJob({
  memory,
  tier,
  onBack,
  onPreview,
}: {
  memory: Memory;
  tier: ExportTier;
  onBack: () => void;
  onPreview: () => void;
}) {
  const { job, error, starting, regenerate } = useExportJob(memory.id, true, tier);
  const [actionError, setActionError] = useState<string | null>(null);
  const current = job ? exportPhase(job.status, job.progress) : 'Preparing your memory';
  const failed = job?.status === 'failed';
  const ready = job?.status === 'ready';
  const waiting = !failed && !ready;

  async function fileBlob() {
    if (!job) return null;
    return fetchAuthenticatedBlob(job.downloadUrl || `/api/exports/${job.jobId}/file`);
  }

  async function shareReady() {
    const blob = await fileBlob();
    if (!blob) return;
    const file = new File([blob], 'memory.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: memory.title });
      return;
    }
    if (navigator.share) await navigator.share({ title: memory.title, text: memory.title });
    else setActionError('Sharing is not available. Download the image instead.');
  }

  async function download() {
    const blob = await fileBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'memory.png';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="memory-detail-page mdx mdx-flow">
      <MemoryDetailHeader onBack={onBack} title="Export" />
      {waiting && !error && (
        <section className="mdx-card" aria-busy={starting || job?.status !== 'ready'} aria-live="polite">
          <h2 className="mdx-section-title">{current}</h2>
          {job && <p className="mdx-source-line">Progress {job.progress}%</p>}
          <ol className="mdx-steps">
            {EXPORT_PHASES.map((item) => (
              <li key={item} className={item === current ? 'mdx-step-current' : undefined} aria-current={item === current ? 'step' : undefined}>{item}</li>
            ))}
          </ol>
        </section>
      )}
      {error && (
        <section className="mdx-card" role="alert">
          <h2 className="mdx-section-title">Export could not be loaded</h2>
          <p className="mdx-source-line">{exportErrorCopy(error.status, error.code)}</p>
          <button type="button" className="btn btn-primary" onClick={regenerate}>Retry</button>
        </section>
      )}
      {failed && !error && (
        <section className="mdx-card" role="alert">
          <h2 className="mdx-section-title">Export failed</h2>
          <p className="mdx-source-line">The image could not be created.</p>
          <button type="button" className="btn btn-primary" onClick={regenerate}>Retry</button>
        </section>
      )}
      {ready && job && (
        <section className="mdx-ready">
          <p className="mdx-ready-mark" aria-hidden="true">✓</p>
          <h2>Your memory is ready</h2>
          <p className="mdx-source-line">Standard image</p>
          {actionError && <p className="mdx-sheet-note" role="status">{actionError}</p>}
          <div className="mdx-stack-actions">
            <button type="button" className="btn btn-primary" onClick={onPreview}>Preview</button>
            <button type="button" className="btn btn-secondary" onClick={() => { void download().catch(() => setActionError('The download could not be started.')); }}>Download</button>
            <button type="button" className="btn btn-secondary" onClick={() => { void shareReady().catch((err: unknown) => {
              if (err instanceof DOMException && err.name === 'AbortError') return;
              setActionError('Sharing failed.');
            }); }}>Share</button>
            <button type="button" className="btn btn-secondary" onClick={regenerate}>Regenerate</button>
          </div>
        </section>
      )}
    </div>
  );
}
