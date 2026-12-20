import { describe, expect, it } from 'vitest';
import {
  applyMemoryEdit,
  buildManualMemory,
  canViewMemory,
  confidenceLevel,
  keptMemoryMetadata,
  presentMemory,
} from './memoryExperience';

const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const collection = '33333333-3333-4333-8333-333333333333';

describe('manual memory creation', () => {
  it('requires a title and forces manual provenance', () => {
    expect(() => buildManualMemory({ ownerId: owner, relationshipId: collection, body: { title: '  ' } })).toThrow(/Title/);
    const built = buildManualMemory({
      ownerId: owner,
      relationshipId: collection,
      body: {
        title: 'Our first trip to Lahore',
        description: 'We went together',
        date: '2026-01-14',
        datePrecision: 'day',
        people: ['Me', 'Me', 'Partner'],
        place: 'Lahore',
        emotion: 'excitement',
        tags: ['travel', 'Travel', 'first'],
        visibility: 'PRIVATE',
        source: 'AI',
        sourceType: 'imported',
        sourceImportId: collection,
      },
    });
    expect(built.values.source).toBe('MANUAL');
    expect(built.values.confidence).toBeNull();
    expect(built.values.placeName).toBe('Lahore');
    expect(built.values.emotion).toBe('Excitement');
    expect(built.values.datePrecision).toBe('day');
    expect(built.people).toEqual(['Me', 'Partner']);
    expect(built.tags).toEqual(['travel', 'first']);
    expect(built.values).not.toHaveProperty('sourceImportId');
  });

  it('keeps month precision instead of pretending the day is exact', () => {
    const built = buildManualMemory({
      ownerId: owner,
      relationshipId: collection,
      body: { title: 'Spring', date: '2024-03', datePrecision: 'month' },
    });
    expect(built.values.datePrecision).toBe('month');
    const presented = presentMemory({ ...built.values, id: 'm1', metadata: built.values.metadata });
    expect(presented.datePrecision).toBe('month');
    expect(presented.sourceType).toBe('manual');
    expect(presented.confidence).toBeNull();
    expect(presented.confidenceLevel).toBeNull();
  });

  it('rejects an emotion outside the taxonomy', () => {
    const built = buildManualMemory({
      ownerId: owner,
      relationshipId: collection,
      body: { title: 'Day', emotion: 'chaotic-energy' },
    });
    expect(built.values.emotion).toBeNull();
  });
});

describe('imported memory provenance', () => {
  const metadata = keptMemoryMetadata({
    aiMetadata: { pipeline: 'chunk-v2' },
    sourceMessageIds: ['msg-1', 'msg-2'],
    mediaIds: ['media-1'],
    importId: collection,
    participantSnapshot: { participants: [{ displayName: 'Partner' }] },
    confidence: 82,
    title: 'First Date',
    description: 'You both went out.',
    hasEventDate: true,
    hasLocation: false,
  });

  it('stores confidence, evidence ids, and original AI text', () => {
    expect(confidenceLevel(82)).toBe('high');
    expect(confidenceLevel(50)).toBe('medium');
    expect(confidenceLevel(10)).toBe('needs_review');
    expect(confidenceLevel(null)).toBeNull();
    expect(metadata.confidence).toBe(82);
    expect(metadata.sourceMessageIds).toEqual(['msg-1', 'msg-2']);
    expect(metadata.importId).toBe(collection);
    expect((metadata.originalAi as { title: string }).title).toBe('First Date');
  });

  it('keeps source, import, and evidence when the user edits the title', () => {
    const existing = {
      source: 'AI',
      title: 'First Date',
      description: 'You both went out.',
      date: '2024-03-14T00:00:00.000Z',
      location: null,
      tags: [],
      metadata,
      visibility: 'PRIVATE',
    };
    const edited = applyMemoryEdit(existing, {
      title: 'Our First Date at Café',
      source: 'MANUAL',
      sourceType: 'manual',
      sourceImportId: null,
    });
    expect(edited.patch).not.toHaveProperty('source');
    expect(edited.patch).not.toHaveProperty('sourceImportId');
    expect(edited.patch.title).toBe('Our First Date at Café');
    const nextMeta = edited.patch.metadata as Record<string, unknown>;
    expect(nextMeta.sourceMessageIds).toEqual(['msg-1', 'msg-2']);
    expect(nextMeta.importId).toBe(collection);
    expect(nextMeta.participantSnapshot).toEqual(metadata.participantSnapshot);
    expect((nextMeta.originalAi as { title: string }).title).toBe('First Date');
    expect(nextMeta.userVerifiedFields).toEqual(['title']);
    const presented = presentMemory({
      source: 'AI',
      sourceImportId: collection,
      confidence: 82,
      metadata: nextMeta,
      relationshipId: collection,
    });
    expect(presented.sourceType).toBe('imported');
    expect(presented.sourceImportId).toBe(collection);
    expect(presented.confidenceLevel).toBe('high');
    expect(presented.evidenceCount).toBe(2);
  });

  it('does not invent confidence for a legacy manual memory', () => {
    const presented = presentMemory({
      source: 'MANUAL',
      title: 'Old note',
      metadata: {},
      relationshipId: collection,
    });
    expect(presented.confidence).toBeNull();
    expect(presented.confidenceLevel).toBeNull();
    expect(presented.evidenceCount).toBeNull();
    expect(presented.status).toBe('saved');
    expect(presented.people || presented.participantNames).toEqual([]);
  });
});

describe('memory privacy and lifecycle', () => {
  const memory = { ownerId: owner, visibility: 'PRIVATE' as const, deletedAt: null };

  it('hides a private memory from another member', () => {
    expect(canViewMemory(other, memory, true)).toBe(false);
    expect(canViewMemory(owner, memory, false)).toBe(true);
  });

  it('allows members to see a members-only memory', () => {
    expect(canViewMemory(other, { ...memory, visibility: 'SHARED' }, true)).toBe(true);
    expect(canViewMemory(other, { ...memory, visibility: 'SHARED' }, false)).toBe(false);
  });

  it('hides deleted memories from everyone', () => {
    expect(canViewMemory(owner, { ...memory, deletedAt: new Date() }, true)).toBe(false);
  });

  it('marks archive without clearing provenance fields', () => {
    const presented = presentMemory({
      source: 'AI',
      sourceImportId: collection,
      archivedAt: '2026-01-01T00:00:00.000Z',
      metadata: { importId: collection, sourceMessageIds: ['msg-1'], confidence: 20 },
    });
    expect(presented.status).toBe('archived');
    expect(presented.isArchived).toBe(true);
    expect(presented.sourceImportId).toBe(collection);
    expect(presented.confidenceLevel).toBe('needs_review');
  });
});
