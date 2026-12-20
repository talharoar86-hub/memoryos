'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { Memory } from '@memoryos/api-client';
import {
  confidenceHint,
  fieldWasAi,
  formatMemoryDate,
  isImportedMemory,
  memoryConfidenceLabel,
  memoryEmotion,
  memoryPlace,
  memoryReviewState,
} from '@/lib/memoryExperience';
import {
  emotionMark,
  formatCompactMemoryDate,
  peopleLabel,
  personInitial,
  precisionCaption,
  normalizePrecision,
} from './format';

export function MemoryProvenance({ memory }: { memory: Memory }) {
  const imported = isImportedMemory(memory);
  const archived = memory.status === 'archived' || !!memory.isArchived;
  const review = memoryReviewState(memory);
  return (
    <p className={`mdx-provenance${imported ? ' mdx-provenance-imported' : ''}`}>
      <span className="mdx-kicker">{imported ? 'Imported' : 'Manual'}</span>
      <span className="mdx-kicker-sep" aria-hidden="true">·</span>
      <span className="mdx-kicker">{archived ? 'Archived' : 'Saved'}</span>
      <span className="mdx-kicker-sep" aria-hidden="true">·</span>
      <span className="mdx-kicker">{review}</span>
      {memory.visibility === 'PRIVATE' && (
        <>
          <span className="mdx-kicker-sep" aria-hidden="true">·</span>
          <span className="mdx-kicker">Private</span>
        </>
      )}
    </p>
  );
}

export function MemoryArchiveState({
  memory,
  onRestore,
  restoring,
}: {
  memory: Memory;
  onRestore: () => void;
  restoring?: boolean;
}) {
  const when = memory.archivedAt ? formatMemoryDate(memory.archivedAt, 'day') : '';
  return (
    <div className="mdx-archive" role="status">
      <div>
        <p className="mdx-archive-title">Archived</p>
        {when && <p className="mdx-archive-date">Archived {when}</p>}
      </div>
      <button type="button" className="mdx-text-btn" onClick={onRestore} disabled={restoring}>
        Restore
      </button>
    </div>
  );
}

export function MemoryTitle({ title }: { title: string }) {
  return <h1 className="mdx-title">{title}</h1>;
}

export function MemoryContext({
  memory,
  people,
}: {
  memory: Memory;
  people: string[];
}) {
  const dateLabel = formatMemoryDate(memory.date, memory.datePrecision);
  const names = peopleLabel(people);
  return (
    <div className="mdx-context">
      {memory.collectionName && (
        memory.relationshipId ? (
          <Link href={`/collection/${memory.relationshipId}`} className="mdx-collection">
            <CollectionMark />
            {memory.collectionName}
          </Link>
        ) : (
          <span className="mdx-collection">
            <CollectionMark />
            {memory.collectionName}
          </span>
        )
      )}
      {names && <p className="mdx-context-line">{names}</p>}
      {dateLabel && <p className="mdx-context-line">{dateLabel}</p>}
    </div>
  );
}

export function DetailCard({
  title,
  icon,
  children,
  id,
  tone = 'card',
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  id?: string;
  tone?: 'card' | 'soft';
}) {
  return (
    <section className="mdx-block" id={id}>
      <div className={tone === 'soft' ? 'mdx-side-panel' : 'mdx-card'}>
        <div className="mdx-card-head">
          {icon ? <span className="mdx-card-icon" aria-hidden="true">{icon}</span> : null}
          <h2 className="mdx-section-title">{title}</h2>
        </div>
        {children}
      </div>
    </section>
  );
}

export function MemoryStory({
  quote,
  speaker,
  description,
}: {
  quote: string;
  speaker?: string;
  description: string;
}) {
  if (!quote && !description) return null;
  return (
    <div className="mdx-story-block">
      {quote && (
        <blockquote className="mdx-quote">
          {quote}
          {speaker && <cite className="mdx-quote-speaker">{speaker}</cite>}
        </blockquote>
      )}
      {description && <p className="mdx-story">{description}</p>}
    </div>
  );
}

