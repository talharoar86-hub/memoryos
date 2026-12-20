'use client';

import type { ReactNode } from 'react';
import type { Memory } from '@memoryos/api-client';
import { formatMemoryDate, locationView, type LocationConfidence } from '@/lib/memoryExperience';
import { DetailCard } from './MemoryOverview';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';

function stateLabel(state: LocationConfidence): string {
  switch (state) {
    case 'confirmed':
      return 'Confirmed location';
    case 'inferred':
      return 'Inferred location';
    case 'unavailable':
      return 'Location unavailable';
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}

export function LocationScreen() {
  const { memory, loading, error, refetch, back } = useMemoryFlow();
  return (
    <MemoryFlowGate title="Where it happened" loading={loading} error={error} memory={memory} onBack={back} onRetry={refetch}>
      {(item) => <LocationBody memory={item} onBack={back} />}
    </MemoryFlowGate>
  );
}

function LocationBody({ memory, onBack }: { memory: Memory; onBack: () => void }) {
  const view = locationView(memory);
  const date = formatMemoryDate(memory.date, memory.datePrecision);
  const title = view.place && view.state === 'unavailable' ? 'Saved place' : stateLabel(view.state);
  const coords = memory.locationDetail?.latitude != null && memory.locationDetail.longitude != null
    ? `${memory.locationDetail.latitude}, ${memory.locationDetail.longitude}`
    : '';
  const area = [view.city, view.country].filter(Boolean).join(', ');

  return (
    <div className="memory-detail-page mdx mdx-flow">
      <MemoryDetailHeader onBack={onBack} title="Where it happened" />
      <DetailCard title={title} icon={<StatusIcon state={view.state} />}>
        <div className="mdx-found">
          <p className="mdx-found-origin">
            <span className="mdx-found-mark"><PinIcon /></span>
            <span>{view.place || 'No place saved'}</span>
          </p>
          <dl className="mdx-facts">
            {date && <Fact icon={<CalendarIcon />} label="Date" value={date} />}
            {area && <Fact icon={<PinIcon />} label="Area" value={area} />}
            {coords && <Fact icon={<PinIcon />} label="Coordinates" value={coords} />}
            <Fact icon={<SourceIcon />} label="Source" value={view.source} />
          </dl>
          <p className="mdx-empty-note">{view.note}</p>
        </div>
      </DetailCard>
      <DetailCard title="Map preview" icon={<MapIcon />}>
        <div className="mdx-map-placeholder" role="img" aria-label="Map not integrated">
          <MapArt />
          <p>Interactive map integration will appear here.</p>
          <span>Map not integrated</span>
        </div>
      </DetailCard>
    </div>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="mdx-fact">
      <dt>
        <span className="mdx-fact-icon" aria-hidden="true">{icon}</span>
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

function StatusIcon({ state }: { state: LocationConfidence }) {
  switch (state) {
    case 'confirmed':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case 'inferred':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4" />
          <circle cx="12" cy="16" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'unavailable':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M8 12h8" />
        </svg>
      );
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}

function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.2" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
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

function MapIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
      <path d="M9 3v15M15 6v15" />
    </svg>
  );
}

function MapArt() {
  return (
    <svg width="72" height="56" viewBox="0 0 72 56" fill="none" aria-hidden="true">
      <rect x="4" y="6" width="64" height="44" rx="14" fill="#F8E8EE" />
      <path d="M16 38l10-16 8 8 6-10 16 18" stroke="#E89AAE" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="36" cy="22" r="4" fill="#fff" stroke="#3B1F38" strokeWidth="2" />
    </svg>
  );
}
