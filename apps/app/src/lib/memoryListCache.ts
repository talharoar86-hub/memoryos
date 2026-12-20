import type { Memory, MemoryListPage } from '@memoryos/api-client';
import { updateCacheWhere } from '@/lib/queryCache';

let epoch = 0;
const departures = new Map<string, number>();

function departureKey(archivedView: boolean, id: string) {
  return `${archivedView ? 'archived' : 'active'}:${id}`;
}

export function currentListEpoch(): number {
  return epoch;
}

export function markMemoryLeftView(id: string, archivedView: boolean) {
  departures.set(departureKey(archivedView, id), ++epoch);
}

export function clearMemoryDeparture(id: string) {
  departures.delete(departureKey(true, id));
  departures.delete(departureKey(false, id));
}

export function memoryLeftViewAfter(id: string, archivedView: boolean, startedEpoch: number): boolean {
  const at = departures.get(departureKey(archivedView, id));
  return at !== undefined && at > startedEpoch;
}

function isMemoryPage(value: unknown): value is MemoryListPage {
  if (!value || typeof value !== 'object') return false;
  const page = value as MemoryListPage;
  return Array.isArray(page.data) && typeof page.meta?.total === 'number';
}

function withoutMemory(page: MemoryListPage, id: string): MemoryListPage {
  const data = page.data.filter((memory) => memory.id !== id);
  if (data.length === page.data.length) return page;
  return {
    ...page,
    data,
    meta: { ...page.meta, total: Math.max(0, page.meta.total - 1) },
  };
}

function withMemory(page: MemoryListPage, memory: Memory): MemoryListPage {
  const rest = page.data.filter((item) => item.id !== memory.id);
  const added = rest.length === page.data.length;
  return {
    ...page,
    data: [memory, ...rest],
    meta: { ...page.meta, total: page.meta.total + (added ? 1 : 0) },
  };
}

/** Move a memory between the active and archived list caches immediately. */
export function relocateMemoryInListCaches(memory: Memory, archived: boolean) {
  const next: Memory = {
    ...memory,
    isArchived: archived,
    status: archived ? 'archived' : 'saved',
    archivedAt: archived ? (memory.archivedAt || new Date().toISOString()) : null,
  };
  markMemoryLeftView(memory.id, !archived);
  updateCacheWhere('memories:', (key, data) => {
    if (!key.includes(':page') || !isMemoryPage(data)) return data;
    const showsArchived = key.includes('archive=ARCHIVED');
    if (showsArchived === archived) return withMemory(data, next);
    return withoutMemory(data, memory.id);
  });
}
