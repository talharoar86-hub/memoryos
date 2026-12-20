import { sql } from 'drizzle-orm';
import { extractTags, validateMemory } from '@memoryos/memory-engine';
import { memories } from '@memoryos/database/src/schema';
import { presentAiAnalysis } from './memoryDetailContract';

/** Default lists hide archived and deleted memories without removing them. */
export const activeMemorySql = sql`${memories.deletedAt} IS NULL AND ${memories.archivedAt} IS NULL AND coalesce(${memories.metadata}->>'archived', 'false') <> 'true'`;
export const notDeletedMemorySql = sql`${memories.deletedAt} IS NULL`;

export type DatePrecision = 'day' | 'month' | 'year' | 'unknown';
export type ConfidenceLabel = 'High confidence' | 'Medium confidence' | 'Needs review';
export type ConfidenceLevel = 'high' | 'medium' | 'needs_review';

const EMOTION_LABELS: Record<string, string> = {
  love: 'Love',
  joy: 'Joy',
  excitement: 'Excitement',
  peace: 'Peace',
  nostalgia: 'Nostalgia',
  funny: 'Funny',
  pride: 'Proud',
  proud: 'Proud',
  surprise: 'Surprise',
  sadness: 'Sad',
  sad: 'Sad',
  gratitude: 'Grateful',
  grateful: 'Grateful',
};

const DATE_PRECISIONS = new Set<DatePrecision>(['day', 'month', 'year', 'unknown']);
const PROTECTED_METADATA = [
  'participantSnapshot',
  'originalAi',
  'sourceMessageIds',
  'mediaIds',
  'importId',
  'aiGeneratedFields',
  'confidence',
  'evidenceCount',
  'reviewedAt',
  'pipeline',
  'promptVersion',
  'model',
  'chunkCount',
  'participantIds',
  'startMessageId',
  'endMessageId',
  'relatedMessageIds',
  'aiAnalysis',
] as const;

export function asRecord(value: unknown): Record<string, unknown> {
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

export function stringList(value: unknown, limit: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const names: string[] = [];
  for (const item of value) {
    const name = String(item ?? '').trim();
    if (!name || name.length > maxLength) continue;
    if (names.some((existing) => existing.toLowerCase() === name.toLowerCase())) continue;
    names.push(name);
    if (names.length >= limit) break;
  }
  return names;
}

export function normalizeConfidence(value: unknown): number | null {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return null;
  const scaled = numeric > 0 && numeric < 1 ? Math.round(numeric * 100) : Math.round(numeric);
  if (scaled < 0 || scaled > 100) return null;
  return scaled;
}

export function confidenceLevel(value: unknown): ConfidenceLevel | null {
  const score = normalizeConfidence(value);
  if (score === null) return null;
  if (score >= 75) return 'high';
  if (score >= 45) return 'medium';
  return 'needs_review';
}

export function confidenceLabel(value: unknown): ConfidenceLabel | null {
  const level = confidenceLevel(value);
  if (level === 'high') return 'High confidence';
  if (level === 'medium') return 'Medium confidence';
  if (level === 'needs_review') return 'Needs review';
  return null;
}

export function canViewMemory(
  viewerId: string,
  memory: { ownerId: string; visibility?: string | null; deletedAt?: Date | string | null },
  hasCollectionAccess: boolean,
): boolean {
  if (memory.deletedAt) return false;
  if (memory.ownerId === viewerId) return true;
  if (memory.visibility === 'PRIVATE') return false;
  return hasCollectionAccess;
}

export function parseDatePrecision(value: unknown): DatePrecision {
  return typeof value === 'string' && DATE_PRECISIONS.has(value as DatePrecision)
    ? value as DatePrecision
    : 'day';
}

function dateFromParts(body: Record<string, unknown>, precision: DatePrecision): Date {
  if (precision === 'unknown') return new Date();
  const raw = typeof body.date === 'string' ? body.date.trim() : '';
  if (precision === 'year') {
    const year = Number(raw.slice(0, 4));
    if (!Number.isInteger(year) || year < 1900 || year > 3000) {
      throw new Error('Enter a year for this memory.');
    }
    return new Date(Date.UTC(year, 0, 1, 12));
  }
  if (precision === 'month') {
    const match = /^(\d{4})-(\d{2})/.exec(raw);
    const year = match ? Number(match[1]) : NaN;
    const month = match ? Number(match[2]) : NaN;
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new Error('Enter a month and year for this memory.');
    }
    return new Date(Date.UTC(year, month - 1, 1, 12));
  }
  const date = raw ? new Date(raw) : new Date();
  if (Number.isNaN(date.getTime())) throw new Error('Enter a valid date.');
  return date;
}

