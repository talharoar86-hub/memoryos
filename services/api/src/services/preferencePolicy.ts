import { normalizeAiTone, type AiTone } from '@memoryos/ai';

export type MemoryVisibility = 'PRIVATE' | 'SHARED';
export type ShareVisibilityChoice = 'private' | 'link' | 'external';

/**
 * Visibility when a manual create request omits the field.
 * An explicit PRIVATE or SHARED value wins.
 * A collection default of PRIVATE is stricter than the user default.
 * A stored collection SHARED default does not override a user PRIVATE default.
 * Imported-candidate keep stays PRIVATE in memoryCandidates and does not use this helper.
 */
export function resolveMemoryVisibility(input: {
  requested: unknown;
  userDefault?: string | null;
  collectionDefault?: string | null;
}): MemoryVisibility {
  if (input.requested === 'PRIVATE' || input.requested === 'SHARED') return input.requested;
  if (input.requested !== undefined && input.requested !== null && input.requested !== '') {
    throw new Error('Visibility must be PRIVATE or SHARED.');
  }
  if (input.collectionDefault === 'PRIVATE') return 'PRIVATE';
  if (input.userDefault === 'PRIVATE' || input.userDefault === 'SHARED') return input.userDefault;
  if (input.collectionDefault === 'SHARED') return 'SHARED';
  return 'SHARED';
}

/**
 * Story generation precedence: a valid collection tone override, then the user's
 * saved AI tone, then warm. Only the supported tone enum is accepted.
 * "default", empty, and free text fall through. They are not inserted into the prompt.
 */
export function resolveGenerationTone(input: {
  collectionTone?: unknown;
  userTone?: unknown;
  applyCollectionOverride: boolean;
}): AiTone {
  if (input.applyCollectionOverride && typeof input.collectionTone === 'string') {
    const override = input.collectionTone.trim().toLowerCase();
    if (override && override !== 'default') {
      const normalized = normalizeAiTone(override);
      if (normalized === override) return normalized;
    }
  }
  return normalizeAiTone(input.userTone);
}

export function suggestionsEnabled(autoSuggestMemories: unknown): boolean {
  return autoSuggestMemories !== false;
}

/** Applied only when the share request omits visibility. */
export function resolveOmittedShareVisibility(defaultSharing: unknown): ShareVisibilityChoice {
  if (defaultSharing === 'LINK_SHARING') return 'link';
  if (defaultSharing === 'PUBLIC') return 'external';
  return 'private';
}

export function allowsInAppNotifications(preferences: { inAppNotifications?: boolean } | null | undefined): boolean {
  return preferences?.inAppNotifications !== false;
}
