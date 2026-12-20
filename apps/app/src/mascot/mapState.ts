import type { JellyBlobMood } from 'feral-blob';
import type { MascotPresentation, MascotState } from './types';

/**
 * Maps MemoryOS semantic states onto feral-blob moods that actually exist.
 * Unsupported ideas (e.g. "concerned") are folded into the closest real mood.
 */
export function mapMascotState(state: MascotState): MascotPresentation {
  switch (state) {
    case 'idle':
      return { mood: 'curious', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'curious':
    case 'searching':
    case 'empty':
      return { mood: 'curious', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'happy':
    case 'saved':
      return { mood: 'happy', celebrate: false, sparkle: true, nod: false, stillBody: false };
    case 'celebrate':
      return { mood: 'happy', celebrate: true, sparkle: true, nod: false, stillBody: false };
    case 'surprised':
      return { mood: 'surprised', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'love':
      return { mood: 'love', celebrate: false, sparkle: true, nod: false, stillBody: false };
    case 'shy':
      return { mood: 'shy', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'sleepy':
    case 'processing':
      return { mood: 'sleepy', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'wave':
      return { mood: 'wave', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'thinking':
      return { mood: 'hmm', celebrate: false, sparkle: false, nod: true, stillBody: false };
    case 'emptySearch':
      return { mood: 'curious', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'error':
      return { mood: 'hmm', celebrate: false, sparkle: false, nod: false, stillBody: false };
    case 'deleted':
      return { mood: 'sad', celebrate: false, sparkle: false, nod: false, stillBody: false };
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

export function blobMoodForState(state: MascotState): JellyBlobMood {
  return mapMascotState(state).mood;
}
