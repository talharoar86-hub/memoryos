'use client';

import { MemoryMascot } from './MemoryOSMascot';
import { mascotSupporting } from './copy';
import type { MascotState, MemoriesSurface } from './types';

interface MemoryExperienceCardProps {
  surface: MemoriesSurface;
  state: MascotState;
  supporting?: string | null;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  compact?: boolean;
  interactive?: boolean;
}

function MemoryExperienceCard({
  surface,
  state,
  supporting,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  compact = false,
  interactive = true,
}: MemoryExperienceCardProps) {
  const support = supporting === undefined ? mascotSupporting(state, surface) : supporting;

  return (
    <div className={`memory-experience-card${compact ? ' memory-experience-card-compact' : ''}`}>
      <MemoryMascot
        character="memories"
        state={state}
        size={compact ? 'md' : 'lg'}
        speak
        surface={surface}
        interactive={interactive}
      />
      {support && <p className="memory-experience-support">{support}</p>}
      {(primaryLabel || secondaryLabel) && (
        <div className="memory-experience-actions">
          {primaryLabel && (
            <button type="button" className="btn btn-primary" onClick={onPrimary}>
              {primaryLabel}
            </button>
          )}
          {secondaryLabel && (
            <button type="button" className="btn btn-secondary" onClick={onSecondary}>
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MemoryEmptyState({
  surface,
  onAdd,
  onImport,
}: {
  surface: MemoriesSurface;
  onAdd: () => void;
  onImport?: () => void;
}) {
  return (
    <MemoryExperienceCard
      surface={surface}
      state="empty"
      primaryLabel="Add Memory"
      onPrimary={onAdd}
      secondaryLabel={onImport ? 'Import Memories' : undefined}
      onSecondary={onImport}
    />
  );
}

export function MemoryLoadingState({ surface }: { surface: MemoriesSurface }) {
  return (
    <MemoryExperienceCard
      surface={surface}
      state="processing"
      supporting={null}
      interactive={false}
    />
  );
}

export function MemoryErrorState({
  surface,
  onRetry,
}: {
  surface: MemoriesSurface;
  onRetry: () => void;
}) {
  return (
    <MemoryExperienceCard
      surface={surface}
      state="error"
      primaryLabel="Try Again"
      onPrimary={onRetry}
      interactive
    />
  );
}

export function MemoryNoResultsState({
  surface,
  supporting,
}: {
  surface: MemoriesSurface;
  supporting?: string;
}) {
  return (
    <MemoryExperienceCard
      surface={surface}
      state="emptySearch"
      supporting={supporting}
      compact
      interactive
    />
  );
}

export function MemoryInlineStatus({
  surface,
  state,
}: {
  surface: MemoriesSurface;
  state: MascotState;
}) {
  return (
    <div className="memory-inline-status">
      <MemoryMascot
        character="memories"
        state={state}
        size="sm"
        speak
        surface={surface}
        interactive={false}
      />
    </div>
  );
}

export function MemoryMascotFeedback({
  surface,
  state,
}: {
  surface: MemoriesSurface;
  state: MascotState;
}) {
  return (
    <div className="memories-feedback" role="status">
      <MemoryMascot
        character="memories"
        state={state}
        size="sm"
        speak
        surface={surface}
        interactive={false}
      />
    </div>
  );
}
