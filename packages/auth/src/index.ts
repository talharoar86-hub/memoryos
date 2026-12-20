import { UserRole, User } from '@memoryos/types';

export function hasRole(userRole: UserRole, requiredRole: UserRole): boolean {
  const roles: UserRole[] = ['USER', 'ADMIN', 'SUPER_ADMIN'];
  const userIndex = roles.indexOf(userRole);
  const requiredIndex = roles.indexOf(requiredRole);

  if (userIndex === -1 || requiredIndex === -1) return false;
  return userIndex >= requiredIndex;
}

export interface RelationshipBoundary {
  user1Id: string;
  user2Id: string | null;
}

export function canAccessRelationship(userId: string, relationship: RelationshipBoundary): boolean {
  return relationship.user1Id === userId || relationship.user2Id === userId;
}

export interface MemoryBoundary {
  ownerId: string;
  visibility: 'PRIVATE' | 'SHARED';
}

export function canAccessMemory(
  userId: string,
  memory: MemoryBoundary,
  relationship: RelationshipBoundary | null
): boolean {
  if (memory.ownerId === userId) return true;
  if (memory.visibility === 'SHARED' && relationship) {
    return canAccessRelationship(userId, relationship);
  }
  return false;
}

export interface MemoryOSUserSyncInput {
  clerkUserId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

export function buildMemoryOSUserFromClerk(input: MemoryOSUserSyncInput): Omit<User, 'id'> {
  return {
    clerkUserId: input.clerkUserId,
    email: input.email,
    name: input.name ?? null,
    avatarUrl: input.avatarUrl ?? null,
    role: 'USER',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
