import { describe, it, expect, vi } from 'vitest';

// The analytics module lives in the wrapped service which imports db + schema.
// These tests only exercise the PURE collection-scoped functions.
vi.mock('../src/lib/db', () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));

vi.mock('@memoryos/database/src/schema', () => ({
  users: { id: 'id', clerkUserId: 'clerk_user_id' },
  relationships: { id: 'id', user1Id: 'user1_id', user2Id: 'user2_id' },
  wrapped: { id: 'id', userId: 'user_id', sourceImportId: 'source_import_id', status: 'status', createdAt: 'created_at' },
  wrappedSlides: { id: 'id', wrappedId: 'wrapped_id' },
  chatMessages: { id: 'id', importId: 'import_id', sentAt: 'sent_at' },
  chatImports: { id: 'id', userId: 'user_id', relationshipId: 'relationship_id', status: 'status' },
  chatParticipants: { id: 'id', importId: 'import_id' },
  memories: { id: 'id', sourceImportId: 'source_import_id', source: 'source' },
  processingJobs: { id: 'id', status: 'status' },
}));

import {
  computeCollectionAnalytics,
  buildWrappedTitle,
  type CollectionMessage,
  type CollectionParticipant,
  type CollectionMemory,
} from '../src/services/wrapped';

// ── Test fixture builders ────────────────────────────────────────────
// Two collections (A and B) with different data shapes. Dates use the SAME
// day for the same-date isolation test.

function messagesFor(
  prefix: string,
  count: number,
  participantNames: string[],
  dayOffset = 0
): CollectionMessage[] {
  const base = new Date('2026-08-30T08:00:00Z');
  const messages: CollectionMessage[] = [];
  for (let i = 0; i < count; i++) {
    messages.push({
      senderName: participantNames[i % participantNames.length],
      messageText: `${prefix} message number ${i} with some conversation content.`,
      sentAt: new Date(base.getTime() + (dayOffset * 24 * 60 + i) * 60 * 1000),
      messageType: i % 10 === 0 ? 'image' : 'text',
      mediaReference: i % 10 === 0 ? `media-${prefix}-${i}.jpg` : null,
    });
  }
  return messages;
}

function participantsFor(names: string[], currentUserIndex: number | null): CollectionParticipant[] {
  return names.map((name, i) => ({
    displayName: name,
    originalName: name,
    senderKey: name.toLowerCase(),
    isCurrentUser: currentUserIndex === i,
    isSelected: true,
    messageCount: 0,
  }));
}

