import { eq } from 'drizzle-orm';
import { AppError } from '../middleware/errorHandler';
import { db } from '../lib/db';
import { users, UserPreferences, defaultUserPreferences } from '@memoryos/database/src/schema';
import { assertCollectionAccess } from './collaboration';

export interface CreateOrUpdateUserInput {
  clerkUserId: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface CreateOrUpdateUserResult {
  user: typeof users.$inferSelect;
  action: 'created' | 'updated';
}

export interface UpdateUserProfileInput {
  name?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  preferences?: Partial<UserPreferences>;
}

export async function getOrCreateMemoryOSUser(input: CreateOrUpdateUserInput): Promise<CreateOrUpdateUserResult> {
  const maskedId = `${input.clerkUserId.substring(0, 8)}...`;
  console.log(`[users] getOrCreateMemoryOSUser started clerkUserId=${maskedId}`);

  let existing: typeof users.$inferSelect[];
  try {
    existing = await db.select().from(users).where(eq(users.clerkUserId, input.clerkUserId)).limit(1);
  } catch (err) {
    console.error(`[users] SELECT by clerkUserId failed:`, (err as Error).message);
    throw err;
  }

  if (existing.length > 0) {
    const user = existing[0];
    const updateData: Record<string, any> = { updatedAt: new Date() };
    let hasUpdates = false;

    if (input.name && input.name !== user.name) {
      updateData.name = input.name;
      hasUpdates = true;
    }
    if (input.avatarUrl && input.avatarUrl !== user.avatarUrl) {
      updateData.avatarUrl = input.avatarUrl;
      hasUpdates = true;
    }

    if (hasUpdates) {
      const updated = await db.update(users).set(updateData).where(eq(users.clerkUserId, input.clerkUserId)).returning();
      return { user: updated[0], action: 'updated' };
    }

    return { user, action: 'updated' };
  }

  try {
    existing = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  } catch (err) {
    console.error(`[users] SELECT by email failed:`, (err as Error).message);
    throw err;
  }

  if (existing.length > 0) {
    const user = existing[0];

    if (user.clerkUserId && user.clerkUserId !== input.clerkUserId) {
      throw new AppError(409, 'Account conflict: this email is already linked to another account', 'ACCOUNT_CONFLICT');
    }

    const updateData: Record<string, any> = {
      clerkUserId: input.clerkUserId,
      updatedAt: new Date(),
    };
    let hasUpdates = false;

    if (input.name && input.name !== user.name) {
      updateData.name = input.name;
      hasUpdates = true;
    }
    if (input.avatarUrl && input.avatarUrl !== user.avatarUrl) {
      updateData.avatarUrl = input.avatarUrl;
      hasUpdates = true;
    }

    if (!hasUpdates) {
      hasUpdates = true;
    }

    const updated = await db.update(users).set(updateData).where(eq(users.id, user.id)).returning();
    return { user: updated[0], action: 'updated' };
  }

  const inserted = await db.insert(users).values({
    clerkUserId: input.clerkUserId,
    email: input.email,
    name: input.name,
    avatarUrl: input.avatarUrl,
    role: 'USER',
    preferences: defaultUserPreferences,
  }).returning();

  return { user: inserted[0], action: 'created' };
}

export async function updateUserProfile(userId: string, input: UpdateUserProfileInput): Promise<typeof users.$inferSelect> {
  const existingRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (existingRows.length === 0) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  const user = existingRows[0];
  const updateData: Record<string, any> = {
    updatedAt: new Date(),
  };

  if (input.name !== undefined) {
    updateData.name = input.name.trim() || null;
  }
  if (input.bio !== undefined) {
    updateData.bio = input.bio ? input.bio.trim() : null;
  }
  if (input.avatarUrl !== undefined) {
    updateData.avatarUrl = input.avatarUrl;
  }
  if (input.preferences !== undefined) {
    if (input.preferences.defaultCollectionId) {
      await assertCollectionAccess(userId, input.preferences.defaultCollectionId);
    }
    const currentPrefs = (user.preferences as UserPreferences) || defaultUserPreferences;
    updateData.preferences = {
      ...currentPrefs,
      ...input.preferences,
    };
  }

  const updated = await db.update(users).set(updateData).where(eq(users.id, userId)).returning();
  return updated[0];
}
