'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, type ApiError, type ShareDocument } from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { ShareDocumentView } from '@/components/share/ShareDocumentView';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';
import { displayImageUrl } from './format';
import { cardFromShareDocument } from './shareCard';
import { holdShareArtifact, readShareArtifact } from './shareArtifact';
import { readStoredShare, visibilityLabel, type StoredShare } from './sessionState';

function readyVisibility(visibility: StoredShare['visibility']): string {
  switch (visibility) {
    case 'private':
      return visibilityLabel('only_me');
    case 'members':
      return visibilityLabel('collection');
    case 'link':
    case 'external':
      return visibilityLabel('link');
    default: {
      const unreachable: never = visibility;
      return unreachable;
    }
  }
}

export function ShareReadyScreen() {
  const flow = useMemoryFlow();
  return (
    <MemoryFlowGate title="Ready to share" loading={flow.loading} error={flow.error} memory={flow.memory} onBack={flow.back} onRetry={flow.refetch}>
      {() => <ShareReadyBody memoryId={flow.id} onDone={() => flow.router.push(`/memories/${flow.id}`)} />}
    </MemoryFlowGate>
  );
}

function absoluteShareUrl(share: StoredShare): string | null {
  if (!share.shareUrl) return null;
  return `${window.location.origin}${share.shareUrl}`;
}

function ShareReadyBody({ memoryId, onDone }: { memoryId: string; onDone: () => void }) {
  const router = useRouter();
  const [stored, setStored] = useState<StoredShare | null | undefined>(undefined);
  const [preview, setPreview] = useState<ShareDocument | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [revoked, setRevoked] = useState(false);

  useEffect(() => {
    const current = readStoredShare(memoryId);
    setStored(current);
    if (!current) return;
    let cancelled = false;
    apiClient.getMemoryShare(memoryId, current.shareId).then((result) => {
      if (!cancelled) setPreview(result.preview);
    }).catch(() => {
      if (!cancelled) setStatus('The share could not be loaded.');
    });
    return () => {
      cancelled = true;
    };
  }, [memoryId]);

  async function shareLink() {
    if (!stored) return;
    const url = absoluteShareUrl(stored);
    if (!url) {
      setStatus(stored.visibility === 'members'
        ? 'People in this collection open this memory from the collection. There is no public link.'
        : 'This share stays with you. There is no public link.');
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: preview?.title || 'Memory', url });
        setStatus('Shared.');
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setStatus('Sharing failed.');
    }
  }

  async function copyLink() {
    if (!stored) return;
    const url = absoluteShareUrl(stored);
    if (!url || revoked) {
      setStatus('There is no public link for this share.');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch {
      setStatus('Could not copy the link.');
    }
  }

  async function saveImage() {
    const existing = readShareArtifact(memoryId);
    if (existing) {
      const anchor = document.createElement('a');
      anchor.href = existing.url;
      anchor.download = 'memory.png';
      anchor.click();
      setStatus('Image saved.');
      return;
    }
    if (!preview) {
      setStatus('Nothing is ready to save.');
      return;
    }
    try {
      const { renderMemoryCard } = await import('./exportCanvas');
      const blob = await renderMemoryCard(cardFromShareDocument(preview));
      const url = holdShareArtifact(memoryId, blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'memory.png';
      anchor.click();
      setStatus('Image saved.');
    } catch {
      setStatus('The share image could not be created.');
    }
  }

  async function stopSharing() {
    if (!stored || revoked) return;
    try {
      await apiClient.revokeMemoryShare(memoryId, stored.shareId);
      setRevoked(true);
      setStatus('Share revoked.');
    } catch (err) {
      const failure = err as Partial<ApiError>;
      setStatus(failure.message || 'Could not revoke this share.');
    }
  }

  if (stored === undefined) {
    return (
      <div className="memory-detail-page mdx mdx-flow" aria-busy="true">
        <MemoryDetailHeader onBack={() => router.push(`/memories/${memoryId}`)} title="Ready to share" />
      </div>
    );
  }

  if (!stored) {
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <MemoryDetailHeader onBack={() => router.push(`/memories/${memoryId}/share`)} title="Ready to share" />
        <section className="mdx-card" role="alert">
          <h2 className="mdx-section-title">Share was not created</h2>
          <p className="mdx-source-line">Go back to the preview and create the share.</p>
          <button type="button" className="btn btn-primary" onClick={() => router.push(`/memories/${memoryId}/share`)}>Retry</button>
        </section>
      </div>
    );
  }

  const hero = preview?.hero && (preview.hero.startsWith('/api/media/chat/') || preview.hero.startsWith('/api/user-media/'))
    ? (
      <AuthorizedMedia
        url={displayImageUrl(preview.hero)}
        mimeType="image/jpeg"
        alt=""
        className="mdx-ready-thumb"
        interactive={false}
        pending="skeleton"
        imageLoading="lazy"
      />
    )
    : <span className="mdx-ready-thumb" />;

  return (
    <div className="memory-detail-page mdx mdx-flow">
      <MemoryDetailHeader onBack={() => router.push(`/memories/${memoryId}`)} title="Ready to share" />
      <section className="mdx-ready">
        <p className="mdx-ready-mark" aria-hidden="true">✓</p>
        <h2>{revoked ? 'Share revoked' : 'Share available'}</h2>
        <div className="mdx-ready-row">
          {hero}
          <div>
            <p className="mdx-ready-title">{preview?.title || 'Memory'}</p>
            <p className="mdx-source-line">{readyVisibility(stored.visibility)}</p>
            {stored.expiresAt && !revoked && (
              <p className="mdx-source-line">Expires {new Date(stored.expiresAt).toLocaleDateString()}</p>
            )}
          </div>
        </div>
      </section>
      {preview && <ShareDocumentView document={preview} />}
      {status && <p className="mdx-sheet-note" role="status">{status}</p>}
      <div className="mdx-stack-actions">
        <button type="button" className="btn btn-primary" onClick={() => { void shareLink(); }} disabled={revoked}>Share</button>
        {stored.shareUrl && (
          <button type="button" className="btn btn-secondary" onClick={() => { void copyLink(); }} disabled={revoked}>Copy link</button>
        )}
        <button type="button" className="btn btn-secondary" onClick={() => { void saveImage(); }}>Save image</button>
        <button type="button" className="btn btn-secondary" onClick={() => { void stopSharing(); }} disabled={revoked}>Stop sharing</button>
        <button type="button" className="btn btn-secondary" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}
