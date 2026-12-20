import { describe, expect, it } from 'vitest';
import {
  cursorValueForSort,
  decodeMemoryCursor,
  encodeMemoryCursor,
  parseMemoryListQuery,
  toLikePattern,
} from './memoryListQuery';

const id = '11111111-1111-4111-8111-111111111111';

describe('memory list query', () => {
  it('paginates only when a limit or cursor is present', () => {
    expect(parseMemoryListQuery({}).paginate).toBe(false);
    expect(parseMemoryListQuery({ limit: '24' }).paginate).toBe(true);
    expect(parseMemoryListQuery({ limit: '24' }).limit).toBe(24);
    expect(parseMemoryListQuery({ limit: '500' }).limit).toBe(48);
  });

  it('reads filters the library sends', () => {
    const parsed = parseMemoryListQuery({
      q: 'rain',
      type: 'FAVORITES',
      source: 'AI',
      privacy: 'SHARED',
      media: 'MEDIA',
      year: '2019',
      sort: 'TITLE',
      member: id,
      relationshipId: id,
    });
    expect(parsed.q).toBe('rain');
    expect(parsed.type).toBe('FAVORITES');
    expect(parsed.source).toBe('AI');
    expect(parsed.privacy).toBe('SHARED');
    expect(parsed.media).toBe('MEDIA');
    expect(parsed.year).toBe(2019);
    expect(parsed.sort).toBe('TITLE');
    expect(parsed.memberId).toBe(id);
    expect(parsed.relationshipId).toBe(id);
  });

  it('round-trips a cursor for the active sort', () => {
    const encoded = encodeMemoryCursor({ s: 'NEWEST', v: '2020-01-02T00:00:00.000Z', id });
    expect(decodeMemoryCursor(encoded, 'NEWEST')).toEqual({ s: 'NEWEST', v: '2020-01-02T00:00:00.000Z', id });
    expect(decodeMemoryCursor(encoded, 'OLDEST')).toBeNull();
    expect(decodeMemoryCursor('not-a-cursor', 'NEWEST')).toBeNull();
  });

  it('uses the sort column as the cursor value', () => {
    const row = { date: '2020-05-01T00:00:00.000Z', createdAt: '2024-01-01T00:00:00.000Z', title: 'Cafe', id };
    expect(cursorValueForSort('NEWEST', row)).toBe(row.date);
    expect(cursorValueForSort('RECENT_ADDED', row)).toBe(row.createdAt);
    expect(cursorValueForSort('TITLE', row)).toBe('cafe');
  });

  it('escapes like wildcards', () => {
    expect(toLikePattern('100%_done')).toBe('%100\\%\\_done%');
  });
});
