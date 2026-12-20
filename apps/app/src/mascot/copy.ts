import type { MascotState, MemoriesSurface } from './types';

type CopyMap = Partial<Record<MascotState, string>>;

/** Short speech-bubble lines. Keep to one or two lines. */
const GLOBAL_COPY: CopyMap = {
  idle: 'Your memories live here.',
  empty: 'Your story starts here.',
  processing: 'Looking through them…',
  sleepy: 'Looking through them…',
  searching: 'Looking for that moment…',
  saved: 'Memory saved.',
  celebrate: 'Memory saved.',
  happy: 'Memory saved.',
  error: 'Something went wrong.',
  emptySearch: 'Nothing matched.',
  deleted: 'Removed.',
};

const COLLECTION_COPY: CopyMap = {
  idle: 'These memories belong here.',
  empty: 'Waiting for the first memory.',
  processing: 'Gathering this collection…',
  sleepy: 'Gathering this collection…',
  searching: 'Looking for that moment…',
  saved: 'Memory saved.',
  celebrate: 'Memory saved.',
  happy: 'Memory saved.',
  error: 'Something went wrong.',
  emptySearch: 'Nothing matched.',
  deleted: 'Removed.',
  wave: 'A new memory joined.',
};

export function mascotCopy(state: MascotState, surface: MemoriesSurface = 'global'): string | null {
  const map = surface === 'collection' ? COLLECTION_COPY : GLOBAL_COPY;
  return map[state] ?? null;
}

export function mascotSupporting(state: MascotState, surface: MemoriesSurface = 'global'): string | null {
  if (state === 'empty') {
    return surface === 'collection'
      ? 'Keep a moment or import a chat you share.'
      : 'Save a moment manually or let MemoryOS discover meaningful moments from your conversations.';
  }
  if (state === 'emptySearch') {
    return surface === 'collection' ? 'Try another filter.' : 'Try another search.';
  }
  if (state === 'error') {
    return "Let's try that again.";
  }
  return null;
}
