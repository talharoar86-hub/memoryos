'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, type ApiError, type ShareDocument } from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { ShareDocumentView } from '@/components/share/ShareDocumentView';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';
import { ShareSettingsSheet } from './ShareSettingsSheet';
import { cardFromShareDocument } from './shareCard';
import { holdShareArtifact } from './shareArtifact';
import { displayImageUrl } from './format';
import { apiShareVisibility } from './shareFlow';
import { readShareConfig, visibilityLabel, writeShareConfig, writeStoredShare, type ShareConfig } from './sessionState';

export function SharePreviewScreen() {
  const flow = useMemoryFlow();
  return (
    <MemoryFlowGate title="Share preview" loading={flow.loading} error={flow.error} memory={flow.memory} onBack={flow.back} onRetry={flow.refetch}>
      {() => <SharePreviewBody memoryId={flow.id} onBack={flow.back} />}
    </MemoryFlowGate>
  );
}

function ownerHero(hero: string | null): boolean {
  return Boolean(hero && (hero.startsWith('/api/media/chat/') || hero.startsWith('/api/user-media/')));
}

function SharePreviewBody({ memoryId, onBack }: { memoryId: string; onBack: () => void }) {
  const router = useRouter();
  const [config, setConfig] = useState<ShareConfig>(() => readShareConfig(memoryId));
  const [preview, setPreview] = useState<ShareDocument | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPreview(null);
    apiClient.previewMemoryShare(memoryId, { selection: config.selection }).then((document) => {
      if (!cancelled) setPreview(document);
    }).catch((err: Partial<ApiError>) => {
      if (!cancelled) setError(err.message || 'The share preview could not be loaded.');
    });
    return () => {
      cancelled = true;
    };
  }, [memoryId, config, reloadKey]);

  async function buildImage(): Promise<Blob> {
    if (!preview) throw new Error('Preview is not ready');
    const { renderMemoryCard } = await import('./exportCanvas');
    return renderMemoryCard(cardFromShareDocument(preview));
  }

  async function share() {
    if (busy || !preview) return;
    setBusy(true);
    setError(null);
    try {
      const created = await apiClient.createMemoryShare(memoryId, {
        visibility: apiShareVisibility(config.visibility),
        selection: config.selection,
      });
      writeStoredShare(memoryId, {
        shareId: created.shareId,
        shareUrl: created.shareUrl,
        visibility: created.visibility,
        expiresAt: created.expiresAt,
      });
      router.push(`/memories/${memoryId}/share/ready`);
    } catch (err) {
      const failure = err as Partial<ApiError>;
      setError(failure.message || 'Could not create the share.');
    } finally {
      setBusy(false);
    }
  }

  async function saveImage() {
    if (busy || !preview) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await buildImage();
      const url = holdShareArtifact(memoryId, blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'memory.png';
      anchor.click();
    } catch {
      setError('The share image could not be created.');
    } finally {
      setBusy(false);
    }
  }

  const hero = preview && ownerHero(preview.hero)
    ? (
      <AuthorizedMedia
        url={displayImageUrl(preview.hero as string)}
        mimeType="image/jpeg"
        alt=""
        className="mdx-editorial-hero"
        interactive={false}
        pending="skeleton"
        imageLoading="eager"
      />
    )
    : null;

  return (
    <div className="memory-detail-page mdx mdx-flow">
      <MemoryDetailHeader onBack={onBack} title="Preview" />
      <p className="mdx-sheet-note">This is the share document. {visibilityLabel(config.visibility)}.</p>
      {preview ? <ShareDocumentView document={preview} hero={hero} /> : <p className="mdx-sheet-note">Preparing the preview.</p>}
      {error && (
        <p className="mdx-source-line" role="alert">
          {error}{' '}
          <button type="button" className="mdx-link-btn" onClick={() => { setError(null); setReloadKey((value) => value + 1); }}>Retry</button>
        </p>
      )}
      <div className="mdx-sheet-actions">
        <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)} disabled={busy}>Edit content</button>
        <button type="button" className="btn btn-secondary" onClick={() => { void saveImage(); }} disabled={busy || !preview}>Save image</button>
        <button type="button" className="btn btn-primary" onClick={() => { void share(); }} disabled={busy || !preview}>
          {busy ? 'Creating…' : 'Create share'}
        </button>
      </div>
      {editing && (
        <ShareSettingsSheet
          initial={config}
          onClose={() => setEditing(false)}
          onContinue={(next) => {
            writeShareConfig(memoryId, next);
            setConfig(next);
            setError(null);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