function cleanEmotion(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const emotion = value.trim();
  if (!emotion) return null;
  return EMOTION_LABELS[emotion.toLowerCase()] || EMOTION_LABELS[emotion] || null;
}

export function locationDetail(
  place: string | null,
  location: unknown,
  aiGeneratedFields: string[],
  userVerifiedFields: string[],
) {
  const record = asRecord(location);
  const latitude = typeof record.latitude === 'number' && Number.isFinite(record.latitude) ? record.latitude : null;
  const longitude = typeof record.longitude === 'number' && Number.isFinite(record.longitude) ? record.longitude : null;
  const parts = (place || '').split(',').map((part) => part.trim()).filter(Boolean);
  const inferred = aiGeneratedFields.includes('place') && !userVerifiedFields.includes('place');
  const confirmed = Boolean(place) && userVerifiedFields.includes('place');
  return {
    placeName: place,
    city: parts.length >= 2 ? parts[0] : null,
    country: parts.length >= 2 ? parts[parts.length - 1] : null,
    latitude,
    longitude,
    source: !place && latitude === null ? null : (inferred ? 'conversation' : 'memory'),
    confidence: !place && latitude === null ? null : (confirmed ? 'confirmed' : inferred ? 'inferred' : null),
  };
}

function cleanPlace(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const place = value.trim();
  if (!place || place.length > 120) return null;
  return place;
}

export function participantNamesFromMetadata(metadata: unknown): string[] {
  const record = asRecord(metadata);
  const verified = Array.isArray(record.userVerifiedFields) && record.userVerifiedFields.includes('people');
  if (verified) return stringList(record.people, 12, 80);
  const snapshot = asRecord(record.participantSnapshot);
  return stringList(
    Array.isArray(snapshot.participants)
      ? snapshot.participants.map((person) => asRecord(person).displayName)
      : [],
    12,
    80,
  );
}

export function placeFromMemory(location: unknown, metadata: unknown): string | null {
  const record = asRecord(metadata);
  const verified = Array.isArray(record.userVerifiedFields) && record.userVerifiedFields.includes('place');
  if (verified) return cleanPlace(record.place);
  const fromMeta = cleanPlace(record.place);
  if (fromMeta) return fromMeta;
  if (typeof location === 'string') return cleanPlace(location);
  return cleanPlace(asRecord(location).name);
}

export function presentMemory<T extends Record<string, unknown>>(row: T): T & Record<string, unknown> {
  const metadata = asRecord(row.metadata);
  const source = String(row.source || '');
  const imported = source === 'AI' || row.sourceType === 'imported';
  const rawConfidence = row.confidence ?? metadata.confidence;
  const confidence = imported ? normalizeConfidence(rawConfidence) : null;
  const sourceIds = Array.isArray(row.sourceMessageIds)
    ? row.sourceMessageIds
    : Array.isArray(metadata.sourceMessageIds)
      ? metadata.sourceMessageIds
      : [];
  const evidenceFromMeta = typeof metadata.evidenceCount === 'number' ? metadata.evidenceCount : null;
  const evidenceFromColumn = typeof row.evidenceCount === 'number' ? row.evidenceCount : null;
  const evidenceCount = imported
    ? (sourceIds.length > 0 ? sourceIds.length : (evidenceFromColumn && evidenceFromColumn > 0 ? evidenceFromColumn : evidenceFromMeta))
    : null;
  const aiGeneratedFields = imported && Array.isArray(metadata.aiGeneratedFields)
    ? metadata.aiGeneratedFields.map((field) => String(field))
    : [];
  const userVerifiedFields = Array.isArray(metadata.userVerifiedFields)
    ? metadata.userVerifiedFields.map((field) => String(field))
    : [];
  const precision = typeof row.datePrecision === 'string'
    ? row.datePrecision
    : (typeof metadata.datePrecision === 'string' ? metadata.datePrecision : 'day');
  const archivedAt = row.archivedAt || null;
  const isArchived = Boolean(archivedAt) || metadata.archived === true || row.status === 'archived';
  const emotion = cleanEmotion(row.emotion) || cleanEmotion(metadata.emotion);
  const place = (typeof row.placeName === 'string' && row.placeName.trim()) || placeFromMemory(row.location, metadata);
  const analysis = presentAiAnalysis(metadata);
  const whyItMatters = analysis.available ? analysis.whyItMatters : null;
  const importance = analysis.available ? analysis.importance : null;
  const milestoneType = analysis.available ? analysis.milestoneType : null;
  const aiSummary = analysis.available ? analysis.summary : null;
  return {
    ...row,
    metadata,
    collectionId: row.relationshipId ?? null,
    sourceType: imported ? 'imported' : 'manual',
    sourceImportId: row.sourceImportId ?? null,
    status: isArchived ? 'archived' : 'saved',
    confidence,
    confidenceLevel: imported ? confidenceLevel(confidence) : null,
    confidenceLabel: imported ? confidenceLabel(confidence) : null,
    evidenceCount: typeof evidenceCount === 'number' && evidenceCount > 0 ? evidenceCount : null,
    datePrecision: precision,
    emotion,
    place,
    whyItMatters,
    importance,
    milestoneType,
    aiSummary,
    locationDetail: locationDetail(place, row.location, aiGeneratedFields, userVerifiedFields),
    isArchived,
    aiGeneratedFields,
    userVerifiedFields,
    participantNames: Array.isArray(row.participantNames) && row.participantNames.length > 0
      ? row.participantNames.map((name) => String(name)).filter((name) => name.trim().length > 0)
      : participantNamesFromMetadata(metadata),
    archivedAt: archivedAt instanceof Date ? archivedAt.toISOString() : (archivedAt || null),
    reviewState: imported
      ? (metadata.reviewedAt || userVerifiedFields.length > 0 ? 'Reviewed by you' : 'Needs review')
      : 'Added by you',
  };
}

