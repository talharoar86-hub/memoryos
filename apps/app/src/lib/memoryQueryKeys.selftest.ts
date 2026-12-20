import { memoriesQueryKey, memoryListKeysToInvalidate, memoriesQueryKeys, memoryPageCacheKey } from './memoryQueryKeys';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(memoriesQueryKeys.global === 'memories:global', 'global key');
assert(
  memoriesQueryKey({ kind: 'collection', collectionId: 'col-a' }) === 'memories:collection:col-a',
  'collection key',
);
assert(
  memoriesQueryKey({ kind: 'collection', collectionId: 'col-a' }) !==
    memoriesQueryKey({ kind: 'collection', collectionId: 'col-b' }),
  'collection keys stay distinct',
);

const invalidatedA = memoryListKeysToInvalidate({ kind: 'collection', collectionId: 'col-a' });
assert(invalidatedA.includes(memoriesQueryKeys.collection('col-a')), 'invalidate own collection');
assert(invalidatedA.includes(memoriesQueryKeys.global), 'invalidate global after collection write');
assert(!invalidatedA.some((k) => k === memoriesQueryKeys.collection('col-b')), 'do not invalidate other collections');
assert(!invalidatedA.includes('memories:'), 'do not use a shared memories: prefix');

const globalPage = memoryPageCacheKey({ kind: 'global' }, 'q=rain');
assert(globalPage.startsWith(memoriesQueryKeys.global), 'global page cache clears with the global prefix');
const collectionPage = memoryPageCacheKey({ kind: 'collection', collectionId: 'col-a' }, '');
assert(collectionPage.startsWith(memoriesQueryKeys.collection('col-a')), 'collection page cache clears with that collection');
assert(!collectionPage.startsWith(memoriesQueryKeys.collection('col-b')), 'collection page cache stays scoped');

console.log('memoryQueryKeys: ok');
