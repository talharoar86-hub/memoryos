'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { JellyBlobMascot } from 'feral-blob';
import 'feral-blob/blob.css';
import './memories-theme.css';
import { mascotCopy } from './copy';
import { mapMascotState } from './mapState';
import { MEMORIES_MASCOT } from './memoriesCharacter';
import { MemoryMascotSpeech } from './MemoryMascotSpeech';
import type { MascotCharacter, MemoryOSMascotProps } from './types';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  return reduced;
}

function themeClassForCharacter(character: MascotCharacter): string {
  switch (character) {
    case 'memories':
      return MEMORIES_MASCOT.themeClass;
    default: {
      const _exhaustive: never = character;
      return _exhaustive;
    }
  }
}

function MemoryOSMascotInner({
  character = 'memories',
  state = 'idle',
  size = 'lg',
  interactive = true,
  speak = false,
  speech,
  surface = 'global',
  className,
}: MemoryOSMascotProps) {
  const presentation = useMemo(() => mapMascotState(state), [state]);
  const reducedMotion = usePrefersReducedMotion();
  const [celebrateTick, setCelebrateTick] = useState(0);
  const lastCelebrate = useRef(false);
  const mappedCopy = speak ? mascotCopy(state, surface) : null;
  const bubble = speech ?? mappedCopy;
  const themeClass = themeClassForCharacter(character);
  const [gaze, setGaze] = useState<{ x: number; y: number; intensity: number }>({ x: 0, y: 0, intensity: 0 });

  useEffect(() => {
    if (presentation.celebrate && !lastCelebrate.current && !reducedMotion) {
      setCelebrateTick((n) => n + 1);
    }
    lastCelebrate.current = presentation.celebrate;
  }, [presentation.celebrate, reducedMotion]);

  const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 28;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 18;
    setGaze({ x, y, intensity: 0.4 });
  }, [interactive, reducedMotion]);

  const onPointerLeave = useCallback(() => {
    setGaze({ x: 0, y: 0, intensity: 0 });
  }, []);

  return (
    <div className={`memoryos-mascot memoryos-mascot-size-${size} ${themeClass}${className ? ` ${className}` : ''}`}>
      {bubble && (
        <div className="memoryos-mascot-speech-wrap" role="status">
          <MemoryMascotSpeech>{bubble}</MemoryMascotSpeech>
        </div>
      )}
      <div
        className="memoryos-mascot-blob"
        aria-hidden="true"
        onPointerMove={interactive ? onPointerMove : undefined}
        onPointerLeave={interactive ? onPointerLeave : undefined}
        style={interactive ? undefined : { pointerEvents: 'none' }}
      >
        <JellyBlobMascot
          mood={presentation.mood}
          eyeStyle={MEMORIES_MASCOT.eyeStyle}
          happyEyes={MEMORIES_MASCOT.happyEyes}
          sparkle={presentation.sparkle && !reducedMotion}
          nod={presentation.nod && !reducedMotion}
          stillBody={reducedMotion || presentation.stillBody}
          celebrate={celebrateTick}
          gaze={reducedMotion ? undefined : gaze}
        />
      </div>
    </div>
  );
}

export const MemoryOSMascot = memo(MemoryOSMascotInner);
export const MemoryMascot = MemoryOSMascot;