export function keptMemoryMetadata(input: {
  aiMetadata: unknown;
  sourceMessageIds: string[];
  mediaIds: string[];
  importId: string;
  participantSnapshot: unknown;
  confidence: unknown;
  title: string;
  description: string | null;
  hasEventDate: boolean;
  hasLocation: boolean;
}): Record<string, unknown> {
  const confidence = normalizeConfidence(input.confidence);
  const aiGeneratedFields = ['title'];
  if (input.description) aiGeneratedFields.push('description');
  if (input.hasEventDate) aiGeneratedFields.push('date');
  if (input.hasLocation) aiGeneratedFields.push('place');
  return {
    ...asRecord(input.aiMetadata),
    sourceMessageIds: input.sourceMessageIds,
    mediaIds: input.mediaIds,
    importId: input.importId,
    participantSnapshot: input.participantSnapshot,
    ...(confidence === null ? {} : { confidence }),
    evidenceCount: input.sourceMessageIds.length,
    aiGeneratedFields,
    userVerifiedFields: [],
    reviewedAt: new Date().toISOString(),
    datePrecision: input.hasEventDate ? 'day' : 'unknown',
    originalAi: {
      title: input.title,
      description: input.description,
    },
  };
}

function markVerified(metadata: Record<string, unknown>, field: string, previous: unknown, next: unknown) {
  if (previous === next) return;
  const original = asRecord(metadata.originalAi);
  if (original[field] === undefined) original[field] = previous ?? null;
  metadata.originalAi = original;
  const verified = new Set(Array.isArray(metadata.userVerifiedFields) ? metadata.userVerifiedFields.map(String) : []);
  verified.add(field);
  metadata.userVerifiedFields = Array.from(verified);
  if (!metadata.reviewedAt) metadata.reviewedAt = new Date().toISOString();
}

export function buildManualMemory(input: {
  ownerId: string;
  relationshipId: string;
  body: Record<string, unknown>;
  defaultVisibility?: 'PRIVATE' | 'SHARED';
}) {
  const body = input.body;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title) throw new Error('Title is required.');
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const precision = parseDatePrecision(body.datePrecision);
  const date = dateFromParts(body, precision);
  const people = stringList(body.people, 12, 80);
  const place = cleanPlace(body.place);
  const emotion = cleanEmotion(body.emotion);
  const tags = stringList([...(Array.isArray(body.tags) ? body.tags : []), ...extractTags(description)], 8, 40);
  const visibility = body.visibility === 'PRIVATE' || body.visibility === 'SHARED'
    ? body.visibility
    : (body.visibility === undefined || body.visibility === null || body.visibility === '')
      ? (input.defaultVisibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED')
      : (() => { throw new Error('Visibility must be PRIVATE or SHARED.'); })();
  const yourSide = typeof body.yourSide === 'string' ? body.yourSide.trim() : '';
  const metadata: Record<string, unknown> = {
    datePrecision: precision,
    addedBy: 'user',
    ...(people.length ? {
      people,
      participantSnapshot: { participants: people.map((displayName) => ({ displayName, source: 'manual' })) },
    } : {}),
    ...(place ? { place } : {}),
    ...(emotion ? { emotion } : {}),
  };
  const validated = validateMemory({
    ownerId: input.ownerId,
    relationshipId: input.relationshipId,
    source: 'MANUAL',
    title,
    description: description || null,
    date,
    tags,
    visibility,
    metadata,
    location: null,
  });
  return {
    values: {
      ownerId: input.ownerId,
      relationshipId: input.relationshipId,
      source: 'MANUAL' as const,
      title: validated.title,
      description: validated.description || null,
      date: validated.date,
      location: null,
      tags,
      quotes: [] as Array<{ text: string; speaker: string; timestamp: string }>,
      metadata,
      visibility,
      datePrecision: precision,
      emotion,
      placeName: place,
      confidence: null,
      status: 'saved' as const,
      archivedAt: null,
      deletedAt: null,
    },
    yourSide,
    people,
    tags,
  };
}

