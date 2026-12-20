export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';

export interface User {
  id: string;
  clerkUserId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export type RelationshipStatus = 'PENDING' | 'ACTIVE';

export interface Relationship {
  id: string;
  user1Id: string;
  user2Id: string | null;
  status: RelationshipStatus;
  partnerName?: string | null;
  anniversaryDate?: Date | null;
  createdAt: Date;
}

export type MemorySource = 'AI' | 'MANUAL';
export type Visibility = 'PRIVATE' | 'SHARED';

export interface Location {
  name: string;
  latitude: number;
  longitude: number;
}

export interface Quote {
  text: string;
  speaker: string;
  timestamp: string;
}

export interface Media {
  id: string;
  url: string;
  mimeType: string;
  category?: string | null;
  sizeBytes?: number | null;
  createdAt: Date;
}

export interface Memory {
  id: string;
  ownerId: string;
  relationshipId?: string | null;
  source: MemorySource;
  title: string;
  description?: string | null;
  date: Date;
  location?: Location | null;
  tags: string[];
  quotes: Quote[];
  metadata: Record<string, any>;
  visibility: Visibility;
  createdAt: Date;
  updatedAt: Date;
  media?: Media[];
}

export type StoryStatus = 'GENERATING' | 'READY' | 'PARTIAL' | 'FAILED';

export interface Story {
  id: string;
  relationshipId: string;
  title: string;
  coverImageUrl?: string | null;
  themeId?: string | null;
  sourceImportId?: string | null;
  status?: StoryStatus;
  version?: number;
  generationMetadata?: Record<string, unknown>;
  createdAt: Date;
  chapters?: Chapter[];
}

export interface Chapter {
  id: string;
  storyId: string;
  title: string;
  /** Legacy short blurb (kept for back-compat). */
  description?: string | null;
  /** Short chapter intro / setup. */
  summary?: string | null;
  /** Full multi-paragraph, source-grounded prose (paragraphs separated by blank lines). */
  narrative?: string | null;
  memoryIds: string[];
  /** Real media ids belonging to this chapter's source memories. */
  mediaIds?: string[];
  /** Shared perspective ids attached to this chapter's source memories. */
  perspectiveIds?: string[];
  orderIndex: number;
}

export type JobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'FAILED_VALIDATION';

export interface ProcessingJob {
  id: string;
  relationshipId: string;
  status: JobStatus;
  errorLog?: string | null;
  createdAt: Date;
}

export * from './studio';
