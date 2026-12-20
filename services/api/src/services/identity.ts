export interface ParticipantIdentity {
  id: string;
  importId: string;
  originalName: string;
  displayName: string;
  senderKey: string;
  normalizedName: string;
  isCurrentUser: boolean;
  isSelected: boolean;
  messageCount: number;
}

export type ParticipantRow = ParticipantIdentity;

export interface ParticipantSnapshotEntry {
  id: string;
  originalName: string;
  displayName: string;
  senderKey: string;
  isCurrentUser: boolean;
  isSelected: boolean;
}

export interface ParticipantSnapshot {
  importId?: string;
  relationshipId?: string;
  participants: ParticipantSnapshotEntry[];
}

/**
 * Normalize a raw participant/sender name into a stable, case-insensitive
 * matching key. This is the SAME logic the WhatsApp parser uses, so a message's
 * `senderName` can be matched to a participant regardless of later renames.
 *
 * Never invents names — it only lowercases/trims/collapses whitespace.
 */
export function normalizeSenderKey(name: string): string {
  if (!name) return '';
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Resolve the display name for a participant using the documented priority:
 *
 * 1. user-provided displayName (if non-empty)
 * 2. the original parsed name (originalName)
 * 3. a safe generic label
 *
 * Never invents or expands a full name. If only "Raza" is provided, the result
 * is "Raza" — never "Muhammad Raza Khan".
 */
export function resolveDisplayName(
  originalName: string | null | undefined,
  customDisplayName?: string | null
): string {
  const trimmed = (customDisplayName ?? '').trim();
  if (trimmed.length > 0) return trimmed;
  const orig = (originalName ?? '').trim();
  if (orig.length > 0) return orig;
  return 'Participant';
}

/**
 * Build a lookup that maps every "matchable" form of a participant's name to
 * their resolved display name. Includes:
 *   - the participant's senderKey (normalized name of the message sender)
 *   - the lowercased originalName
 *   - the lowercased displayName
 *
 * Used to resolve a raw message `senderName` to the display name that should
 * appear in generated content.
 */
export function buildSpeakerToDisplayNameMap(
  participants: ParticipantIdentity[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of participants) {
    map.set(p.senderKey, p.displayName);
    map.set(normalizeSenderKey(p.originalName), p.displayName);
    map.set(normalizeSenderKey(p.displayName), p.displayName);
  }
  return map;
}

/**
 * Resolve a raw message sender name (as parsed from the chat) to the resolved
 * display name for the given import. Falls back to the raw sender name when no
 * participant match is found — it never invents a name.
 */
export function resolveSenderName(
  senderName: string,
  participants: ParticipantIdentity[]
): string {
  if (!senderName) return '';
  const map = buildSpeakerToDisplayNameMap(participants);
  const resolved =
    map.get(normalizeSenderKey(senderName)) ??
    map.get(senderName.trim().toLowerCase());
  return resolved ?? senderName;
}

/**
 * Apply a participant's confirmed display name to a piece of text that may
 * contain the original parsed name. Replaces whole-word, case-sensitive
 * occurrences of `originalName` with `displayName` (only when they differ).
 *
 * This is the single place where chat-derived text gets renamed — it never
 * substitutes relationship names, and it never invents names.
 */
const UNSAFE_SINGLE_CHAR_REPLACEMENTS = new Set(['a', 'i', 'A', 'I']);

export function resolveNamesInText(
  text: string | null | undefined,
  participants: ParticipantIdentity[]
): string {
  if (!text) return '';
  let out = text;
  const replacements = participants
    .map((p) => {
      const to = p.displayName;
      const from = p.originalName;
      if (!to || !from || from === to) return null;
      return { from, to };
    })
    .filter((row): row is { from: string; to: string } => !!row)
    .sort((a, b) => b.from.length - a.from.length);

  const seen = new Set<string>();
  for (const { from, to } of replacements) {
    if (seen.has(`${from}=>${to}`)) continue;
    seen.add(`${from}=>${to}`);
    if (from.length === 1 && UNSAFE_SINGLE_CHAR_REPLACEMENTS.has(from)) continue;
    const escaped = escapeRegExp(from);
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), to);
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build an immutable snapshot of participant identities, scoped to either an
 * import (Story) or a relationship (Wrapped, which aggregates multiple
 * imports). Stored on generated Story/Wrapped so later renames cannot mutate
 * already-generated content.
 */
export function buildParticipantSnapshot(
  scope: { importId?: string; relationshipId?: string },
  participants: ParticipantIdentity[]
): ParticipantSnapshot {
  return {
    importId: scope.importId,
    relationshipId: scope.relationshipId,
    participants: participants.map((p) => ({
      id: p.id,
      originalName: p.originalName,
      displayName: p.displayName,
      senderKey: p.senderKey,
      isCurrentUser: !!p.isCurrentUser,
      isSelected: !!p.isSelected,
    })),
  };
}

/**
 * Resolve a raw sender name against a previously-stored snapshot. Used when
 * rendering already-generated Story/Wrapped content so names reflect the
 * snapshot (not a later rename).
 */
export function resolveSenderFromSnapshot(
  senderName: string,
  snapshot: ParticipantSnapshot
): string {
  const map = new Map<string, string>();
  for (const p of snapshot.participants) {
    map.set(normalizeSenderKey(p.senderKey), p.displayName);
    map.set(normalizeSenderKey(p.originalName), p.displayName);
    map.set(normalizeSenderKey(p.displayName), p.displayName);
  }
  if (!senderName) return '';
  const key = normalizeSenderKey(senderName.trim());
  return map.get(key) ?? key ?? senderName;
}

/**
 * Extract the immutable participant identity snapshot carried by a generated
 * source (memory metadata, story row, or wrapped row). Used by Studio so that
 * any rendered person name resolves through the source's canonical mapping.
 */
export function extractParticipantSnapshot(
  sourceType: 'MEMORY' | 'STORY' | 'WRAPPED' | 'MANUAL' | string,
  sourceData: any
): ParticipantSnapshot | undefined {
  if (!sourceData) return undefined;
  switch (sourceType) {
    case 'MEMORY': {
      const meta = sourceData.metadata || sourceData.meta || {};
      return meta.participantSnapshot as ParticipantSnapshot | undefined;
    }
    case 'STORY': {
      const snap = sourceData.participantSnapshot;
      return snap ? (snap as ParticipantSnapshot) : undefined;
    }
    case 'WRAPPED': {
      const snap = sourceData.participantSnapshot;
      return snap ? (snap as ParticipantSnapshot) : undefined;
    }
    default:
      return undefined;
  }
}

/**
 * Whether a participant is "me" (the uploader / current user). For 2-person
 * chats there should be exactly one; for group chats this is informational.
 */
export function findCurrentUser(participants: ParticipantIdentity[]): ParticipantIdentity | undefined {
  return participants.find((p) => p.isCurrentUser);
}

/**
 * The set of participants selected for a group story focus. Defaults to the
 * whole group; a subset may be selected instead.
 */
export function selectedParticipants(participants: ParticipantIdentity[]): ParticipantIdentity[] {
  return participants.filter((p) => p.isSelected);
}