export function applyMemoryEdit(
  existing: {
    source: string;
    title: string;
    description: string | null;
    date: Date | string;
    location: unknown;
    tags: unknown;
    metadata: unknown;
    visibility: string | null;
  },
  body: Record<string, unknown>,
) {
  const metadata = asRecord(existing.metadata);
  for (const key of PROTECTED_METADATA) {
    if (metadata[key] !== undefined) metadata[key] = asRecord(existing.metadata)[key] ?? metadata[key];
  }
  const imported = existing.source === 'AI';
  const next: Record<string, unknown> = { updatedAt: new Date() };
  if ('source' in body || 'sourceType' in body || 'sourceImportId' in body) {
    // Provenance is server-owned. Client payloads cannot reclassify a memory.
  }

  if (typeof body.title === 'string') {
    const title = body.title.trim();
    if (!title) throw new Error('Title is required.');
    if (title.length > 255) throw new Error('Title is too long.');
    if (imported) markVerified(metadata, 'title', existing.title, title);
    next.title = title;
  }
  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (imported) markVerified(metadata, 'description', existing.description || '', description);
    next.description = description || null;
  }
  if (body.date !== undefined || body.datePrecision !== undefined) {
    const precision = body.datePrecision !== undefined
      ? parseDatePrecision(body.datePrecision)
      : parseDatePrecision(metadata.datePrecision);
    const date = dateFromParts(
      body.date !== undefined ? body : { date: new Date(existing.date).toISOString() },
      precision,
    );
    const previousPrecision = parseDatePrecision(metadata.datePrecision);
    const previousDay = new Date(existing.date).toISOString().slice(0, 10);
    const nextDay = date.toISOString().slice(0, 10);
    if (imported && (previousPrecision !== precision || previousDay !== nextDay)) {
      markVerified(metadata, 'date', previousDay, nextDay);
    }
    metadata.datePrecision = precision;
    next.date = date;
    next.datePrecision = precision;
  }
  if (body.people !== undefined) {
    const people = stringList(body.people, 12, 80);
    const previousPeople = participantNamesFromMetadata(existing.metadata).join('\u0000');
    const nextPeople = people.join('\u0000');
    if (imported && previousPeople !== nextPeople) markVerified(metadata, 'people', previousPeople, nextPeople);
    metadata.people = people;
    if (!imported) {
      metadata.participantSnapshot = { participants: people.map((displayName) => ({ displayName, source: 'manual' })) };
    }
  }
  if (body.place !== undefined) {
    const place = cleanPlace(body.place);
    if (imported) markVerified(metadata, 'place', placeFromMemory(existing.location, existing.metadata), place);
    metadata.place = place;
    next.placeName = place;
  }
  if (body.emotion !== undefined) {
    const emotion = cleanEmotion(body.emotion);
    if (imported) markVerified(metadata, 'emotion', cleanEmotion(asRecord(existing.metadata).emotion), emotion);
    metadata.emotion = emotion;
    next.emotion = emotion;
  }
  if (body.tags !== undefined) {
    const description = typeof next.description === 'string'
      ? next.description
      : (existing.description || '');
    next.tags = stringList([...(Array.isArray(body.tags) ? body.tags : []), ...extractTags(description)], 8, 40);
  }
  if (body.visibility === 'PRIVATE' || body.visibility === 'SHARED') {
    next.visibility = body.visibility;
  }
  next.metadata = metadata;
  return { patch: next, people: body.people !== undefined ? stringList(body.people, 12, 80) : undefined, tags: next.tags };
}
