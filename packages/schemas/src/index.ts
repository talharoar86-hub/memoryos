import { z } from 'zod';

export const LocationSchema = z.object({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});

export const QuoteSchema = z.object({
  text: z.string(),
  speaker: z.string(),
  timestamp: z.string(),
});

export const MediaSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  mimeType: z.string(),
  category: z.string().nullable().optional(),
  sizeBytes: z.number().nullable().optional(),
  createdAt: z.coerce.date(),
});

export const MemorySchema = z.object({
  id: z.string().uuid().optional(),
  ownerId: z.string().uuid(),
  relationshipId: z.string().uuid().nullable().optional(),
  source: z.enum(['AI', 'MANUAL']),
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  date: z.coerce.date(),
  location: LocationSchema.nullable().optional(),
  tags: z.array(z.string()).default([]),
  quotes: z.array(QuoteSchema).default([]),
  metadata: z.record(z.any()).default({}),
  visibility: z.enum(['PRIVATE', 'SHARED']).default('PRIVATE'),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const UserPreferencesSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).optional(),
  dateFormat: z.string().max(50).optional(),
  emailWeeklyDigest: z.boolean().optional(),
  emailActivity: z.boolean().optional(),
  inAppNotifications: z.boolean().optional(),
  defaultCollectionId: z.string().uuid().nullable().optional(),
  defaultMemoryVisibility: z.enum(['SHARED', 'PRIVATE']).optional(),
  defaultMemberPermission: z.enum(['CONTRIBUTOR', 'VIEWER', 'ADMIN']).optional(),
  defaultSharing: z.enum(['INVITE_ONLY', 'LINK_SHARING', 'PUBLIC']).optional(),
  aiTone: z.enum(['warm', 'nostalgic', 'concise', 'poetic']).optional(),
  autoSuggestMemories: z.boolean().optional(),
});

export const UpdateUserProfileSchema = z.object({
  name: z.string().trim().min(1).max(255).optional(),
  bio: z.string().trim().max(1000).optional().nullable(),
  avatarUrl: z.string().url().max(512).optional().nullable(),
  preferences: UserPreferencesSchema.optional(),
});

export const CollectionSettingsSchema = z.object({
  defaultVisibility: z.enum(['SHARED', 'PRIVATE']).optional(),
  allowMemberInvites: z.boolean().optional(),
  allowMemberStoryContributions: z.boolean().optional(),
  allowMemberMediaUploads: z.boolean().optional(),
  editorCanInvite: z.boolean().optional(),
  contributorCanRequest: z.boolean().optional(),
  contributorCanCreatePolls: z.boolean().optional(),
  viewerCanComment: z.boolean().optional(),
  viewerCanVote: z.boolean().optional(),
  exportIncludeComments: z.boolean().optional(),
  exportIncludeEvidence: z.boolean().optional(),
  aiDirectives: z.object({
    toneOverride: z.string().max(200).optional(),
    customPromptRules: z.array(z.string().max(300)).max(10).optional(),
  }).optional(),
  category: z.enum(['couple', 'family', 'friends', 'trips', 'personal', 'custom']).optional(),
  categoryLabel: z.string().trim().max(24).optional(),
});

export const UpdateCollectionSettingsSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  anniversaryDate: z.coerce.date().optional().nullable(),
  coverImageUrl: z.string().url().max(512).optional().nullable(),
  settings: CollectionSettingsSchema.optional(),
});

/**
 * Destructive action confirmation.
 *
 * Both account deletion and collection deletion are irreversible server
 * mutations, so the client must echo the literal token `DELETE`. This keeps a
 * stray click from ever reaching the destructive handlers.
 */
export const DeleteConfirmationSchema = z.object({
  confirmation: z
    .string()
    .refine((value) => value === 'DELETE', { message: 'Type DELETE to confirm this action' }),
});

export type DeleteConfirmation = z.infer<typeof DeleteConfirmationSchema>;

