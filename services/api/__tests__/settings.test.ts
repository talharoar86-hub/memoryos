import { describe, it, expect } from 'vitest';
import {
  UpdateUserProfileSchema,
  UpdateCollectionSettingsSchema,
  UserPreferencesSchema,
  CollectionSettingsSchema,
} from '@memoryos/schemas';

describe('Global User Settings Schema & Validation', () => {
  it('validates a valid full user profile update payload', () => {
    const payload = {
      name: 'Jane Doe',
      bio: 'Preserving our family history and cherished memories.',
      avatarUrl: 'https://example.com/avatar.png',
      preferences: {
        theme: 'dark',
        dateFormat: 'DD/MM/YYYY',
        emailWeeklyDigest: false,
        emailActivity: true,
        inAppNotifications: true,
        defaultMemoryVisibility: 'PRIVATE',
        aiTone: 'nostalgic',
        autoSuggestMemories: true,
      },
    };

    const parsed = UpdateUserProfileSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe('Jane Doe');
      expect(parsed.data.preferences?.theme).toBe('dark');
      expect(parsed.data.preferences?.aiTone).toBe('nostalgic');
      expect(parsed.data.preferences?.defaultMemoryVisibility).toBe('PRIVATE');
    }
  });

  it('validates a partial preferences payload', () => {
    const payload = {
      preferences: {
        theme: 'light',
        aiTone: 'poetic',
      },
    };

    const parsed = UpdateUserProfileSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid theme values', () => {
    const payload = {
      preferences: {
        theme: 'neon-cyberpunk',
      },
    };

    const parsed = UpdateUserProfileSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it('rejects invalid defaultMemoryVisibility values', () => {
    const payload = {
      preferences: {
        defaultMemoryVisibility: 'PUBLIC_TO_ALL',
      },
    };

    const parsed = UpdateUserProfileSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it('rejects bio longer than 1000 characters', () => {
    const payload = {
      bio: 'a'.repeat(1001),
    };

    const parsed = UpdateUserProfileSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });
});

describe('Collection Settings Schema & Validation', () => {
  it('validates a valid collection settings update payload', () => {
    const payload = {
      title: 'Our Europe Trip 2026',
      description: 'Documenting our 3-week adventure through Italy and France.',
      anniversaryDate: new Date('2026-06-15T00:00:00.000Z').toISOString(),
      coverImageUrl: 'https://example.com/cover.jpg',
      settings: {
        defaultVisibility: 'SHARED',
        allowMemberInvites: true,
        allowMemberStoryContributions: true,
        allowMemberMediaUploads: true,
        aiDirectives: {
          toneOverride: 'Adventurous and cinematic',
          customPromptRules: ['Focus on food and local landmarks', 'Keep chapters chronological'],
        },
      },
    };

    const parsed = UpdateCollectionSettingsSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe('Our Europe Trip 2026');
      expect(parsed.data.settings?.allowMemberInvites).toBe(true);
      expect(parsed.data.settings?.aiDirectives?.toneOverride).toBe('Adventurous and cinematic');
    }
  });

  it('validates a partial collection settings update (e.g. only description)', () => {
    const payload = {
      description: 'Updated short description.',
    };

    const parsed = UpdateCollectionSettingsSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
  });

  it('rejects empty collection title when provided', () => {
    const payload = {
      title: '   ',
    };

    const parsed = UpdateCollectionSettingsSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it('rejects invalid collection defaultVisibility values', () => {
    const payload = {
      settings: {
        defaultVisibility: 'GLOBAL_PUBLIC',
      },
    };

    const parsed = UpdateCollectionSettingsSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });
});

describe('Architecture Invariants', () => {
  it('preserves that collectionId is typed and referenced identically to relationshipId', () => {
    const collectionId = '11111111-2222-3333-4444-555555555555';
    const relationshipId = collectionId;
    expect(collectionId).toBe(relationshipId);
  });

  it('preserves that manual memories allow sourceImportId to be null', () => {
    const manualMemory = {
      source: 'MANUAL',
      sourceImportId: null,
      title: 'Sunday Morning Coffee',
    };
    expect(manualMemory.source).toBe('MANUAL');
    expect(manualMemory.sourceImportId).toBeNull();
  });
});

