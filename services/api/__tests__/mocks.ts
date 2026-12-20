import { describe, it, expect, vi, beforeEach } from 'vitest';
import { eq, and, desc, sql } from 'drizzle-orm';

vi.mock('../src/lib/db', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@memoryos/database/src/schema', () => ({
  users: { id: 'id', clerkUserId: 'clerk_user_id' },
  relationships: { id: 'id', user1Id: 'user1_id', user2Id: 'user2_id' },
  memories: { id: 'id', relationshipId: 'relationship_id', title: 'title', date: 'date', source: 'source', ownerId: 'owner_id' },
  memoryCandidates: { id: 'id', relationshipId: 'relationship_id', status: 'status', title: 'title', eventDate: 'event_date', importId: 'import_id', aiMetadata: 'ai_metadata', sourceMessageIds: 'source_message_ids', mediaIds: 'media_ids' },
  chatImports: { id: 'id', userId: 'user_id', relationshipId: 'relationship_id', messageCount: 'message_count', participantCount: 'participant_count', completedAt: 'completed_at', status: 'status', updatedAt: 'updated_at' },
  processingJobs: { id: 'id', relationshipId: 'relationship_id', status: 'status', createdAt: 'created_at' },
}));
