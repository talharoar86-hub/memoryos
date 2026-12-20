import { SQL, sql } from 'drizzle-orm';
import { db } from '../lib/db';
import { collectionTitle } from './collaborationRules';
import {
  MemoryCursor,
  MemoryListSort,
  ParsedMemoryListQuery,
  cursorValueForSort,
  decodeMemoryCursor,
  encodeMemoryCursor,
  toLikePattern,
} from './memoryListQuery';
import { participantNamesFromMetadata, presentMemory } from './memoryExperience';

export interface MemoryListPage {
  data: ListedMemory[];
  meta: {
    total: number;
    nextCursor: string | null;
    hasMore: boolean;
    years: number[];
  };
}

export interface ListedMemory {
  id: string;
  ownerId: string;
  relationshipId: string | null;
  source: string;
  title: string;
  description: string | null;
  date: string;
  tags: string[];
  quotes: Array<{ text: string; speaker: string; timestamp: string }>;
  metadata: Record<string, unknown>;
  visibility: string;
  isFavorite: boolean;
  participantNames: string[];
  collectionName: string | null;
  createdAt: string;
  updatedAt: string;
  media: Array<{ id: string; url: string; mimeType: string; category: string | null }>;
}

interface ListRow {
  id: string;
  ownerId: string;
  relationshipId: string | null;
  source: string;
  title: string;
  description: string | null;
  date: Date | string;
  tags: unknown;
  quotes: unknown;
  metadata: unknown;
  visibility: string | null;
  isFavorite: boolean | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  collectionPartnerName: string | null;
  coverId: string | null;
  coverChatMediaId: string | null;
  coverUrl: string | null;
  coverMimeType: string | null;
  coverCategory: string | null;
  coverOrigin: string | null;
  location: unknown;
  sourceImportId: string | null;
  evidenceCount: number | null;
  emotion: string | null;
}

function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  const maybe = result as { rows?: T[] };
  return maybe.rows ?? [];
}

function asIso(value: Date | string | null | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    return value;
  }
  return new Date(0).toISOString();
}

function asTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((tag) => String(tag)).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) return parsed.map((tag) => String(tag)).filter(Boolean);
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeQuotes(quotes: unknown): Array<{ text: string; speaker: string; timestamp: string }> {
  if (Array.isArray(quotes)) {
    return quotes.flatMap((quote) => normalizeQuotes(quote));
  }
  if (typeof quotes === 'string') {
    try {
      return normalizeQuotes(JSON.parse(quotes) as unknown);
    } catch {
      const text = quotes.trim();
      return text ? [{ text, speaker: '', timestamp: '' }] : [];
    }
  }
  if (quotes && typeof quotes === 'object') {
    const record = quotes as { text?: unknown; quote?: unknown; speaker?: unknown; timestamp?: unknown };
    const text = String(record.text ?? record.quote ?? '').trim();
    if (!text) return [];
    return [{
      text,
      speaker: String(record.speaker ?? ''),
      timestamp: String(record.timestamp ?? ''),
    }];
  }
  return [];
}

function participantNamesFrom(metadata: unknown): string[] {
  return participantNamesFromMetadata(metadata);
}

