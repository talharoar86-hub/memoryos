import { eq } from 'drizzle-orm';
import type { AiTone } from '@memoryos/ai';
import { relationships, users, type CollectionSettings, type UserPreferences } from '@memoryos/database/src/schema';
import { db } from '../lib/db';
import { resolveGenerationTone, suggestionsEnabled } from './preferencePolicy';

export async function loadGenerationTone(
  userId: string,
  relationshipId: string | null,
  applyCollectionOverride: boolean,
): Promise<AiTone> {
  const [userRow] = await db.select({ preferences: users.preferences }).from(users).where(eq(users.id, userId)).limit(1);
  let collectionTone: unknown;
  if (applyCollectionOverride && relationshipId) {
    const [rel] = await db.select({ settings: relationships.settings }).from(relationships).where(eq(relationships.id, relationshipId)).limit(1);
    collectionTone = (rel?.settings as CollectionSettings | null)?.aiDirectives?.toneOverride;
  }
  return resolveGenerationTone({
    collectionTone,
    userTone: (userRow?.preferences as UserPreferences | null)?.aiTone,
    applyCollectionOverride,
  });
}

export async function loadAutoSuggest(userId: string): Promise<boolean> {
  const [userRow] = await db.select({ preferences: users.preferences }).from(users).where(eq(users.id, userId)).limit(1);
  return suggestionsEnabled((userRow?.preferences as UserPreferences | null)?.autoSuggestMemories);
}
