import { and, eq, or } from 'drizzle-orm';
import { db } from '../lib/db';
import { collectionMembers, defaultCollectionSettings, relationships, type CollectionSettings } from '@memoryos/database/src/schema';
import { ensureCollectionMembers } from './collaboration';
import { accessibleCollectionIds } from './collaborationRules';

export interface CreateRelationshipInput {
  user1Id: string;
  user2Id?: string | null;
  status?: string;
  partnerName?: string | null;
  anniversaryDate?: Date | null;
  settings?: CollectionSettings;
}

export interface RelationshipResult {
  id: string;
  user1Id: string;
  user2Id: string | null;
  status: string;
  partnerName: string | null;
  anniversaryDate: Date | null;
  createdAt: Date;
}

async function relationshipIdsStillOpenTo(userId: string, relationshipIds: string[]): Promise<Set<string>> {
  if (relationshipIds.length === 0) return new Set();
  const memberships = await db
    .select({ id: collectionMembers.collectionId, status: collectionMembers.status })
    .from(collectionMembers)
    .where(eq(collectionMembers.userId, userId));
  return new Set(accessibleCollectionIds({ memberships, relationshipIds }));
}

export async function getRelationshipsForUser(userId: string): Promise<RelationshipResult[]> {
  const rows = await db
    .select()
    .from(relationships)
    .where(or(eq(relationships.user1Id, userId), eq(relationships.user2Id, userId)))
    .orderBy(relationships.createdAt);
  const allowed = await relationshipIdsStillOpenTo(userId, rows.map((row) => row.id));
  return rows.filter((row) => allowed.has(row.id)) as unknown as RelationshipResult[];
}

export async function getRelationshipById(id: string, userId: string): Promise<RelationshipResult | null> {
  const rows = await db
    .select()
    .from(relationships)
    .where(and(eq(relationships.id, id), or(eq(relationships.user1Id, userId), eq(relationships.user2Id, userId))))
    .limit(1);
  if (rows.length === 0) return null;
  const allowed = await relationshipIdsStillOpenTo(userId, [id]);
  return allowed.has(id) ? (rows[0] as unknown as RelationshipResult) : null;
}

export async function createRelationshipForUser(input: CreateRelationshipInput): Promise<RelationshipResult> {
  const rows = await db
    .insert(relationships)
    .values({
      user1Id: input.user1Id,
      user2Id: input.user2Id || null,
      status: input.status || 'PENDING',
      partnerName: input.partnerName || null,
      anniversaryDate: input.anniversaryDate || null,
      settings: input.settings || defaultCollectionSettings,
    })
    .returning();
  await ensureCollectionMembers(rows[0].id);
  return rows[0] as unknown as RelationshipResult;
}
