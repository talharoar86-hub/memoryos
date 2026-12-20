import type { Memory, MemoryDatePrecision } from '@memoryos/api-client';
import { asMemoryQuotes } from '@/lib/memoryQuotes';

export const MEMORY_EMOTIONS = [
  'Love',
  'Joy',
  'Excitement',
  'Peace',
  'Nostalgia',
  'Funny',
  'Proud',
  'Surprise',
  'Sad',
  'Grateful',
] as const;

const CONFIDENCE_HINT = 'Confidence reflects how strongly the available source evidence supports this memory.';

export function confidenceHint(): string {
  return CONFIDENCE_HINT;
}

export function isImportedMemory(memory: { source?: string | null; sourceType?: string | null }): boolean {
  return memory.sourceType === 'imported' || memory.source === 'AI';
}

export function memorySourceLabel(memory: { source?: string | null; sourceType?: string | null }): 'Imported' | 'Manual' {
  return isImportedMemory(memory) ? 'Imported' : 'Manual';
}

export function formatMemoryDate(date?: string | null, precision?: string | null): string {
  if (precision === 'unknown') return 'Date unknown';
  if (!date) return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  if (precision === 'year') {
    return String(parsed.getFullYear());
  }
  if (precision === 'month') {
    return parsed.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }
  return parsed.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

export function memoryEmotion(memory: Memory): string | null {
  if (typeof memory.emotion === 'string' && memory.emotion.trim()) return memory.emotion.trim();
  const fromMeta = memory.metadata && typeof memory.metadata.emotion === 'string'
    ? memory.metadata.emotion.trim()
    : '';
  return fromMeta || null;
}

export function memoryPlace(memory: Memory): string | null {
  if (typeof memory.place === 'string' && memory.place.trim()) return memory.place.trim();
  const metaPlace = memory.metadata && typeof memory.metadata.place === 'string'
    ? memory.metadata.place.trim()
    : '';
  if (metaPlace) return metaPlace;
  if (typeof memory.location === 'string') return memory.location;
  return memory.location?.name?.trim() || null;
}

export function memoryEvidenceCount(memory: Memory): number | null {
  if (!isImportedMemory(memory)) return null;
  if (typeof memory.evidenceCount === 'number' && memory.evidenceCount > 0) return memory.evidenceCount;
  const ids = memory.metadata && Array.isArray(memory.metadata.sourceMessageIds)
    ? memory.metadata.sourceMessageIds
    : [];
  return ids.length > 0 ? ids.length : null;
}

export function memoryConfidenceLabel(memory: Memory): Memory['confidenceLabel'] {
  if (!isImportedMemory(memory)) return null;
  if (memory.confidenceLabel) return memory.confidenceLabel;
  const raw = memory.confidence ?? memory.metadata?.confidence;
  const numeric = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(numeric)) return null;
  const score = numeric > 0 && numeric < 1 ? Math.round(numeric * 100) : Math.round(numeric);
  if (score < 0 || score > 100) return null;
  if (score >= 75) return 'High confidence';
  if (score >= 45) return 'Medium confidence';
  return 'Needs review';
}

export function fieldWasAi(memory: Memory, field: string): boolean {
  if (!isImportedMemory(memory)) return false;
  const generated = memory.aiGeneratedFields
    || (Array.isArray(memory.metadata?.aiGeneratedFields) ? memory.metadata.aiGeneratedFields.map(String) : []);
  const verified = memory.userVerifiedFields
    || (Array.isArray(memory.metadata?.userVerifiedFields) ? memory.metadata.userVerifiedFields.map(String) : []);
  return generated.includes(field) && !verified.includes(field);
}

export function fieldNote(memory: Memory, field: string): string | null {
  if (!fieldWasAi(memory, field)) return null;
  if (field === 'emotion') return 'AI detected';
  if (field === 'place' || field === 'date') return 'From conversation';
  return 'From your conversation';
}

export function memoryReviewState(memory: Memory): string {
  if (memory.reviewState) return memory.reviewState;
  return isImportedMemory(memory) ? 'Reviewed by you' : 'Added by you';
}

