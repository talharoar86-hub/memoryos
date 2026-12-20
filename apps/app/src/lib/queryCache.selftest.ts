import { CACHE_TTL_MS, cachedFetch, cachedQuery, invalidateCache, isFresh, peekCache, setCache } from './queryCache';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

async function delay(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  invalidateCache();

  let calls = 0;
  const first = await cachedQuery('item', async () => {
    calls += 1;
    return { n: 1 };
  }, 50);
  const second = await cachedQuery('item', async () => {
    calls += 1;
    return { n: 2 };
  }, 50);
  assert(first.n === 1 && second.n === 1, 'fresh cache skips the network');
  assert(calls === 1, 'fetcher runs once while fresh');
  assert(isFresh('item', 50), 'entry is fresh inside the ttl');

  await delay(60);
  assert(!isFresh('item', 50), 'entry expires');
  assert(peekCache<{ n: number }>('item')?.n === 1, 'stale data stays readable');
  const third = await cachedQuery('item', async () => {
    calls += 1;
    return { n: 3 };
  }, 50);
  assert(third.n === 3 && calls === 2, 'expired cache refetches');

  const forced = await cachedFetch('item', async () => {
    calls += 1;
    return { n: 4 };
  }, { force: true, ttlMs: CACHE_TTL_MS });
  assert(forced.n === 4 && calls === 3, 'force bypasses a fresh entry');

  let started = 0;
  const pending = cachedFetch('slow', () => {
    started += 1;
    return delay(30).then(() => 'ok');
  });
  const joined = cachedFetch('slow', () => {
    started += 1;
    return Promise.resolve('other');
  });
  const [a, b] = await Promise.all([pending, joined]);
  assert(a === 'ok' && b === 'ok' && started === 1, 'in-flight reads share one request');

  setCache('kept', 1);
  await cachedFetch('kept', async () => {
    throw new Error('nope');
  }, { force: true }).catch(() => undefined);
  assert(peekCache('kept') === 1, 'a failed refresh keeps the previous value');

  console.log('queryCache: ok');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
