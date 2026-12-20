import { eq } from 'drizzle-orm';
import { memoryPeople, memoryTags, tags } from '@memoryos/database/src/schema';

export interface MemoryPersonInput {
  displayName: string;
  userId?: string | null;
  origin: 'user' | 'ai';
  verified: boolean;
}

export async function replaceMemoryPeople(tx: any, memoryId: string, people: MemoryPersonInput[]) {
  await tx.delete(memoryPeople).where(eq(memoryPeople.memoryId, memoryId));
  const unique = new Map<string, MemoryPersonInput>();
  for (const person of people) {
    const name = person.displayName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!unique.has(key)) unique.set(key, { ...person, displayName: name });
  }
  const rows = Array.from(unique.values());
  if (rows.length === 0) return;
  await tx.insert(memoryPeople).values(rows.map((person) => ({
    memoryId,
    userId: person.userId || null,
    displayName: person.displayName,
    origin: person.origin,
    verified: person.verified,
  })));
}

export async function replaceMemoryTags(tx: any, memoryId: string, names: string[], origin: 'user' | 'ai') {
  await tx.delete(memoryTags).where(eq(memoryTags.memoryId, memoryId));
  const seen = new Set<string>();
  for (const raw of names) {
    const name = raw.trim();
    const normalized = name.toLowerCase();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    const existing = await tx.select().from(tags).where(eq(tags.normalizedName, normalized)).limit(1);
    const tagId = existing[0]?.id || (await tx.insert(tags).values({ name, normalizedName: normalized }).returning())[0].id;
    await tx.insert(memoryTags).values({ memoryId, tagId, origin });
  }
}
