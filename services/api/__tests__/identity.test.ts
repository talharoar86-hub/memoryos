import { describe, it, expect } from 'vitest';
import {
  normalizeSenderKey,
  resolveDisplayName,
  resolveNamesInText,
  resolveSenderName,
  buildSpeakerToDisplayNameMap,
  buildParticipantSnapshot,
  resolveSenderFromSnapshot,
  findCurrentUser,
  selectedParticipants,
  type ParticipantIdentity,
} from '../src/services/identity';

function participant(over: Partial<ParticipantIdentity> & Pick<ParticipantIdentity, 'id' | 'originalName' | 'displayName' | 'senderKey'>): ParticipantIdentity {
  return {
    importId: 'import-1',
    normalizedName: over.senderKey ?? over.originalName,
    messageCount: 0,
    isCurrentUser: false,
    isSelected: true,
    ...over,
  };
}

describe('Participant identity — name priority', () => {
  // TEST 1 / TEST 8 — never invent full names.
  it('user-provided displayName takes priority', () => {
    expect(resolveDisplayName('Raza', 'Muhammad Raza')).toBe('Muhammad Raza');
  });

  it('falls back to original parsed name when no user name provided (Skip)', () => {
    expect(resolveDisplayName('Raza', undefined)).toBe('Raza');
    expect(resolveDisplayName('Raza', null)).toBe('Raza');
    expect(resolveDisplayName('Raza', '')).toBe('Raza');
  });

  // TEST 2 — skip behavior uses original parsed names.
  it('skip = use original parsed name exactly', () => {
    expect(resolveDisplayName('Ayesha', undefined)).toBe('Ayesha');
  });

  // TEST 8 — no AI name invention.
  it('never invents a full name from a short name', () => {
    expect(resolveDisplayName('Raza', undefined)).toBe('Raza');
    expect(resolveDisplayName('Ali', '')).toBe('Ali');
    expect(resolveDisplayName('Ali', null)).toBe('Ali');
    // An empty original name yields a safe generic label, never a fabricated name.
    expect(resolveDisplayName('', undefined)).toBe('Participant');
  });
});