export function memoryPeople(memory: Memory): string[] {
  if (memory.participantNames && memory.participantNames.length > 0) return memory.participantNames;
  const speakers = asMemoryQuotes(memory.quotes).map((item) => item.speaker.trim()).filter(Boolean);
  return Array.from(new Set(speakers));
}

function metadataText(metadata: Memory['metadata'] | null | undefined, keys: string[]): string | null {
  if (!metadata) return null;
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

export function memoryMilestone(memory: Memory): string | null {
  const stored = metadataText(memory.metadata, ['milestone']);
  if (stored) return stored;
  const tag = (memory.tags || []).find((item) => /milestone|anniversary/i.test(item));
  return tag ? tag.replace(/^#/, '') : null;
}

export interface WhyItMatters {
  text: string;
  milestone: string | null;
  /** True when the sentence is an AI reading of imported or stored evidence. */
  ai: boolean;
}

export function whyThisMemoryMatters(memory: Memory): WhyItMatters | null {
  const analysis = memory.metadata && typeof memory.metadata.aiAnalysis === 'object' && memory.metadata.aiAnalysis
    ? memory.metadata.aiAnalysis as Record<string, unknown>
    : null;
  if (!analysis || analysis.status !== 'ready') return null;
  const text = typeof analysis.whyItMatters === 'string' ? analysis.whyItMatters.trim() : '';
  if (!text) return null;
  const milestone = typeof analysis.milestoneType === 'string' && analysis.milestoneType.trim()
    ? analysis.milestoneType.trim()
    : null;
  return { text, milestone, ai: true };
}

export type LocationConfidence = 'confirmed' | 'inferred' | 'unavailable';

export interface LocationView {
  state: LocationConfidence;
  place: string | null;
  city: string | null;
  country: string | null;
  source: string;
  note: string;
}

export function locationView(memory: Memory): LocationView {
  const detail = memory.locationDetail;
  if (detail) {
    const state: LocationConfidence = detail.confidence === 'confirmed'
      ? 'confirmed'
      : detail.confidence === 'inferred'
        ? 'inferred'
        : 'unavailable';
    return {
      state,
      place: detail.placeName,
      city: detail.city,
      country: detail.country,
      source: detail.source === 'conversation'
        ? 'From the conversation'
        : detail.source === 'memory'
          ? 'Saved on the memory'
          : 'Unavailable',
      note: !detail.placeName && detail.latitude == null
        ? 'No place was saved with this memory.'
        : detail.confidence === 'inferred'
          ? 'MemoryOS inferred this place. It has not been confirmed.'
          : detail.confidence === 'confirmed'
            ? 'This place was confirmed.'
            : 'A place name is saved. Coordinates were not stored.',
    };
  }
  const place = memoryPlace(memory);
  if (!place) {
    return {
      state: 'unavailable',
      place: null,
      city: null,
      country: null,
      source: 'Unavailable',
      note: 'No place was saved with this memory.',
    };
  }
  const parts = place.split(',').map((part) => part.trim()).filter(Boolean);
  const city = parts.length >= 2 ? parts[0] : null;
  const country = parts.length >= 2 ? parts[parts.length - 1] : null;
  if (fieldWasAi(memory, 'place')) {
    return {
      state: 'inferred',
      place,
      city,
      country,
      source: 'From the conversation',
      note: 'MemoryOS inferred this place. It has not been confirmed.',
    };
  }
  const named = memory.location && typeof memory.location === 'object' && typeof memory.location.name === 'string';
  return {
    state: 'confirmed',
    place,
    city,
    country,
    source: named ? 'Memory metadata' : 'Added by you',
    note: 'This place is saved on the memory.',
  };
}

export function dateInputForPrecision(date: string | null | undefined, precision: MemoryDatePrecision): string {
  if (!date || precision === 'unknown') return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  if (precision === 'year') return String(year);
  if (precision === 'month') return `${year}-${month}`;
  return `${year}-${month}-${day}`;
}
