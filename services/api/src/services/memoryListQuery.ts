export type MemoryListSort = 'NEWEST' | 'OLDEST' | 'RECENT_ADDED' | 'RECENT_UPDATED' | 'TITLE';
export type MemoryListArchive = 'ACTIVE' | 'ARCHIVED' | 'ALL';
export type MemoryListType = 'ALL' | 'FAVORITES' | 'AI' | 'MANUAL' | 'MEDIA';
export type MemoryListSource = 'ALL' | 'AI' | 'MANUAL';
export type MemoryListPrivacy = 'ALL' | 'SHARED' | 'PRIVATE';
export type MemoryListMedia = 'ALL' | 'MEDIA';

export interface ParsedMemoryListQuery {
  relationshipId?: string;
  q?: string;
  type: MemoryListType;
  source: MemoryListSource;
  privacy: MemoryListPrivacy;
  year?: number;
  memberId?: string;
  media: MemoryListMedia;
  sort: MemoryListSort;
  archive: MemoryListArchive;
  emotion?: string;
  tag?: string;
  cursor?: string;
  limit: number;
  paginate: boolean;
}

export interface MemoryCursor {
  s: MemoryListSort;
  v: string;
  id: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAGE_DEFAULT = 24;
const PAGE_MAX = 48;

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return '';
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function parseMemoryListSort(value: string): MemoryListSort {
  switch (value) {
    case 'NEWEST':
    case 'OLDEST':
    case 'RECENT_ADDED':
    case 'RECENT_UPDATED':
    case 'TITLE':
      return value;
    default:
      return 'NEWEST';
  }
}

export function parseMemoryListArchive(value: string): MemoryListArchive {
  switch (value) {
    case 'ARCHIVED':
    case 'ALL':
      return value;
    case 'ACTIVE':
    default:
      return 'ACTIVE';
  }
}

export function parseMemoryListType(value: string): MemoryListType {
  switch (value) {
    case 'ALL':
    case 'FAVORITES':
    case 'AI':
    case 'MANUAL':
    case 'MEDIA':
      return value;
    default:
      return 'ALL';
  }
}

export function parseMemoryListSource(value: string): MemoryListSource {
  switch (value) {
    case 'ALL':
    case 'AI':
    case 'MANUAL':
      return value;
    default:
      return 'ALL';
  }
}

export function parseMemoryListPrivacy(value: string): MemoryListPrivacy {
  switch (value) {
    case 'ALL':
    case 'SHARED':
    case 'PRIVATE':
      return value;
    default:
      return 'ALL';
  }
}

export function parseMemoryListMedia(value: string): MemoryListMedia {
  switch (value) {
    case 'ALL':
    case 'MEDIA':
      return value;
    default:
      return 'ALL';
  }
}

export function parseMemoryListQuery(
  query: Record<string, unknown>,
  forcedRelationshipId?: string,
): ParsedMemoryListQuery {
  const limitRaw = asString(query.limit).trim();
  const cursorRaw = asString(query.cursor).trim();
  const paginate = limitRaw.length > 0 || cursorRaw.length > 0 || query.limit != null;
  const limitNum = Number(limitRaw);
  const limit = Number.isFinite(limitNum) && limitNum > 0
    ? Math.min(PAGE_MAX, Math.floor(limitNum))
    : PAGE_DEFAULT;

  const relationshipRaw = forcedRelationshipId || asString(query.relationshipId).trim();
  const memberRaw = (asString(query.memberId) || asString(query.member)).trim();
  const yearNum = Number(asString(query.year).trim());
  const q = asString(query.q).trim().slice(0, 200);

  return {
    relationshipId: relationshipRaw && isUuid(relationshipRaw) ? relationshipRaw : undefined,
    q: q || undefined,
    type: parseMemoryListType(asString(query.type).trim()),
    source: parseMemoryListSource(asString(query.source).trim()),
    privacy: parseMemoryListPrivacy(asString(query.privacy).trim()),
    year: Number.isInteger(yearNum) && yearNum >= 1900 && yearNum <= 3000 ? yearNum : undefined,
    memberId: memberRaw && isUuid(memberRaw) ? memberRaw : undefined,
    media: parseMemoryListMedia(asString(query.media).trim()),
    sort: parseMemoryListSort(asString(query.sort).trim()),
    archive: parseMemoryListArchive(asString(query.archive).trim()),
    emotion: asString(query.emotion).trim().slice(0, 40) || undefined,
    tag: asString(query.tag).trim().slice(0, 40) || undefined,
    cursor: cursorRaw || undefined,
    limit,
    paginate,
  };
}

export function encodeMemoryCursor(cursor: MemoryCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeMemoryCursor(raw: string, sort: MemoryListSort): MemoryCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<MemoryCursor>;
    if (parsed.s !== sort || typeof parsed.v !== 'string' || typeof parsed.id !== 'string') return null;
    if (!isUuid(parsed.id) || !parsed.v) return null;
    return { s: sort, v: parsed.v, id: parsed.id };
  } catch {
    return null;
  }
}

export function toLikePattern(raw: string): string {
  return `%${raw.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

export function cursorValueForSort(sort: MemoryListSort, row: { date: string; createdAt: string; updatedAt?: string; title: string; id: string }): string {
  switch (sort) {
    case 'NEWEST':
    case 'OLDEST':
      return row.date;
    case 'RECENT_ADDED':
      return row.createdAt;
    case 'RECENT_UPDATED':
      return row.updatedAt || row.createdAt;
    case 'TITLE':
      return row.title.toLowerCase();
    default: {
      const _exhaustive: never = sort;
      return _exhaustive;
    }
  }
}
