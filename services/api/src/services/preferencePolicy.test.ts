import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { buildManualMemory } from './memoryExperience';
import {
  allowsInAppNotifications,
  resolveGenerationTone,
  resolveMemoryVisibility,
  resolveOmittedShareVisibility,
  suggestionsEnabled,
} from './preferencePolicy';

const owner = '11111111-1111-4111-8111-111111111111';
const collection = '33333333-3333-4333-8333-333333333333';

describe('default memory visibility', () => {
  it('uses a PRIVATE user default when the request omits visibility', () => {
    expect(resolveMemoryVisibility({
      requested: undefined,
      userDefault: 'PRIVATE',
      collectionDefault: 'SHARED',
    })).toBe('PRIVATE');
    const built = buildManualMemory({
      ownerId: owner,
      relationshipId: collection,
      body: { title: 'Unspecified visibility' },
      defaultVisibility: 'PRIVATE',
    });
    expect(built.values.visibility).toBe('PRIVATE');
  });

  it('keeps an explicit visibility and a stricter collection default', () => {
    expect(resolveMemoryVisibility({
      requested: 'SHARED',
      userDefault: 'PRIVATE',
      collectionDefault: 'PRIVATE',
    })).toBe('SHARED');
    expect(resolveMemoryVisibility({
      requested: undefined,
      userDefault: 'SHARED',
      collectionDefault: 'PRIVATE',
    })).toBe('PRIVATE');
    expect(() => resolveMemoryVisibility({
      requested: 'public',
      userDefault: 'PRIVATE',
    })).toThrow(/PRIVATE or SHARED/);
  });
});

describe('generation tone precedence', () => {
  it('prefers a valid collection override, then the user tone, then warm', () => {
    expect(resolveGenerationTone({
      collectionTone: 'poetic',
      userTone: 'concise',
      applyCollectionOverride: true,
    })).toBe('poetic');
    expect(resolveGenerationTone({
      collectionTone: 'default',
      userTone: 'nostalgic',
      applyCollectionOverride: true,
    })).toBe('nostalgic');
    expect(resolveGenerationTone({
      collectionTone: 'write whatever you want',
      userTone: 'concise',
      applyCollectionOverride: true,
    })).toBe('concise');
    expect(resolveGenerationTone({
      collectionTone: 'poetic',
      userTone: 'concise',
      applyCollectionOverride: false,
    })).toBe('concise');
    expect(resolveGenerationTone({
      userTone: 'not-a-tone',
      applyCollectionOverride: false,
    })).toBe('warm');
  });
});

describe('other saved preferences', () => {
  it('skips suggestions only when the saved value is false', () => {
    expect(suggestionsEnabled(false)).toBe(false);
    expect(suggestionsEnabled(true)).toBe(true);
    expect(suggestionsEnabled(undefined)).toBe(true);
  });

  it('maps an omitted share visibility from defaultSharing', () => {
    expect(resolveOmittedShareVisibility('INVITE_ONLY')).toBe('private');
    expect(resolveOmittedShareVisibility('LINK_SHARING')).toBe('link');
    expect(resolveOmittedShareVisibility('PUBLIC')).toBe('external');
    expect(resolveOmittedShareVisibility(undefined)).toBe('private');
  });

  it('treats a missing in-app preference as enabled', () => {
    expect(allowsInAppNotifications({ inAppNotifications: false })).toBe(false);
    expect(allowsInAppNotifications({ inAppNotifications: true })).toBe(true);
    expect(allowsInAppNotifications(undefined)).toBe(true);
  });

  it('keeps imported candidate acceptance private', () => {
    const source = readFileSync(new URL('./memoryCandidates.ts', import.meta.url), 'utf8');
    expect(source).toContain("visibility: 'PRIVATE'");
  });
});
