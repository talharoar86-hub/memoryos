import type { JellyBlobMood } from 'feral-blob';

export type MascotCharacter = 'memories';

export type MascotSize = 'sm' | 'md' | 'lg';

/**
 * Semantic MemoryOS states. Each maps onto a real feral-blob mood
 * (see mapMascotState). Do not add moods the package does not export.
 */
export type MascotState =
  | 'idle'
  | 'curious'
  | 'happy'
  | 'surprised'
  | 'love'
  | 'shy'
  | 'sleepy'
  | 'wave'
  | 'thinking'
  | 'celebrate'
  | 'error'
  | 'processing'
  | 'empty'
  | 'searching'
  | 'emptySearch'
  | 'saved'
  | 'deleted';

export type MemoriesSurface = 'global' | 'collection';

export interface MemoryOSMascotProps {
  character?: MascotCharacter;
  state?: MascotState;
  size?: MascotSize;
  interactive?: boolean;
  /** When true, show the speech bubble for this state (if copy exists). */
  speak?: boolean;
  /** Override mapped bubble copy. */
  speech?: string | null;
  surface?: MemoriesSurface;
  className?: string;
}

export type MascotPresentation = {
  mood: JellyBlobMood;
  celebrate: boolean;
  sparkle: boolean;
  nod: boolean;
  stillBody: boolean;
};