describe('Participant identity — sender resolution', () => {
  it('resolves a raw sender name through the import mapping', () => {
    const participants = [
      participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' }),
      participant({ id: 'p2', originalName: 'Ayesha', displayName: 'Ayesha Khan', senderKey: 'ayesha' }),
    ];
    expect(resolveSenderName('Raza', participants)).toBe('Muhammad Raza');
    expect(resolveSenderName('Raza ', participants)).toBe('Muhammad Raza');
    expect(resolveSenderName('AYESHA', participants)).toBe('Ayesha Khan');
  });

  it('falls back to the raw sender name when unmatched (never invents)', () => {
    const participants = [participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' })];
    expect(resolveSenderName('Unknown', participants)).toBe('Unknown');
  });
});

describe('resolveNamesInText', () => {
  it('replaces original parsed name with confirmed displayName (whole word)', () => {
    const participants = [participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' })];
    expect(resolveNamesInText('Raza said hi', participants)).toBe('Muhammad Raza said hi');
  });

  it('does not alter names when displayName equals originalName', () => {
    const participants = [participant({ id: 'p1', originalName: 'Raza', displayName: 'Raza', senderKey: 'raza' })];
    expect(resolveNamesInText('Raza said hi', participants)).toBe('Raza said hi');
  });

  it('preserves substrings that are not the name', () => {
    const participants = [participant({ id: 'p1', originalName: 'Ali', displayName: 'Ali Khan', senderKey: 'ali' })];
    expect(resolveNamesInText('A list of items', participants)).toBe('A list of items');
  });

  it('replaces leftover single-character original names without touching English articles', () => {
    const participants = [
      participant({ id: 'p1', originalName: 'H', displayName: 'Hamid', senderKey: 'h' }),
      participant({ id: 'p2', originalName: '9', displayName: 'Talha', senderKey: '9' }),
    ];
    expect(resolveNamesInText('Hamid and h planned a trip', participants)).toBe('Hamid and Hamid planned a trip');
    expect(resolveNamesInText('9 joined later', participants)).toBe('Talha joined later');
  });

  it('never substitutes relationship names (TEST 7)', () => {
    const participants = [
      participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' }),
      participant({ id: 'p2', originalName: 'Ayesha', displayName: 'Ayesha Khan', senderKey: 'ayesha' }),
    ];
    const text = 'Ali and Sara went out';
    expect(resolveNamesInText(text, participants)).toBe('Ali and Sara went out');
  });
});

describe('Import-scoped identity independence (TEST 5 / TEST 6)', () => {
  it('two imports with the same originalName keep independent displayNames', () => {
    const importA = [
      participant({ id: 'a1', importId: 'importA', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' }),
      participant({ id: 'a2', importId: 'importA', originalName: 'Ayesha', displayName: 'Ayesha Khan', senderKey: 'ayesha' }),
    ];
    const importB = [
      participant({ id: 'b1', importId: 'importB', originalName: 'Raza', displayName: 'Raza', senderKey: 'raza' }),
      participant({ id: 'b2', importId: 'importB', originalName: 'Ali', displayName: 'Ali Khan', senderKey: 'ali' }),
    ];

    // Resolving through import A mapping
    expect(resolveNamesInText('Raza met Ayesha', importA)).toBe('Muhammad Raza met Ayesha Khan');
    // Resolving through import B mapping — Raza stays "Raza"
    expect(resolveNamesInText('Raza met Ali', importB)).toBe('Raza met Ali Khan');
  });

  it('rename in import A never mutates import B', () => {
    const importA = [participant({ id: 'a1', importId: 'importA', originalName: 'Raza', displayName: 'Raza', senderKey: 'raza' })];
    const importB = [participant({ id: 'b1', importId: 'importB', originalName: 'Raza', displayName: 'Raza', senderKey: 'raza' })];

    importA[0].displayName = 'Muhammad Raza';
    expect(resolveNamesInText('Raza', importA)).toBe('Muhammad Raza');
    expect(resolveNamesInText('Raza', importB)).toBe('Raza');
  });
});

describe('Participant snapshot (TEST: snapshot preservation)', () => {
  it('captures a immutable import-scoped snapshot', () => {
    const participants = [
      participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza', isCurrentUser: true }),
      participant({ id: 'p2', originalName: 'Ayesha', displayName: 'Ayesha Khan', senderKey: 'ayesha', isCurrentUser: false }),
    ];
    const snapshot = buildParticipantSnapshot({ importId: 'import-1' }, participants);

    expect(snapshot.importId).toBe('import-1');
    expect(snapshot.participants).toHaveLength(2);
    expect(snapshot.participants[0]).toEqual({
      id: 'p1',
      originalName: 'Raza',
      displayName: 'Muhammad Raza',
      senderKey: 'raza',
      isCurrentUser: true,
      isSelected: true,
    });
  });

  it('snapshot resolution is decoupled from later renames', () => {
    const snapshots = buildParticipantSnapshot(
      { importId: 'import-1' },
      [participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' })]
    );
    // The snapshot is a snapshot — "Muhammad Raza".
    expect(resolveSenderFromSnapshot('Raza', snapshots)).toBe('Muhammad Raza');
  });
});

describe('Group handling (TEST 3 / TEST 4)', () => {
  const group: ParticipantIdentity[] = [
    participant({ id: 'p1', originalName: 'Raza', displayName: 'Raza', senderKey: 'raza' }),
    participant({ id: 'p2', originalName: 'Ayesha', displayName: 'Ayesha', senderKey: 'ayesha', isSelected: true }),
    participant({ id: 'p3', originalName: 'Ali', displayName: 'Ali', senderKey: 'ali', isSelected: true }),
    participant({ id: 'p4', originalName: 'Sara', displayName: 'Sara', senderKey: 'sara', isSelected: true }),
    participant({ id: 'p5', originalName: 'Usman', displayName: 'Usman', senderKey: 'usman', isSelected: true }),
  ];

  it('defaults entire group selected', () => {
    expect(selectedParticipants(group)).toHaveLength(5);
  });

  it('subset selection keeps unselected messages conceptually intact', () => {
    group[2].isSelected = false; // deselect Ali
    group[3].isSelected = false; // deselect Sara
    const focus = selectedParticipants(group);
    expect(focus).toHaveLength(3);
    expect(focus.map((p) => p.displayName).sort()).toEqual(['Ayesha', 'Raza', 'Usman']);
  });
});

describe('buildSpeakerToDisplayNameMap', () => {
  it('maps senderKey, originalName and displayName forms to displayName', () => {
    const participants = [participant({ id: 'p1', originalName: 'Raza', displayName: 'Muhammad Raza', senderKey: 'raza' })];
    const map = buildSpeakerToDisplayNameMap(participants);
    expect(map.get('raza')).toBe('Muhammad Raza');
    expect(map.get(normalizeSenderKey('Raza'))).toBe('Muhammad Raza');
    expect(map.get(normalizeSenderKey('Muhammad Raza'))).toBe('Muhammad Raza');
  });
});

describe('normalizeSenderKey', () => {
  it('lowercases and collapses whitespace', () => {
    expect(normalizeSenderKey('  Muhammad   Raza ')).toBe('muhammad raza');
  });
});

describe('findCurrentUser (2-person "this is me")', () => {
  it('returns the marked current user', () => {
    const participants = [
      participant({ id: 'p1', originalName: 'Raza', displayName: 'Raza', senderKey: 'raza', isCurrentUser: true }),
      participant({ id: 'p2', originalName: 'Ayesha', displayName: 'Ayesha', senderKey: 'ayesha' }),
    ];
    const me = findCurrentUser(participants);
    expect(me?.id).toBe('p1');
  });
});