function asMetadata(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function isVideo(mime: string | null, category: string | null): boolean {
  return `${mime || ''} ${category || ''}`.toLowerCase().includes('video');
}

function coverMedia(row: Pick<ListRow, 'coverId' | 'coverChatMediaId' | 'coverUrl' | 'coverMimeType' | 'coverCategory' | 'coverOrigin'>): ListedMemory['media'] {
  if (!row.coverId) return [];
  let url = '';
  if (row.coverChatMediaId) url = `/api/media/chat/${row.coverChatMediaId}`;
  else if (row.coverOrigin === 'user') url = `/api/user-media/${row.coverId}`;
  else if (typeof row.coverUrl === 'string' && row.coverUrl.startsWith('/api/')) url = row.coverUrl.split('?')[0];
  if (!url) return [];
  if (!isVideo(row.coverMimeType, row.coverCategory)) url += '?w=400';
  return [{
    id: row.coverId,
    url,
    mimeType: row.coverMimeType || '',
    category: row.coverCategory,
  }];
}

function mapRow(row: ListRow): ListedMemory {
  const metadata = asMetadata(row.metadata);
  const date = asIso(row.date);
  const createdAt = asIso(row.createdAt);
  const base = {
    id: row.id,
    ownerId: row.ownerId,
    relationshipId: row.relationshipId,
    source: row.source,
    title: row.title,
    description: row.description,
    date,
    tags: asTags(row.tags),
    quotes: normalizeQuotes(row.quotes),
    metadata,
    visibility: row.visibility || 'PRIVATE',
    isFavorite: Boolean(row.isFavorite),
    participantNames: participantNamesFrom(metadata),
    collectionName: row.relationshipId ? collectionTitle({ partnerName: row.collectionPartnerName }) : null,
    createdAt,
    updatedAt: asIso(row.updatedAt),
    media: coverMedia(row),
    location: row.location,
    sourceImportId: row.sourceImportId,
    sourceMessageIds: [],
    evidenceCount: row.evidenceCount,
    emotion: row.emotion,
  };
  return presentMemory(base) as ListedMemory;
}

function accessSql(userId: string, collectionIds: string[], relationshipId?: string): SQL {
  const visibleToMember = sql`(m.owner_id = ${userId} OR m.visibility <> 'PRIVATE')`;
  if (relationshipId) {
    return sql`m.relationship_id = ${relationshipId} AND ${visibleToMember}`;
  }
  if (collectionIds.length === 0) return sql`m.owner_id = ${userId}`;
  const ids = sql.join(collectionIds.map((id) => sql`${id}`), sql`, `);
  return sql`(m.owner_id = ${userId} OR (m.relationship_id IN (${ids}) AND m.visibility <> 'PRIVATE'))`;
}

function mediaExistsSql(userId: string): SQL {
  return sql`(
    EXISTS (SELECT 1 FROM memory_media mm_exists WHERE mm_exists.memory_id = m.id)
    OR EXISTS (
      SELECT 1
      FROM user_added_media u_exists
      LEFT JOIN memory_perspectives p_exists ON p_exists.id = u_exists.perspective_id
      WHERE u_exists.memory_id = m.id
        AND (
          u_exists.perspective_id IS NULL
          OR p_exists.visibility IS DISTINCT FROM 'PRIVATE'
          OR u_exists.added_by_user_id = ${userId}
          OR p_exists.user_id = ${userId}
        )
    )
  )`;
}

function filterSql(userId: string, query: ParsedMemoryListQuery, includeYear: boolean): SQL[] {
  const parts: SQL[] = [];
  switch (query.type) {
    case 'ALL':
      break;
    case 'FAVORITES':
      parts.push(sql`m.is_favorite = true`);
      break;
    case 'AI':
      parts.push(sql`m.source = 'AI'`);
      break;
    case 'MANUAL':
      parts.push(sql`m.source <> 'AI'`);
      break;
    case 'MEDIA':
      parts.push(mediaExistsSql(userId));
      break;
    default: {
      const _exhaustive: never = query.type;
      return [_exhaustive];
    }
  }
  switch (query.source) {
    case 'ALL':
      break;
    case 'AI':
      parts.push(sql`m.source = 'AI'`);
      break;
    case 'MANUAL':
      parts.push(sql`m.source <> 'AI'`);
      break;
    default: {
      const _exhaustive: never = query.source;
      return [_exhaustive];
    }
  }
  switch (query.privacy) {
    case 'ALL':
      break;
    case 'SHARED':
      parts.push(sql`m.visibility <> 'PRIVATE'`);
      break;
    case 'PRIVATE':
      parts.push(sql`m.visibility = 'PRIVATE'`);
      break;
    default: {
      const _exhaustive: never = query.privacy;
      return [_exhaustive];
    }
  }
  switch (query.media) {
    case 'ALL':
      break;
    case 'MEDIA':
      if (query.type !== 'MEDIA') parts.push(mediaExistsSql(userId));
      break;
    default: {
      const _exhaustive: never = query.media;
      return [_exhaustive];
    }
  }
  if (query.memberId) parts.push(sql`m.owner_id = ${query.memberId}`);
  if (includeYear && query.year) {
    const start = `${query.year}-01-01T00:00:00.000Z`;
    const end = `${query.year + 1}-01-01T00:00:00.000Z`;
    parts.push(sql`m.date >= ${start} AND m.date < ${end}`);
  }
  parts.push(sql`m.deleted_at IS NULL`);
  switch (query.archive) {
    case 'ACTIVE':
      parts.push(sql`m.archived_at IS NULL AND coalesce(m.metadata->>'archived', 'false') <> 'true'`);
      break;
    case 'ARCHIVED':
      parts.push(sql`(m.archived_at IS NOT NULL OR m.metadata->>'archived' = 'true')`);
      break;
    case 'ALL':
      break;
    default: {
      const _exhaustive: never = query.archive;
      return [_exhaustive];
    }
  }
  if (query.emotion) {
    parts.push(sql`lower(coalesce(m.metadata->>'emotion', '')) = ${query.emotion.toLowerCase()}`);
  }
  if (query.tag) {
    parts.push(sql`EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(m.tags) = 'array' THEN m.tags ELSE '[]'::jsonb END) tag
      WHERE lower(tag) = ${query.tag.toLowerCase()}
    )`);
  }
  if (query.q) {
    const like = toLikePattern(query.q);
    parts.push(sql`(
      m.title ILIKE ${like} ESCAPE '\\'
      OR coalesce(m.description, '') ILIKE ${like} ESCAPE '\\'
      OR coalesce(r.partner_name, '') ILIKE ${like} ESCAPE '\\'
      OR coalesce(m.quotes::text, '') ILIKE ${like} ESCAPE '\\'
      OR EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(m.tags) = 'array' THEN m.tags ELSE '[]'::jsonb END) tag
        WHERE tag ILIKE ${like} ESCAPE '\\'
      )
    )`);
  }
  return parts;
}

function orderSql(sort: MemoryListSort): SQL {
  switch (sort) {
    case 'NEWEST':
      return sql`m.date DESC, m.id DESC`;
    case 'OLDEST':
      return sql`m.date ASC, m.id ASC`;
    case 'RECENT_ADDED':
      return sql`m.created_at DESC, m.id DESC`;
    case 'RECENT_UPDATED':
      return sql`m.updated_at DESC, m.id DESC`;
    case 'TITLE':
      return sql`lower(m.title) ASC, m.id ASC`;
    default: {
      const _exhaustive: never = sort;
      return _exhaustive;
    }
  }
}

/** postgres.js Date binding is disabled by Drizzle, so timestamps must be strings. */
function timestampLiteral(value: string): string | null {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function keysetSql(sort: MemoryListSort, cursor: MemoryCursor): SQL | null {
  switch (sort) {
    case 'NEWEST': {
      const date = timestampLiteral(cursor.v);
      if (!date) return null;
      return sql`(m.date < ${date} OR (m.date = ${date} AND m.id < ${cursor.id}::uuid))`;
    }
    case 'OLDEST': {
      const date = timestampLiteral(cursor.v);
      if (!date) return null;
      return sql`(m.date > ${date} OR (m.date = ${date} AND m.id > ${cursor.id}::uuid))`;
    }
    case 'RECENT_ADDED': {
      const date = timestampLiteral(cursor.v);
      if (!date) return null;
      return sql`(m.created_at < ${date} OR (m.created_at = ${date} AND m.id < ${cursor.id}::uuid))`;
    }
    case 'RECENT_UPDATED': {
      const date = timestampLiteral(cursor.v);
      if (!date) return null;
      return sql`(m.updated_at < ${date} OR (m.updated_at = ${date} AND m.id < ${cursor.id}::uuid))`;
    }
    case 'TITLE':
      return sql`(lower(m.title) > ${cursor.v} OR (lower(m.title) = ${cursor.v} AND m.id > ${cursor.id}::uuid))`;
    default: {
      const _exhaustive: never = sort;
      return _exhaustive;
    }
  }
}

function whereSql(parts: SQL[]): SQL {
  return sql.join(parts, sql` AND `);
}

export async function listMemoriesPage(
  userId: string,
  collectionIds: string[],
  query: ParsedMemoryListQuery,
): Promise<MemoryListPage> {
  const accessibleIds = query.relationshipId
    ? collectionIds
    : collectionIds.filter((id) => id);
  const base = [accessSql(userId, accessibleIds, query.relationshipId), ...filterSql(userId, query, true)];
  const cursor = query.cursor ? decodeMemoryCursor(query.cursor, query.sort) : null;
  const keyset = cursor ? keysetSql(query.sort, cursor) : null;
  const pageWhere = whereSql(keyset ? [...base, keyset] : base);
  const countWhere = whereSql(base);
  const yearWhere = whereSql([accessSql(userId, accessibleIds, query.relationshipId), ...filterSql(userId, query, false)]);
  const includeYears = !query.cursor;

  const pagePromise = db.execute(sql`
    SELECT
      m.id AS "id",
      m.owner_id AS "ownerId",
      m.relationship_id AS "relationshipId",
      m.source AS "source",
      m.title AS "title",
      m.description AS "description",
      m.date AS "date",
      m.tags AS "tags",
      m.quotes AS "quotes",
      m.metadata AS "metadata",
      m.visibility AS "visibility",
      m.is_favorite AS "isFavorite",
      m.location AS "location",
      m.source_import_id AS "sourceImportId",
      CASE
        WHEN jsonb_typeof(m.source_message_ids) = 'array' THEN jsonb_array_length(m.source_message_ids)
        ELSE 0
      END AS "evidenceCount",
      m.emotion AS "emotion",
      m.created_at AS "createdAt",
      m.updated_at AS "updatedAt",
      r.partner_name AS "collectionPartnerName",
      COALESCE(imported_cover.id, user_cover.id) AS "coverId",
      imported_cover.chat_media_id AS "coverChatMediaId",
      imported_cover.url AS "coverUrl",
      COALESCE(imported_cover.mime_type, user_cover.mime_type) AS "coverMimeType",
      COALESCE(imported_cover.category, user_cover.category) AS "coverCategory",
      CASE
        WHEN imported_cover.id IS NOT NULL THEN 'imported'
        WHEN user_cover.id IS NOT NULL THEN 'user'
        ELSE NULL
      END AS "coverOrigin"
    FROM memories m
    LEFT JOIN relationships r ON r.id = m.relationship_id
    LEFT JOIN LATERAL (
      SELECT mm.id, mm.url, mm.mime_type, mm.category, mm.chat_media_id
      FROM memory_media mm
      WHERE mm.memory_id = m.id
      ORDER BY
        CASE
          WHEN coalesce(mm.mime_type, '') ILIKE 'video%' OR coalesce(mm.category, '') ILIKE '%video%' THEN 1
          ELSE 0
        END,
        mm.created_at ASC
      LIMIT 1
    ) imported_cover ON true
    LEFT JOIN LATERAL (
      SELECT u.id, u.mime_type, u.category
      FROM user_added_media u
      LEFT JOIN memory_perspectives p ON p.id = u.perspective_id
      WHERE u.memory_id = m.id
        AND (
          u.perspective_id IS NULL
          OR p.visibility IS DISTINCT FROM 'PRIVATE'
          OR u.added_by_user_id = ${userId}
          OR p.user_id = ${userId}
        )
      ORDER BY
        CASE
          WHEN coalesce(u.mime_type, '') ILIKE 'video%' OR coalesce(u.category, '') ILIKE '%video%' THEN 1
          ELSE 0
        END,
        u.created_at ASC
      LIMIT 1
    ) user_cover ON imported_cover.id IS NULL
    WHERE ${pageWhere}
    ORDER BY ${orderSql(query.sort)}
    LIMIT ${query.limit + 1}
  `);

  const countPromise = db.execute(sql`
    SELECT count(*)::int AS "total"
    FROM memories m
    LEFT JOIN relationships r ON r.id = m.relationship_id
    WHERE ${countWhere}
  `);

  const yearsPromise = includeYears
    ? db.execute(sql`
        SELECT DISTINCT EXTRACT(YEAR FROM m.date)::int AS "year"
        FROM memories m
        LEFT JOIN relationships r ON r.id = m.relationship_id
        WHERE ${yearWhere}
        ORDER BY 1 DESC
      `)
    : Promise.resolve([]);

  const [pageResult, countResult, yearResult] = await Promise.all([pagePromise, countPromise, yearsPromise]);
  const pageRows = rowsOf<ListRow>(pageResult);
  const hasMore = pageRows.length > query.limit;
  const slice = hasMore ? pageRows.slice(0, query.limit) : pageRows;
  const data = slice.map(mapRow);
  const last = data[data.length - 1];
  const nextCursor = hasMore && last
    ? encodeMemoryCursor({
        s: query.sort,
        v: cursorValueForSort(query.sort, last),
        id: last.id,
      })
    : null;
  const total = Number(rowsOf<{ total: number }>(countResult)[0]?.total || 0);
  const years = includeYears
    ? rowsOf<{ year: number }>(yearResult).map((row) => Number(row.year)).filter((year) => Number.isFinite(year))
    : [];

  return {
    data,
    meta: { total, nextCursor, hasMore, years },
  };
}

type CoverRow = Pick<ListRow, 'id' | 'coverId' | 'coverChatMediaId' | 'coverUrl' | 'coverMimeType' | 'coverCategory' | 'coverOrigin'>;

/** One query for the first image on each memory. Prefers imported media, then member-added media. */
export async function loadMemoryCoverMedia(userId: string, memoryIds: string[]) {
  const covers = new Map<string, ListedMemory['media']>();
  if (memoryIds.length === 0) return covers;
  const ids = sql.join(memoryIds.map((id) => sql`${id}`), sql`, `);
  const result = await db.execute(sql`
    SELECT
      m.id AS "id",
      COALESCE(imported_cover.id, user_cover.id) AS "coverId",
      imported_cover.chat_media_id AS "coverChatMediaId",
      imported_cover.url AS "coverUrl",
      COALESCE(imported_cover.mime_type, user_cover.mime_type) AS "coverMimeType",
      COALESCE(imported_cover.category, user_cover.category) AS "coverCategory",
      CASE
        WHEN imported_cover.id IS NOT NULL THEN 'imported'
        WHEN user_cover.id IS NOT NULL THEN 'user'
        ELSE NULL
      END AS "coverOrigin"
    FROM memories m
    LEFT JOIN LATERAL (
      SELECT mm.id, mm.url, mm.mime_type, mm.category, mm.chat_media_id
      FROM memory_media mm
      WHERE mm.memory_id = m.id
      ORDER BY
        CASE
          WHEN coalesce(mm.mime_type, '') ILIKE 'video%' OR coalesce(mm.category, '') ILIKE '%video%' THEN 1
          ELSE 0
        END,
        mm.created_at ASC
      LIMIT 1
    ) imported_cover ON true
    LEFT JOIN LATERAL (
      SELECT u.id, u.mime_type, u.category
      FROM user_added_media u
      LEFT JOIN memory_perspectives p ON p.id = u.perspective_id
      WHERE u.memory_id = m.id
        AND (
          u.perspective_id IS NULL
          OR p.visibility IS DISTINCT FROM 'PRIVATE'
          OR u.added_by_user_id = ${userId}
          OR p.user_id = ${userId}
        )
      ORDER BY
        CASE
          WHEN coalesce(u.mime_type, '') ILIKE 'video%' OR coalesce(u.category, '') ILIKE '%video%' THEN 1
          ELSE 0
        END,
        u.created_at ASC
      LIMIT 1
    ) user_cover ON imported_cover.id IS NULL
    WHERE m.id IN (${ids})
  `);
  for (const row of rowsOf<CoverRow>(result)) {
    covers.set(row.id, coverMedia(row));
  }
  return covers;
}
