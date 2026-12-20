'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Memory } from '@memoryos/api-client';
import { MemoryCollaborationPanel } from '@/components/MemoryCollaborationPanel';
import { MemoryDiscussion } from './MemoryDiscussion';
import { asMemoryQuotes } from '@/lib/memoryQuotes';
import { isImportedMemory, memoryEvidenceCount, memoryPeople } from '@/lib/memoryExperience';
import { withReturnTo } from '@/lib/returnTo';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import {
  MemoryArchiveState,
  MemoryContext,
  MemoryFacts,
  MemoryFeelings,
  DetailCard,
  MemoryPlaceCard,
  MemoryProvenance,
  MemorySourceCard,
  PeopleIcon,
  MemoryStory,
  MemoryTitle,
} from './MemoryOverview';
import { MemoryHero, MemoryMediaStrip } from './MemoryHero';
import { MemoryEvidence } from './MemoryEvidence';
import { MemoryUnderstanding } from './MemoryUnderstanding';
import { LazyRelatedMemories, WhenNear } from './LazyRelatedMemories';
import { MemoryActionsSheet } from './MemoryActionsSheet';
import { AddToStorySheet } from './AddToStorySheet';
import { AddToWrappedSheet } from './AddToWrappedSheet';
import { SendToStudioSheet } from './SendToStudioSheet';
import { ShareSettingsSheet } from './ShareSettingsSheet';
import { ExportOptionsSheet } from './ExportOptionsSheet';
import { coverMediaIndex, orderMemoryMedia, personInitial, type MemoryMediaItem } from './format';
import { readMediaIndex, readShareConfig, writeExportTier, writeMediaIndex, writeShareConfig } from './sessionState';
import { useDetailScroll } from './useDetailScroll';

type SheetName = 'actions' | 'story' | 'wrapped' | 'studio' | 'share' | 'export' | null;