function memoriesFor(prefix: string, count: number, favorites = 0): CollectionMemory[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-mem-${i}`,
    title: `${prefix} memory ${i}`,
    description: `A kept memory from collection ${prefix}.`,
    isFavorite: i < favorites,
    date: new Date('2026-08-30T10:00:00Z'),
  }));
}

// ═════════════════════════════════════════════════════════════════════
// 22. DATA BOUNDARY — collection isolation
// ═════════════════════════════════════════════════════════════════════
describe('Wrapped collection isolation (data boundary)', () => {
  const participantsA = participantsFor(['Sarah', 'Me'], 1);
  const participantsB = participantsFor(['Alex', 'Sam', 'Me'], 2);

  const messagesA = messagesFor('A', 100, ['Sarah', 'Me']);
  const messagesB = messagesFor('B', 500, ['Alex', 'Sam', 'Me']);
  const memoriesA = memoriesFor('A', 10);
  const memoriesB = memoriesFor('B', 30);

  const analyticsA = computeCollectionAnalytics(messagesA, participantsA, memoriesA);
  const analyticsB = computeCollectionAnalytics(messagesB, participantsB, memoriesB);

  it('Collection A uses ONLY Collection A data', () => {
    expect(analyticsA.messageCount).toBe(100);
    expect(analyticsA.memoryCount).toBe(10);
    expect(analyticsA.participantCount).toBe(2);
    expect(analyticsA.chatType).toBe('DM');
  });

  it('Collection B uses ONLY Collection B data', () => {
    expect(analyticsB.messageCount).toBe(500);
    expect(analyticsB.memoryCount).toBe(30);
    expect(analyticsB.participantCount).toBe(3);
    expect(analyticsB.chatType).toBe('GROUP');
  });

  it('Wrapped A never contains B data (messages)', () => {
    expect(analyticsA.messageCount).not.toBe(600);
    expect(analyticsA.messageCount).toBe(100);
  });

  it('Wrapped A never contains B memories', () => {
    expect(analyticsA.memoryCount).not.toBe(40);
    expect(analyticsA.memoryHighlights.every((m) => m.id.startsWith('A-'))).toBe(true);
  });

  it('Wrapped B never contains A data (messages)', () => {
    expect(analyticsB.messageCount).not.toBe(600);
    expect(analyticsB.messageCount).toBe(500);
  });

  it('Wrapped B never contains A memories', () => {
    expect(analyticsB.memoryCount).not.toBe(40);
    expect(analyticsB.memoryHighlights.every((m) => m.id.startsWith('B-'))).toBe(true);
  });

  it('participant names come from each collection identity only', () => {
    expect(analyticsA.participantShares.map((p) => p.name).sort()).toEqual(['Me', 'Sarah']);
    expect(analyticsB.participantShares.map((p) => p.name).sort()).toEqual(['Alex', 'Me', 'Sam']);
    expect(analyticsA.participantShares.some((p) => p.name === 'Alex')).toBe(false);
  });

  it('participant percentages sum to ~100 for DM chats', () => {
    const total = analyticsA.participantShares.reduce((sum, p) => sum + p.percent, 0);
    expect(total).toBeGreaterThanOrEqual(99);
    expect(total).toBeLessThanOrEqual(101);
  });

  it('media counts come from the selected collection only', () => {
    expect(analyticsA.mediaCount).toBe(10);
    expect(analyticsB.mediaCount).toBe(50);
  });
});
// ═════════════════════════════════════════════════════════════════════
// 23. SAME-DATE ISOLATION — collections imported the same day
// ═════════════════════════════════════════════════════════════════════
describe('Same-day import isolation', () => {
  const participantsA = participantsFor(['Sarah', 'Me'], 1);
  const participantsB = participantsFor(['Sarah', 'Me'], 1);

  // Both imports have ALL messages on the exact same day.
  const messagesA = messagesFor('A', 1000, ['Sarah', 'Me'], 0);
  const messagesB = messagesFor('B', 2000, ['Sarah', 'Me'], 0);
  const memoriesA = memoriesFor('A', 10);
  const memoriesB = memoriesFor('B', 15);

  const analyticsA = computeCollectionAnalytics(messagesA, participantsA, memoriesA);
  const analyticsB = computeCollectionAnalytics(messagesB, participantsB, memoriesB);

  it('Wrapped A = 1000 messages / 10 memories despite same date as B', () => {
    expect(analyticsA.messageCount).toBe(1000);
    expect(analyticsA.memoryCount).toBe(10);
  });

  it('Wrapped B = 2000 messages / 15 memories despite same date as A', () => {
    expect(analyticsB.messageCount).toBe(2000);
    expect(analyticsB.memoryCount).toBe(15);
  });

  it('same-day imports are never merged (no 3000/25 aggregate)', () => {
    expect(analyticsA.messageCount + analyticsB.messageCount).toBe(3000);
    expect(analyticsA.messageCount).not.toBe(3000);
    expect(analyticsB.messageCount).not.toBe(3000);
  });
});

// ═════════════════════════════════════════════════════════════════════
// 25. EMPTY DATA — no kept memories / no messages
// ═════════════════════════════════════════════════════════════════════
describe('Empty data handling', () => {
  it('0 kept memories → memoryCount 0, empty highlights, no fake values', () => {
    const analytics = computeCollectionAnalytics(
      messagesFor('A', 50, ['Sarah', 'Me']),
      participantsFor(['Sarah', 'Me'], 1),
      []
    );
    expect(analytics.messageCount).toBe(50);
    expect(analytics.memoryCount).toBe(0);
    expect(analytics.favoriteMemoryCount).toBe(0);
    expect(analytics.memoryHighlights).toEqual([]);
  });

  it('0 messages → zeroed analytics with null time fields', () => {
    const analytics = computeCollectionAnalytics(
      [],
      participantsFor(['Sarah', 'Me'], 1),
      memoriesFor('A', 5)
    );
    expect(analytics.messageCount).toBe(0);
    expect(analytics.activeDays).toBe(0);
    expect(analytics.memoryCount).toBe(5);
    expect(analytics.busiestDay).toBeNull();
    expect(analytics.busiestWeekday).toBeNull();
    expect(analytics.busiestMonth).toBeNull();
    expect(analytics.favoriteHour).toBeNull();
    expect(analytics.firstMessageAt).toBeNull();
    expect(analytics.lastMessageAt).toBeNull();
    expect(analytics.quote).toBeNull();
    expect(analytics.recap.awards).toEqual([]);
    expect(analytics.recap.earliest).toBeNull();
    expect(analytics.recap.timeline).toEqual([]);
  });

  it('recap awards only name people from that collection', () => {
    const analytics = computeCollectionAnalytics(
      messagesFor('A', 100, ['Sarah', 'Me']),
      participantsFor(['Sarah', 'Me'], 1),
      memoriesFor('A', 2)
    );
    for (const award of analytics.recap.awards) {
      for (const name of award.name.split(' & ')) {
        expect(['Sarah', 'Me']).toContain(name);
      }
    }
    const counted = analytics.participantShares.reduce((sum, person) => sum + person.messageCount, 0);
    expect(counted).toBe(analytics.messageCount);
    expect(analytics.recap.earliest?.text.length).toBeGreaterThan(0);
  });
});

// ═════════════════════════════════════════════════════════════════════
// 20. TITLE — never invents names
// ═════════════════════════════════════════════════════════════════════
describe('Wrapped title generation', () => {
  it('2-person chat with current user → "Other & Me · Wrapped"', () => {
    const title = buildWrappedTitle(participantsFor(['Sarah', 'Me'], 1), 1248);
    expect(title).toBe('Sarah & Me · Wrapped');
  });

  it('2-person chat without current user → both real names', () => {
    const title = buildWrappedTitle(participantsFor(['Sarah', 'Tom'], null), 10);
    expect(title).toBe('Sarah & Tom · Wrapped');
  });

  it('group chat → count-based label, no invented names', () => {
    const title = buildWrappedTitle(participantsFor(['Alex', 'Sam', 'Jo', 'Me'], 3), 10);
    expect(title).toBe('4 Person Chat · Wrapped');
  });

  it('never fabricates a full name from a partial name', () => {
    const title = buildWrappedTitle(participantsFor(['Raza', 'Me'], 1), 10);
    expect(title).toContain('Raza');
    expect(title).not.toContain('Khan');
  });
});

