import { fetchAuthenticatedBlob } from '@memoryos/api-client';

const MAX_CONCURRENT = 4;
const MAX_OBJECT_URLS = 80;

let active = 0;
const waiters: Array<() => void> = [];
const objectUrls = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();

function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT) {
    active += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    waiters.push(() => {
      active += 1;
      resolve();
    });
  });
}

function release() {
  active -= 1;
  const next = waiters.shift();
  if (next) next();
}

function remember(path: string, url: string) {
  objectUrls.delete(path);
  objectUrls.set(path, url);
  while (objectUrls.size > MAX_OBJECT_URLS) {
    const oldest = objectUrls.keys().next().value;
    if (!oldest) break;
    const stale = objectUrls.get(oldest);
    objectUrls.delete(oldest);
    if (stale) URL.revokeObjectURL(stale);
  }
}

/** Loads a card image through a 4-wide queue and reuses the object URL while scrolling. */
export async function loadCardImage(path: string): Promise<string> {
  const cached = objectUrls.get(path);
  if (cached) {
    remember(path, cached);
    return cached;
  }
  await acquire();
  try {
    const again = objectUrls.get(path);
    if (again) {
      remember(path, again);
      return again;
    }
    const blob = await fetchAuthenticatedBlob(path, 'default');
    const url = URL.createObjectURL(blob);
    remember(path, url);
    return url;
  } finally {
    release();
  }
}