export function MemoryDetailScreen({
  memory,
  returnTo,
  isFavorite,
  favoriteLoading,
  restoring,
  onBack,
  onFavorite,
  onEdit,
  onArchive,
  onDelete,
}: {
  memory: Memory;
  returnTo: string;
  isFavorite: boolean;
  favoriteLoading: boolean;
  restoring: boolean;
  onBack: () => void;
  onFavorite: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const imported = isImportedMemory(memory);
  const archived = memory.status === 'archived' || !!memory.isArchived;
  const ordered = useMemo(() => orderMemoryMedia(memory.media), [memory.media]);
  const [heroIndex, setHeroIndex] = useState(() => coverMediaIndex(ordered));
  const [sheet, setSheet] = useState<SheetName>(null);
  const openedMemoryId = useRef(memory.id);
  useDetailScroll(`memory:${memory.id}`);

  useEffect(() => {
    if (openedMemoryId.current === memory.id) return;
    openedMemoryId.current = memory.id;
    const saved = readMediaIndex(memory.id);
    setHeroIndex(saved ?? coverMediaIndex(orderMemoryMedia(memory.media)));
    setSheet(null);
  }, [memory.id, memory.media]);

  useEffect(() => {
    const saved = readMediaIndex(memory.id);
    if (saved != null && saved < ordered.length) setHeroIndex(saved);
  }, [memory.id, ordered.length]);

  const quotes = asMemoryQuotes(memory.quotes);
  const quote = quotes[0]?.text?.trim() || '';
  const description = (memory.description || '').trim();
  const story = description && description !== quote ? description : (quote ? '' : description);
  const people = memoryPeople(memory);
  const messageCount = memoryEvidenceCount(memory);
  const mediaCount = ordered.length > 0 ? ordered.length : null;

  function openMedia(index: number) {
    writeMediaIndex(memory.id, index);
    setHeroIndex(index);
    router.push(withReturnTo(`/memories/${memory.id}/media?i=${index}`, returnTo));
  }

  function prefetch(path: string) {
    router.prefetch(path);
  }

  const heroOverlay = ordered.length > 0 ? (
    <div className="mdx-hero-shade">
      <span className="mdx-hero-kicker">{imported ? 'Imported memory' : 'Memory'}</span>
      <h1 className="mdx-hero-title">{memory.title}</h1>
      <MemoryContext memory={memory} people={[]} />
      {quote && <p className="mdx-hero-quote">“{quote}”</p>}
    </div>
  ) : null;

  return (
    <div className="memory-detail-page mdx">
      <MemoryDetailHeader
        onBack={onBack}
        onFavorite={onFavorite}
        onShare={() => setSheet('share')}
        isFavorite={isFavorite}
        favoriteLoading={favoriteLoading}
        onOpenMenu={() => setSheet('actions')}
      />
      {archived && (
        <MemoryArchiveState memory={memory} onRestore={onArchive} restoring={restoring} />
      )}
      <MemoryHero
        media={ordered}
        index={heroIndex}
        title={memory.title}
        onIndex={(index) => {
          setHeroIndex(index);
          writeMediaIndex(memory.id, index);
        }}
        onOpen={openMedia}
        overlay={heroOverlay}
      />
      {ordered.length === 0 && (
        <div className="mdx-intro">
          <MemoryProvenance memory={memory} />
          <MemoryTitle title={memory.title} />
          <MemoryContext memory={memory} people={people} />
        </div>
      )}
      <MemoryStory quote={ordered.length === 0 ? quote : ''} speaker={quotes[0]?.speaker || undefined} description={story} />
      <MemoryDiscussion memoryId={memory.id} collectionId={memory.relationshipId} />
      <MemoryFacts memory={memory} people={people} />
      {people.length > 0 && (
        <DetailCard title="People in this memory" icon={<PeopleIcon />}>
          <div className="mdx-people-list">
            {people.map((name) => (
              <span key={name} className="mdx-person">
                <span className="mdx-avatar" aria-hidden="true">{personInitial(name)}</span>
                {name}
              </span>
            ))}
          </div>
        </DetailCard>
      )}
      <WhenNear label="Loading your side" fallback={<div className="skeleton mdx-skel-line" />}>
        <MemoryCollaborationPanel memoryId={memory.id} />
      </WhenNear>
      <WhenNear label="Loading AI understanding" fallback={<div className="skeleton mdx-skel-line" />}>
        <MemoryUnderstanding memoryId={memory.id} />
      </WhenNear>
      <MemorySourceCard
        memory={memory}
        messageCount={messageCount}
        mediaCount={mediaCount}
        onViewEvidence={imported ? () => router.push(`/memories/${memory.id}/evidence`) : undefined}
      />
      {imported && (
        <MemoryEvidence
          media={ordered}
          href={`/memories/${memory.id}/evidence`}
          onOpen={openMedia}
          onIntent={() => prefetch(`/memories/${memory.id}/evidence`)}
        />
      )}
      <MemoryMediaStrip
        media={ordered}
        activeIndex={heroIndex}
        onOpen={openMedia}
      />
      <MemoryPlaceCard memory={memory} />
      <MemoryFeelings memory={memory} />
      <LazyRelatedMemories memory={memory} returnTo={returnTo} />

      {sheet === 'actions' && (
        <MemoryActionsSheet
          archived={archived}
          onClose={() => setSheet(null)}
          onEdit={onEdit}
          onAddToStory={() => setSheet('story')}
          onAddToWrapped={() => setSheet('wrapped')}
          onStudio={() => setSheet('studio')}
          onShare={() => setSheet('share')}
          onRequest={memory.relationshipId ? () => router.push(`/collection/${memory.relationshipId}/requests/new?memoryId=${memory.id}`) : undefined}
          onExport={() => setSheet('export')}
          onArchive={onArchive}
          onDelete={onDelete}
        />
      )}
      {sheet === 'story' && <AddToStorySheet memory={memory} onClose={() => setSheet(null)} />}
      {sheet === 'wrapped' && <AddToWrappedSheet memory={memory} onClose={() => setSheet(null)} />}
      {sheet === 'studio' && <SendToStudioSheet memoryId={memory.id} onClose={() => setSheet(null)} />}
      {sheet === 'share' && (
        <ShareSettingsSheet
          initial={readShareConfig(memory.id)}
          onClose={() => setSheet(null)}
          onContinue={(config) => {
            writeShareConfig(memory.id, config);
            setSheet(null);
            router.push(`/memories/${memory.id}/share`);
          }}
        />
      )}
      {sheet === 'export' && (
        <ExportOptionsSheet
          onClose={() => setSheet(null)}
          onSelect={(tier) => {
            writeExportTier(memory.id, tier);
            setSheet(null);
            router.push(`/memories/${memory.id}/export`);
          }}
        />
      )}
    </div>
  );
}

export function MemoryDetailSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <div className="memory-detail-page mdx" aria-busy="true" aria-label="Loading memory">
      <MemoryDetailHeader onBack={onBack} />
      <div className="skeleton mdx-skel-line mdx-skel-short" />
      <div className="skeleton mdx-skel-title" />
      <div className="skeleton mdx-skel-line" />
      <div className="skeleton mdx-skel-hero" />
      <div className="skeleton mdx-skel-line" />
      <div className="skeleton mdx-skel-line mdx-skel-short" />
      <div className="mdx-meta-grid">
        <div className="skeleton mdx-skel-cell" />
        <div className="skeleton mdx-skel-cell" />
        <div className="skeleton mdx-skel-cell" />
        <div className="skeleton mdx-skel-cell" />
      </div>
    </div>
  );
}
