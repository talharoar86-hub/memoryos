'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiClient } from '@memoryos/api-client';
import { useUpdateMemoryFavorite } from '@/hooks/useData';
import { MemoryMediaLightbox } from './MemoryMediaLightbox';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';
import { mediaSourceKind, orderMemoryMedia, type MemoryMediaItem } from './format';
import { readMediaIndex, writeMediaIndex } from './sessionState';

export function MediaScreen() {
  const flow = useMemoryFlow();
  return (
    <MemoryFlowGate title="Media" loading={flow.loading} error={flow.error} memory={flow.memory} onBack={flow.back} onRetry={flow.refetch}>
      {(memory) => (
        <MediaBody
          memoryId={memory.id}
          collectionId={memory.relationshipId}
          media={orderMemoryMedia(memory.media)}
          title={memory.title}
          visibility={memory.visibility}
          isFavorite={!!memory.isFavorite}
          onBack={flow.back}
          onRefetch={flow.refetch}
        />
      )}
    </MemoryFlowGate>
  );
}

function MediaBody({
  memoryId,
  collectionId,
  media,
  title,
  visibility,
  isFavorite,
  onBack,
  onRefetch,
}: {
  memoryId: string;
  collectionId?: string | null;
  media: MemoryMediaItem[];
  title: string;
  visibility: 'PRIVATE' | 'SHARED';
  isFavorite: boolean;
  onBack: () => void;
  onRefetch: () => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = Number(searchParams.get('i'));
  const fallback = readMediaIndex(memoryId) ?? 0;
  const initial = Number.isInteger(requested) && requested >= 0 ? requested : fallback;
  const [index, setIndex] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [favorite, setFavorite] = useState(isFavorite);
  const { update } = useUpdateMemoryFavorite();

  function move(next: number) {
    const safe = media.length === 0 ? 0 : Math.min(Math.max(next, 0), media.length - 1);
    setIndex(safe);
    writeMediaIndex(memoryId, safe);
    const params = new URLSearchParams(searchParams.toString());
    params.set('i', String(safe));
    router.replace(`/memories/${memoryId}/media?${params.toString()}`, { scroll: false });
  }

  async function setCover(item: MemoryMediaItem) {
    if (busy || item.isCover || mediaSourceKind(item.source) !== 'memory') return;
    setBusy(true);
    try {
      await apiClient.setMemoryCover(memoryId, item.id);
      onRefetch();
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: MemoryMediaItem) {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.detachMemoryMedia(memoryId, item.id, mediaSourceKind(item.source));
      onRefetch();
    } finally {
      setBusy(false);
    }
  }

  if (media.length === 0) {
    return (
      <div className="memory-detail-page mdx mdx-flow">
        <p className="mdx-source-line">No media for this memory.</p>
        <button type="button" className="btn btn-secondary" onClick={onBack}>Back</button>
      </div>
    );
  }

  return (
    <MemoryMediaLightbox
      media={media}
      index={index}
      title={title}
      busy={busy}
      isFavorite={favorite}
      privacy={visibility}
      onClose={onBack}
      onIndex={move}
      onSetCover={(item) => { void setCover(item); }}
      onRemove={(item) => { void remove(item); }}
      pollHref={collectionId ? `/collection/${collectionId}/polls/new?memoryId=${memoryId}` : null}
      onFavorite={() => {
        const next = !favorite;
        setFavorite(next);
        void update(memoryId, next).then((saved) => {
          if (!saved) setFavorite(!next);
        });
      }}
    />
  );
}