export const UserSchema = z.object({
  id: z.string().uuid().optional(),
  clerkUserId: z.string(),
  email: z.string().email(),
  name: z.string().nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  bio: z.string().nullable().optional(),
  role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']).default('USER'),
  preferences: UserPreferencesSchema.optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const RelationshipSchema = z.object({
  id: z.string().uuid().optional(),
  user1Id: z.string().uuid(),
  user2Id: z.string().uuid().nullable().optional(),
  status: z.enum(['PENDING', 'ACTIVE']).default('PENDING'),
  partnerName: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  coverImageUrl: z.string().url().nullable().optional(),
  anniversaryDate: z.coerce.date().nullable().optional(),
  settings: CollectionSettingsSchema.optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const StorySchema = z.object({
  id: z.string().uuid().optional(),
  relationshipId: z.string().uuid(),
  userId: z.string().uuid().optional(),
  title: z.string().min(1).max(255),
  coverImageUrl: z.string().url().nullable().optional(),
  themeId: z.string().nullable().optional(),
  sourceImportId: z.string().uuid().nullable().optional(),
  participantSnapshot: z.record(z.any()).default({}),
  status: z.enum(['GENERATING', 'READY', 'PARTIAL', 'FAILED']).default('READY'),
  version: z.number().int().positive().default(1),
  generationMetadata: z.record(z.any()).default({}),
  createdAt: z.coerce.date().optional(),
});

export const ChapterSchema = z.object({
  id: z.string().uuid().optional(),
  storyId: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  narrative: z.string().nullable().optional(),
  memoryIds: z.array(z.string().uuid()).default([]),
  mediaIds: z.array(z.string().uuid()).default([]),
  perspectiveIds: z.array(z.string().uuid()).default([]),
  orderIndex: z.number().int().nonnegative(),
});

export const ProcessingJobSchema = z.object({
  id: z.string().uuid().optional(),
  relationshipId: z.string().uuid(),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'FAILED_VALIDATION']),
  errorLog: z.string().nullable().optional(),
  createdAt: z.coerce.date().optional(),
});

export const ChatImportSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  relationshipId: z.string().uuid(),
  originalFilename: z.string().max(255),
  fileType: z.enum(['TXT', 'ZIP']),
  fileSize: z.number().int().positive(),
  storageKey: z.string().nullable().optional(),
  status: z.enum(['UPLOADING', 'QUEUED', 'PARSING', 'ANALYZING', 'AWAITING_NAMES', 'COMPLETED', 'FAILED']),
  messageCount: z.number().int().nonnegative().default(0),
  participantCount: z.number().int().nonnegative().default(0),
  startedAt: z.coerce.date().nullable().optional(),
  completedAt: z.coerce.date().nullable().optional(),
  errorCode: z.string().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const MemoryCandidateSchema = z.object({
  id: z.string().uuid().optional(),
  importId: z.string().uuid(),
  relationshipId: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  eventDate: z.coerce.date().nullable().optional(),
  location: z.record(z.any()).nullable().optional(),
  quote: z.string().nullable().optional(),
  type: z.string().nullable().optional(),
  confidence: z.number().int().min(0).max(100).nullable().optional(),
  importance: z.number().int().min(0).max(100).nullable().optional(),
  sourceMessageIds: z.array(z.string()).default([]),
  mediaIds: z.array(z.string()).default([]),
  score: z.number().int().min(0).max(100).default(0),
  aiMetadata: z.record(z.any()).default({}),
  status: z.enum(['PENDING', 'KEPT', 'HIDDEN']),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const WrappedSchema = z.object({
  id: z.string().uuid().optional(),
  relationshipId: z.string().uuid(),
  userId: z.string().uuid(),
  status: z.enum(['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED']),
  analytics: z.record(z.any()).default({}),
  participantSnapshot: z.record(z.any()).default({}),
  completedAt: z.coerce.date().nullable().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const WrappedSlideSchema = z.object({
  id: z.string().uuid().optional(),
  wrappedId: z.string().uuid(),
  orderIndex: z.number().int().nonnegative(),
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  stats: z.record(z.any()).default({}),
  type: z.string(),
});

export * from './studio';
export * from './studio-enums';
