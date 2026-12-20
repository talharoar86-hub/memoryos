import { blobMoodForState, mapMascotState } from './mapState';
import { mascotCopy } from './copy';
import type { MascotState } from './types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const states: MascotState[] = [
  'idle', 'curious', 'happy', 'surprised', 'love', 'shy', 'sleepy', 'wave',
  'thinking', 'celebrate', 'error', 'processing', 'empty', 'searching',
  'emptySearch', 'saved', 'deleted',
];

for (const state of states) {
  const presentation = mapMascotState(state);
  assert(typeof presentation.mood === 'string', `${state} has a mood`);
  assert(blobMoodForState(state) === presentation.mood, `${state} mood helper`);
}

assert(mapMascotState('celebrate').celebrate === true, 'celebrate fires burst');
assert(mapMascotState('processing').mood === 'sleepy', 'processing uses sleepy');
assert(mapMascotState('error').mood === 'hmm', 'error uses hmm (no concerned mood in feral-blob)');
assert(mapMascotState('emptySearch').mood === 'curious', 'empty search uses curious');
assert(mascotCopy('empty', 'collection') === 'Waiting for the first memory.', 'collection empty copy');
assert(mascotCopy('empty', 'global') === 'Your story starts here.', 'global empty copy');
assert(mascotCopy('idle', 'global') !== mascotCopy('idle', 'collection'), 'surface copy differs');

console.log('mascot mapState: ok');
