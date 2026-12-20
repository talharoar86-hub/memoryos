'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, fetchAuthenticatedBlob, type ApiError, type Memory, type MemoryExportJob } from '@memoryos/api-client';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';
import { exportErrorCopy, exportRequest } from './exportPhase';
import { readExportJobId, writeExportJobId } from './sessionState';

export function ExportPreviewScreen() {
  const flow = useMemoryFlow();
  return (
    <MemoryFlowGate title="Preview" loading={flow.loading} error={flow.error} memory={flow.memory} onBack={flow.back} onRetry={flow.refetch}>
      {(memory) => <PreviewBody memory={memory} onBack={flow.back} />}
    </MemoryFlowGate>
  );
}

function PreviewBody({ memory, onBack }: { memory: Memory; onBack: () => void }) {
  const router = useRouter();
  const memoryId = memory.id;
  const [job, setJob] = useState<MemoryExportJob | null | undefined>(undefined);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const jobId = readExportJobId(memoryId);
    if (!jobId) {
      setJob(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    apiClient.getMemoryExport(jobId).then(async (next) => {
      if (cancelled) return;
      setJob(next);
      if (next.status !== 'ready') return;
      const blob = await fetchAuthenticatedBlob(next.downloadUrl || `/api/exports/${next.jobId}/file`);
      if (cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch((err: ApiError) => {
      if (!cancelled) setError(err);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [memoryId]);

  if (job === undefined && !error) {
    return (
      <div className="memory-detail-page mdx mdx-flow" aria-busy="true">
        <MemoryDetailHeader onBack={onBack} title="Preview" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <MemoryDetailHeader onBack={() => router.push(`/memories/${memoryId}/export`)} title="Preview" />
        <section className="mdx-card" role="status">
          <h2 className="mdx-section-title">{error ? 'Preview unavailable' : 'No image yet'}</h2>
          <p className="mdx-source-line">{error ? exportErrorCopy(error.status, error.code) : 'Create a standard export first.'}</p>
          <button type="button" className="btn btn-primary" onClick={() => router.push(`/memories/${memoryId}/export`)}>Back to export</button>
        </section>
      </div>
    );
  }

  if (job.status !== 'ready' || !url) {
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <MemoryDetailHeader onBack={() => router.push(`/memories/${memoryId}/export`)} title="Preview" />
        <section className="mdx-card" role="status">
          <h2 className="mdx-section-title">{job.status === 'failed' ? 'Export failed' : 'Still preparing'}</h2>
          <p className="mdx-source-line">{job.status === 'failed' ? 'The image could not be created.' : `Progress ${job.progress}%`}</p>
          <button type="button" className="btn btn-primary" onClick={() => router.push(`/memories/${memoryId}/export`)}>Back to export</button>
        </section>
      </div>
    );
  }

  const readyJob = job;

  function download() {
    const anchor = document.createElement('a');
    anchor.href = url!;
    anchor.download = 'memory.png';
    anchor.click();
    setStatus('Download started.');
  }

  async function share() {
    const blob = await fetch(url!).then((response) => response.blob());
    const file = new File([blob], 'memory.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: memory.title });
      return;
    }
    if (navigator.share) await navigator.share({ title: memory.title });
    else setStatus('Sharing is not available. Download the image instead.');
  }

  async function regenerate() {
    setBusy(true);
    const created = await apiClient.createMemoryExport(memoryId, exportRequest(readyJob.tier));
    writeExportJobId(memoryId, created.jobId);
    router.push(`/memories/${memoryId}/export`);
  }

  return (
    <div className="memory-detail-page mdx mdx-flow">
      <MemoryDetailHeader onBack={onBack} title="Your memory" />
      <figure className="mdx-output">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={`Exported image of ${memory.title}`} />
      </figure>
      {status && <p className="mdx-sheet-note" role="status">{status}</p>}
      <div className="mdx-stack-actions mdx-output-actions">
        <button type="button" className="btn btn-primary" onClick={download}>Download</button>
        <button type="button" className="btn btn-secondary" onClick={() => { void share().catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setStatus('Sharing failed.');
        }); }}>Share</button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { void regenerate().catch(() => setStatus('A new export could not be started.')); }}>Regenerate</button>
        <button type="button" className="btn btn-secondary" onClick={onBack}>Close</button>
      </div>
    </div>
  );
}