export function MemoryFacts({
  memory,
  people,
}: {
  memory: Memory;
  people: string[];
}) {
  const precision = normalizePrecision(memory.datePrecision);
  const dateValue = formatCompactMemoryDate(memory.date, memory.datePrecision);
  const place = memoryPlace(memory);
  const emotion = memoryEmotion(memory);
  const imported = isImportedMemory(memory);
  const rows: Array<{ key: FactKey; label: string; value: string; note?: string }> = [];
  if (dateValue) {
    rows.push({
      key: 'date',
      label: 'Date',
      value: dateValue,
      note: [precisionCaption(precision), fieldWasAi(memory, 'date') ? 'From conversation' : ''].filter(Boolean).join(' · '),
    });
  }
  if (place) rows.push({ key: 'place', label: 'Location', value: place, note: fieldWasAi(memory, 'place') ? 'From conversation' : undefined });
  if (people.length > 0) rows.push({ key: 'people', label: 'People', value: peopleLabel(people) });
  if (emotion) rows.push({ key: 'emotion', label: 'Emotion', value: emotion, note: fieldWasAi(memory, 'emotion') ? 'AI detected' : undefined });
  if (memory.collectionName) rows.push({ key: 'collection', label: 'Collection', value: memory.collectionName });
  rows.push({ key: 'source', label: 'Source', value: imported ? 'WhatsApp' : 'Added by you' });
  if (rows.length === 0) return null;
  return (
    <DetailCard title="Memory facts" icon={<FactsIcon />}>
      <dl className="mdx-facts">
        {rows.map((row) => (
          <div key={row.key} className="mdx-fact">
            <dt>
              <span className="mdx-fact-icon" aria-hidden="true"><FactIcon name={row.key} /></span>
              {row.label}
            </dt>
            <dd>
              {row.value}
              {row.note ? <span>{row.note}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    </DetailCard>
  );
}

export function MemoryFeelings({ memory }: { memory: Memory }) {
  const emotion = memoryEmotion(memory);
  const tags = memory.tags || [];
  if (!emotion && tags.length === 0) return null;
  return (
    <>
      {emotion && (
        <DetailCard title="Feelings in this memory" icon={<HeartIcon />}>
          <div className="mdx-feelings">
            <span className="mdx-feeling">
              <span aria-hidden="true">{emotionMark(emotion)}</span>
              {emotion}
            </span>
          </div>
        </DetailCard>
      )}
      {tags.length > 0 && (
        <DetailCard title="Tags" icon={<TagIcon />}>
          <MemoryTags tags={tags} />
        </DetailCard>
      )}
    </>
  );
}

export function MemoryPlaceCard({ memory }: { memory: Memory }) {
  const place = memoryPlace(memory);
  if (!place) return null;
  return (
    <DetailCard title="Where it happened" icon={<MapIcon />}>
      <div className="mdx-found">
        <p className="mdx-found-origin">
          <span className="mdx-found-mark"><PinIcon /></span>
          <span>{place}</span>
        </p>
        <Link href={`/memories/${memory.id}/location`} className="mdx-found-link">
          <span>Open location</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>
    </DetailCard>
  );
}

export function MemoryMetadataGrid({
  memory,
  people,
}: {
  memory: Memory;
  people: string[];
}) {
  const precision = normalizePrecision(memory.datePrecision);
  const dateValue = formatCompactMemoryDate(memory.date, memory.datePrecision);
  const caption = precisionCaption(precision);
  const place = memoryPlace(memory);
  const emotion = memoryEmotion(memory);
  const cells: Array<{ key: string; node: ReactNode }> = [];
  if (dateValue) cells.push({ key: 'date', node: <DateCell value={dateValue} caption={caption} ai={fieldWasAi(memory, 'date')} /> });
  if (place) cells.push({ key: 'place', node: <MemoryPlace value={place} ai={fieldWasAi(memory, 'place')} /> });
  if (emotion) cells.push({ key: 'emotion', node: <MemoryEmotion value={emotion} ai={fieldWasAi(memory, 'emotion')} /> });
  if (people.length > 0) cells.push({ key: 'people', node: <MemoryPeople names={people} ai={fieldWasAi(memory, 'people') || fieldWasAi(memory, 'participants')} /> });

  if (cells.length === 0) return null;
  return (
    <div className="mdx-meta-grid">
      {cells.map((cell) => (
        <div key={cell.key} className="mdx-meta-cell">{cell.node}</div>
      ))}
    </div>
  );
}

function DateCell({ value, caption, ai }: { value: string; caption: string; ai: boolean }) {
  return (
    <>
      <span className="mdx-meta-label">Date</span>
      <span className="mdx-meta-value">{value}</span>
      {(caption || ai) && (
        <span className="mdx-meta-note">{[caption, ai ? 'From conversation' : ''].filter(Boolean).join(' · ')}</span>
      )}
    </>
  );
}

export function MemoryPeople({ names, ai }: { names: string[]; ai?: boolean }) {
  const shown = names.slice(0, 3);
  return (
    <>
      <span className="mdx-meta-label">People</span>
      <span className="mdx-people">
        <span className="mdx-avatars" aria-hidden="true">
          {shown.map((name) => (
            <span key={name} className="mdx-avatar" title={name}>{personInitial(name)}</span>
          ))}
        </span>
        <span className="mdx-meta-value">{peopleLabel(names)}</span>
      </span>
      {ai && <span className="mdx-meta-note">AI suggested</span>}
    </>
  );
}

export function MemoryPlace({ value, ai }: { value: string; ai?: boolean }) {
  return (
    <>
      <span className="mdx-meta-label">Place</span>
      <span className="mdx-meta-value mdx-meta-with-icon">
        <PinIcon />
        {value}
      </span>
      {ai && <span className="mdx-meta-note">From conversation</span>}
    </>
  );
}

export function MemoryEmotion({ value, ai }: { value: string; ai?: boolean }) {
  return (
    <>
      <span className="mdx-meta-label">Emotion</span>
      <span className="mdx-emotion">
        <span aria-hidden="true">{emotionMark(value)}</span>
        {value}
      </span>
      {ai && <span className="mdx-meta-note">AI detected</span>}
    </>
  );
}

export function MemoryTags({ tags }: { tags: string[] }) {
  const [expanded, setExpanded] = useState(false);
  if (tags.length === 0) return null;
  const visible = expanded ? tags : tags.slice(0, 4);
  const extra = tags.length - 4;
  return (
    <div className="mdx-tags">
      {visible.map((tag) => (
        <span key={tag} className="mdx-tag">#{tag}</span>
      ))}
      {!expanded && extra > 0 && (
        <button type="button" className="mdx-tag mdx-tag-more" onClick={() => setExpanded(true)}>
          +{extra}
        </button>
      )}
    </div>
  );
}

export function MemorySourceCard({
  memory,
  messageCount,
  mediaCount,
  onViewEvidence,
}: {
  memory: Memory;
  messageCount: number | null;
  mediaCount: number | null;
  onViewEvidence?: () => void;
}) {
  if (!isImportedMemory(memory)) {
    return (
      <DetailCard title="How we found this" icon={<FoundIcon />}>
        <div className="mdx-found">
          <p className="mdx-found-origin">
            <span className="mdx-found-mark"><PersonMark /></span>
            <span>Added by you</span>
          </p>
        </div>
      </DetailCard>
    );
  }

  const confidence = memoryConfidenceLabel(memory);
  const messages = messageCount && messageCount > 0 ? messageCount : 0;
  const media = mediaCount && mediaCount > 0 ? mediaCount : 0;

  return (
    <DetailCard title="How we found this" icon={<FoundIcon />}>
      <div className="mdx-found">
        <p className="mdx-found-origin">
          <span className="mdx-found-mark mdx-found-mark-wa"><WhatsAppMark /></span>
          <span>Imported from WhatsApp</span>
        </p>
        {(messages > 0 || media > 0) && (
          <div className="mdx-found-counts">
            {messages > 0 && (
              <span><BubbleMark /> {messages} {messages === 1 ? 'message' : 'messages'}</span>
            )}
            {media > 0 && (
              <span><PhotoMark /> {media} media</span>
            )}
          </div>
        )}
        {confidence && <ConfidenceLine label={confidence} />}
        {onViewEvidence && (
          <button type="button" className="mdx-found-link" onClick={onViewEvidence}>
            <span>
              <EvidenceMark />
              View evidence
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </svg>
          </button>
        )}
      </div>
    </DetailCard>
  );
}

function ConfidenceLine({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const hint = confidenceHint();
  return (
    <div className="mdx-confidence-wrap">
      <p className="mdx-confidence">
        <span aria-hidden="true">✦</span>
        {label}
        <button
          type="button"
          className="mdx-info"
          aria-label="About confidence"
          aria-expanded={open}
          title={hint}
          onClick={() => setOpen((value) => !value)}
        >
          i
        </button>
      </p>
      {open && <p className="mdx-confidence-hint" role="note">{hint}</p>}
    </div>
  );
}

export function PeopleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c.6-3 2.8-4.5 6-4.5s5.4 1.5 6 4.5" />
      <circle cx="17" cy="9" r="2.2" />
      <path d="M16 14.6c2.2.3 3.8 1.4 4.5 4.4" />
    </svg>
  );
}

type FactKey = 'date' | 'place' | 'people' | 'emotion' | 'collection' | 'source';

function FactIcon({ name }: { name: FactKey }) {
  switch (name) {
    case 'date':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      );
    case 'place':
      return <PinIcon />;
    case 'people':
      return <PeopleIcon />;
    case 'emotion':
      return <HeartIcon />;
    case 'collection':
      return <CollectionMark />;
    case 'source':
      return <SourceIcon />;
    default: {
      const unreachable: never = name;
      return unreachable;
    }
  }
}

function FactsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M20 13l-7 7-9-9V4h7l9 9z" />
      <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FoundIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" />
    </svg>
  );
}

function WhatsAppMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3.2A8.7 8.7 0 0 0 4.6 16.3L3.4 20.6l4.4-1.1A8.7 8.7 0 1 0 12 3.2zm4.7 12.3c-.2.6-1.2 1.1-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.8-.2-1.4-.5-2.4-1-4-3.5-4.1-3.7-.1-.2-1-1.3-1-2.5s.6-1.8.9-2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5.2.6.7 2 .8 2.1.1.2.1.3 0 .5-.1.2-.2.3-.3.5l-.2.3c-.1.1-.2.3-.1.5.1.2.6 1 1.3 1.6.9.8 1.6 1 1.8 1.1.2.1.4.1.5-.1.1-.2.6-.7.8-.9.2-.2.3-.2.6-.1.2.1 1.5.7 1.8.8.2.1.4.2.4.3.1.2.1.8-.1 1.4z" />
    </svg>
  );
}

function PersonMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 19c.8-3.2 3.2-5 7-5s6.2 1.8 7 5" />
    </svg>
  );
}

function BubbleMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 16.5 4 20l3.8-1.2A8 8 0 1 0 6 16.5z" />
    </svg>
  );
}

function PhotoMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.4" />
      <path d="M7 16l3.2-3.2a1 1 0 0 1 1.4 0L16 17" />
    </svg>
  );
}

function EvidenceMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M8 7V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2" />
      <rect x="4" y="7" width="12" height="14" rx="2" />
    </svg>
  );
}

function SourceIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function CollectionMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
      <path d="M9 3v15M15 6v15" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.2" />
    </svg>
  );
}
