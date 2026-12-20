export interface ApiError {
  status: number;
  code: string;
  message: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

let _tokenProvider: (() => Promise<string | null>) | null = null;

export function setTokenProvider(provider: () => Promise<string | null>) {
  _tokenProvider = provider;
}

let authReadyResolve: (() => void) | null = null;
export const authReady = new Promise<void>((resolve) => {
  authReadyResolve = resolve;
});

export function setAuthReady() {
  if (authReadyResolve) {
    authReadyResolve();
    authReadyResolve = null;
  }
}

async function getToken(): Promise<string | null> {
  if (_tokenProvider) {
    try {
      return await _tokenProvider();
    } catch {
      return null;
    }
  }
  return null;
}

function isTransientNetworkError(err: unknown): boolean {
  return err instanceof TypeError; // fetch throws TypeError on network/DNS failures ("Failed to fetch", ERR_NETWORK_CHANGED, ERR_NAME_NOT_RESOLVED)
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  attempt = 0
): Promise<T> {
  const MAX_RETRIES = 3;
  const BASE_DELAY_MS = 500;

  const token = await getToken();
  const hasBody = options.body !== undefined && options.body !== null;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      cache: 'no-store',
      ...options,
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (err) {
    // Retry transient network failures (unstable connection, DNS hiccups) with exponential backoff
    if (isTransientNetworkError(err) && attempt < MAX_RETRIES) {
      const delayMs = BASE_DELAY_MS * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return request<T>(endpoint, options, attempt + 1);
    }
    throw {
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Check your connection and try again.',
    } as ApiError;
  }

  if (!response.ok) {
    let error: ApiError;
    try {
      const errorData = await response.json();
      error = {
        status: response.status,
        code: errorData.error?.code || 'INTERNAL_ERROR',
        message: errorData.error?.message || 'An unexpected error occurred.',
        requestId: errorData.error?.requestId,
        details: errorData,
      };
    } catch {
      error = {
        status: response.status,
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      };
    }
    throw error;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export async function fetchAuthenticatedBlob(endpoint: string, cache: RequestCache = 'no-store'): Promise<Blob> {
  const token = await getToken();
  const response = await fetch(`${API_URL}${endpoint}`, {
    cache,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw {
      status: response.status,
      code: 'MEDIA_FETCH_FAILED',
      message: 'Could not load media.',
    } as ApiError;
  }
  return response.blob();
}

export interface UserPreferences {
  theme?: 'system' | 'light' | 'dark';
  dateFormat?: string;
  emailWeeklyDigest?: boolean;
  emailActivity?: boolean;
  inAppNotifications?: boolean;
  defaultCollectionId?: string | null;
  defaultMemoryVisibility?: 'SHARED' | 'PRIVATE';
  defaultMemberPermission?: 'CONTRIBUTOR' | 'VIEWER' | 'ADMIN';
  defaultSharing?: 'INVITE_ONLY' | 'LINK_SHARING' | 'PUBLIC';
  aiTone?: 'warm' | 'nostalgic' | 'concise' | 'poetic';
  autoSuggestMemories?: boolean;
  [key: string]: unknown;
}

export interface CurrentUser {
  id: string;
  clerkUserId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  role: string;
  preferences?: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionSettings {
  defaultVisibility?: 'SHARED' | 'PRIVATE';
  allowMemberInvites?: boolean;
  allowMemberStoryContributions?: boolean;
  allowMemberMediaUploads?: boolean;
  editorCanInvite?: boolean;
  contributorCanRequest?: boolean;
  contributorCanCreatePolls?: boolean;
  viewerCanComment?: boolean;
  viewerCanVote?: boolean;
  exportIncludeComments?: boolean;
  exportIncludeEvidence?: boolean;
  aiDirectives?: {
    toneOverride?: string;
    customPromptRules?: string[];
  };
  category?: 'couple' | 'family' | 'friends' | 'trips' | 'personal' | 'custom';
  categoryLabel?: string;
  [key: string]: unknown;
}

export interface CollectionSettingsResponse {
  id: string;
  title: string;
  description?: string | null;
  coverImageUrl?: string | null;
  anniversaryDate?: string | null;
  settings: CollectionSettings;
  role: string;
  isOwner: boolean;
  muteRoutine?: boolean;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

// ── Danger Zone (destructive flows) ────────────────────────────────────────

/** One entity that a destructive action will really remove (count from the DB). */
export interface DeletionImpactItem {
  key: string;
  label: string;
  count: number;
  description: string;
}

export interface StorageCleanupReport {
  attempted: number;
  deleted: number;
  failed: Array<{ key: string; error: string }>;
}

export interface AccountDeletionImpact {
  generatedAt: string;
  account: { id: string; email: string; name: string | null };
  collections: Array<{ id: string; title: string; role: 'OWNER' | 'PARTNER' }>;
  items: DeletionImpactItem[];
  totals: {
    collections: number;
    memories: number;
    stories: number;
    wrapped: number;
    uploads: number;
    mediaFiles: number;
    studioCreations: number;
  };
  storageObjects: number;
}

export interface AccountDeletionResult {
  deleted: true;
  deletedAt: string;
  account: { id: string; clerkUserId: string; email: string };
  deletedCounts: AccountDeletionImpact['totals'] & { membershipsRemoved: number };
  storageCleanup: StorageCleanupReport;
  studioCleanup: StorageCleanupReport;
  identityDeletion: 'deleted' | 'failed';
  warnings: string[];
}

export interface CollectionDeletionImpact {
  generatedAt: string;
  collection: {
    id: string;
    title: string;
    createdAt: string;
    memberCount: number;
    activeMemberCount: number;
    pendingInviteCount: number;
  };
  viewer: { role: string; canDelete: boolean; reason: string | null };
  items: DeletionImpactItem[];
  totals: {
    memories: number;
    stories: number;
    wrapped: number;
    uploads: number;
    mediaFiles: number;
    studioCreations: number;
    membersAffected: number;
  };
  storageObjects: number;
}

export interface CollectionDeletionResult {
  deleted: true;
  deletedAt: string;
  collection: { id: string; title: string };
  deletedCounts: CollectionDeletionImpact['totals'];
  storageCleanup: StorageCleanupReport;
  studioCleanup: StorageCleanupReport;
  warnings: string[];
}

export interface Memory {
  id: string;
  ownerId: string;
  relationshipId?: string | null;
  source: 'AI' | 'MANUAL';
  title: string;
  description?: string | null;
  date: string;
  location?: { name: string; latitude: number; longitude: number } | null;
  tags: string[];
  quotes: { text: string; speaker: string; timestamp: string }[];
  metadata: Record<string, any>;
  visibility: 'PRIVATE' | 'SHARED';
  isFavorite?: boolean;
  isArchived?: boolean;
  status?: 'saved' | 'archived';
  archivedAt?: string | null;
  sourceImportId?: string | null;
  sourceType?: 'manual' | 'imported';
  confidence?: number | null;
  confidenceLabel?: 'High confidence' | 'Medium confidence' | 'Needs review' | null;
  evidenceCount?: number | null;
  datePrecision?: MemoryDatePrecision | string | null;
  emotion?: string | null;
  place?: string | null;
  aiGeneratedFields?: string[];
  userVerifiedFields?: string[];
  reviewState?: string | null;
  participantNames?: string[];
  whyItMatters?: string | null;
  importance?: string | null;
  milestoneType?: string | null;
  aiSummary?: string | null;
  locationDetail?: {
    placeName: string | null;
    city: string | null;
    country: string | null;
    latitude: number | null;
    longitude: number | null;
    source: string | null;
    confidence: 'confirmed' | 'inferred' | null;
  } | null;
  mediaSummary?: { count: number; hasCover: boolean };
  /** Collection this memory belongs to (collectionId === relationshipId). */
  collectionName?: string | null;
  createdAt: string;
  updatedAt: string;
  media?: { id: string; url: string; mimeType: string; category?: string | null; sizeBytes?: number | null; createdAt?: string; source?: string | null; sortOrder?: number | null; isCover?: boolean | null }[];
}

export type MemoryListSort = 'NEWEST' | 'OLDEST' | 'RECENT_ADDED' | 'RECENT_UPDATED' | 'TITLE';
export type MemoryListArchive = 'ACTIVE' | 'ARCHIVED';
export type MemoryDatePrecision = 'day' | 'month' | 'year' | 'unknown';
export type MemoryListType = 'ALL' | 'FAVORITES' | 'AI' | 'MANUAL' | 'MEDIA';
export type MemoryListSource = 'ALL' | 'AI' | 'MANUAL';
export type MemoryListMedia = 'ALL' | 'MEDIA';
export type MemoryListPrivacy = 'ALL' | 'SHARED' | 'PRIVATE';

export interface MemoryListParams {
  relationshipId?: string;
  limit?: number;
  cursor?: string | null;
  q?: string;
  type?: MemoryListType;
  source?: MemoryListSource;
  media?: MemoryListMedia;
  privacy?: MemoryListPrivacy;
  year?: string;
  sort?: MemoryListSort;
  member?: string;
  archive?: MemoryListArchive;
  emotion?: string;
  tag?: string;
}

export interface MemoryWriteInput {
  title?: string;
  description?: string | null;
  date?: string;
  datePrecision?: MemoryDatePrecision;
  people?: string[];
  place?: string | null;
  emotion?: string | null;
  tags?: string[];
  visibility?: 'PRIVATE' | 'SHARED';
  yourSide?: string;
}

export interface MemoryListPage {
  data: Memory[];
  meta: {
    total: number;
    nextCursor: string | null;
    hasMore: boolean;
    years: number[];
  };
}

export interface MemoryCollection {
  id: string;
  type: 'IMPORT' | 'MANUAL';
  sourcePlatform: string | null;
  source: string;
  sourceType: string;
  date: string | null;
  filename: string | null;
  memoryCount: number;
  keptMemoryCount?: number;
}

export interface RelatedMessage {
  id: string;
  senderName: string;
  messageText: string | null;
  sentAt: string;
  messageType: string;
  highlighted?: boolean;
  relevance?: string;
  isYou?: boolean;
  media?: { id: string; type: string; url: string; mimeType?: string | null } | { filename: string } | null;
}

export interface RelatedMessagePage {
  data: RelatedMessage[];
  meta: {
    total: number;
    limit?: number;
    nextCursor?: string | null;
    scope?: 'memory_evidence';
    completeConversation?: false;
  };
}

export interface AiUnderstanding {
  available: boolean;
  status: 'absent' | 'queued' | 'failed' | 'ready';
  summary: string | null;
  whyItMatters: string | null;
  importance: string | null;
  milestoneType: string | null;
  themes: string[];
  context: string | null;
  insights: Array<{ id: string; text: string }>;
  confidence: string | null;
  model: string | null;
  modelVersion: string | null;
  generatedAt: string | null;
  message: string | null;
}

export interface MemoryEvidenceSummary {
  memoryId: string;
  source: string;
  sourceDateRange: { start: string; end: string | null } | null;
  messageCount: number;
  mediaCount: number;
  confidenceLabel: string | null;
  whyItMatters: string | null;
  reasons: string[];
  keyMessages: RelatedMessage[];
  scope: 'memory_evidence';
  completeConversation: false;
}

export interface RelatedMemoryCard {
  id: string;
  title: string;
  date: string | null;
  collection: string | null;
  coverThumbnail: string | null;
  reason: string;
}

export type ExportTier = 'standard' | 'hd' | 'hd_premium';
export type ExportJobStatus = 'queued' | 'processing' | 'ready' | 'failed';

export interface MemoryExportJob {
  jobId: string;
  status: ExportJobStatus;
  progress: number;
  tier: ExportTier;
  previewUrl: string | null;
  downloadUrl: string | null;
  error: string | null;
}

export type ExportEntitlement =
  | { available: true }
  | { available: false; reason: 'premium_export_not_available' };

export interface ExportEntitlements {
  standard: ExportEntitlement;
  hd: ExportEntitlement;
  hd_premium: ExportEntitlement;
}

export const STANDARD_EXPORT_REQUEST = { format: 'image', tier: 'standard' } as const;

export interface ShareDocumentSelection {
  hero: boolean;
  story: boolean;
  people: boolean;
  facts: boolean;
  messages: boolean;
  location: boolean;
  evidence: boolean;
  comments?: boolean;
  privateNotes?: boolean;
}

export interface ShareDocument {
  title: string;
  date: string | null;
  hero: string | null;
  story: string | null;
  selectedFacts: string[];
  selectedPeople: string[];
  location: { placeName: string | null; latitude: number | null; longitude: number | null } | null;
  evidence: { confidenceLabel: string | null; messageCount: number | null; mediaCount: number | null } | null;
  messages: Array<{ senderName: string; text: string }>;
  comments?: Array<{ authorName: string; text: string }>;
  privateNotes?: Array<{ authorName: string; text: string }>;
  branding: { name: 'MemoryOS' };
}

export interface MemoryShareResult {
  shareId: string;
  visibility: 'private' | 'members' | 'link' | 'external';
  shareUrl: string | null;
  expiresAt: string | null;
  preview: ShareDocument;
  imageStatus: 'not_generated';
  jobId: null;
}

export interface PublicShare {
  state: 'available';
  preview: ShareDocument;
  expiresAt: string | null;
}

export type StoryStatus = 'GENERATING' | 'READY' | 'PARTIAL' | 'FAILED';
export type StoryPublication = 'CURRENT' | 'DRAFT' | 'VERSION' | 'ARCHIVED';
export type StoryStyle = 'personal' | 'warm' | 'romantic' | 'funny' | 'minimal';
export type StoryLength = 'short' | 'medium' | 'detailed';
export type StoryVoice = 'neutral' | 'first_person' | 'our_story';

export interface StoryEnding {
  paragraph?: string | null;
  quote?: string | null;
  memoryId?: string | null;
  mediaId?: string | null;
  mediaUrl?: string | null;
}

export interface Story {
  id: string;
  relationshipId: string;
  title: string;
  subtitle?: string | null;
  coverImageUrl?: string | null;
  coverMediaId?: string | null;
  themeId?: string | null;
  sourceImportId?: string | null;
  status?: StoryStatus;
  version?: number;
  publication?: StoryPublication;
  style?: StoryStyle;
  length?: StoryLength;
  narrativePerspective?: StoryVoice;
  ending?: StoryEnding | null;
  chapterCount?: number;
  sourceMemoryCount?: number;
  generationMetadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt?: string;
  archivedAt?: string | null;
  chapters?: Chapter[];
}

export interface Chapter {
  id: string;
  storyId: string;
  title: string;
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
  heroMediaId?: string | null;
  heroKind?: 'photo' | 'video' | 'none';
  orderIndex: number;
}

export interface StorySourceMemory {
  id: string;
  title: string;
  date: string;
  location?: string | null;
  snippet: string;
}

export type StoryContributionType = 'TEXT' | 'NOTE' | 'MEDIA' | 'PERSPECTIVE' | 'MEMORY' | 'PHOTO' | 'VOICE';
export type StoryContributionStatus = 'ACTIVE' | 'HIDDEN' | 'PENDING' | 'DELETED';
export type StoryContributionVisibility = 'SHARED' | 'PRIVATE';

// A Story Contribution: a member's addition to a Story/Chapter. Distinct from a
// Memory Perspective (which is "my side of a specific Memory").
export interface StoryContribution {
  id: string;
  storyId: string;
  chapterId: string | null;
  userId: string;
  type: StoryContributionType;
  content: string | null;
  visibility: StoryContributionVisibility;
  status?: StoryContributionStatus;
  sourceMemoryId: string | null;
  media: {
    url: string;
    mimeType?: string | null;
    category?: string | null;
    source: 'STORY_CONTRIBUTION';
  } | null;
  isYou: boolean;
  displayName: string;
  avatarUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type StoryAssistAction = 'rewrite' | 'warmer' | 'concise' | 'expand' | 'playful' | 'romantic' | 'regenerate' | 'custom';

export interface StoryEditorMedia {
  id: string;
  memoryId: string;
  url: string;
  mimeType?: string | null;
  category?: string | null;
}

export interface StoryVersionSummary {
  id: string;
  version: number;
  publication: StoryPublication;
  title: string;
  status?: StoryStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface StoryEditorDocument {
  story: Story;
  chapters: Chapter[];
  sources: StorySourceMemory[];
  media: StoryEditorMedia[];
  contributions: StoryContribution[];
  versions: StoryVersionSummary[];
  currentId: string | null;
  draftId: string | null;
  mode: 'draft' | 'current';
  permissions: { canEdit: boolean; canModerate: boolean; canDelete: boolean; role: string };
  sharing: { mode: 'private' | 'members' | 'link'; label: string; settingsPath: string; invitePath: string };
  members: Array<{ userId: string; displayName: string; isYou: boolean; role: string }>;
  stats: { chapters: number; memories: number; media: number; createdAt: string; updatedAt: string };
}

export interface StoryDraftPatch {
  title?: string;
  subtitle?: string | null;
  style?: StoryStyle;
  length?: StoryLength;
  narrativePerspective?: StoryVoice;
  ending?: StoryEnding;
  coverMediaId?: string;
  removeCover?: boolean;
}

export interface StoryChapterPatch {
  title?: string;
  summary?: string | null;
  narrative?: string;
  heroKind?: 'photo' | 'video' | 'none';
  heroMediaId?: string | null;
  memoryIds?: string[];
  mediaIds?: string[];
}

export interface StoryMemoryPickerQuery {
  q?: string;
  tag?: string;
  place?: string;
  person?: string;
  year?: string;
}

export interface StoryMemoryPicker {
  data: StorySourceMemory[];
  facets: { tags: string[]; places: string[]; years: number[]; people: string[] };
}

export interface WrappedSlide {
  id: string;
  orderIndex: number;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  stats: Record<string, any>;
  type: string;
}

export interface WrappedData {
  id: string;
  relationshipId: string;
  userId: string;
  messageCount: number;
  activeDays: number;
  longestConversation: number;
  topEmojis: string[];
  monthlyActivity: { month: string; count: number }[];
  relationshipMilestones: { title: string; date: string }[];
  highlights: string[];
  slides: WrappedSlide[];
  createdAt: string;
  updatedAt: string;
}

export interface WrappedStatusResponse {
  data: WrappedData | null;
  status: 'READY' | 'NOT_READY';
}

export type StudioCategory = 'POSTER' | 'WALLPAPER' | 'CARD' | 'SOCIAL' | 'WRAPPED' | 'PRINT';
export type StudioTemplateType =
  | 'MINIMAL'
  | 'CINEMATIC'
  | 'POLAROID'
  | 'SCRAPBOOK'
  | 'ROMANTIC'
  | 'RETRO'
  | 'EDITORIAL'
  | 'TIMELINE'
  | 'ANNIVERSARY'
  | 'BIRTHDAY'
  | 'LOVE_LETTER'
  | 'TRAVEL';
export type StudioSourceType = 'MEMORY' | 'STORY' | 'WRAPPED' | 'MANUAL';
export type StudioCreationStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
export type StudioOutputType = 'IMAGE' | 'VIDEO' | 'PDF';
export type StudioJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface StudioTheme {
  id: string;
  name: string;
  description?: string | null;
  previewUrl?: string | null;
  typography: Record<string, any>;
  colors: Record<string, any>;
  spacing: Record<string, any>;
  effects: Record<string, any>;
  borderRadius: Record<string, any>;
  animation: Record<string, any>;
  config: Record<string, any>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudioTemplate {
  templateId: string;
  name: string;
  slug: string;
  description?: string | null;
  category: StudioCategory;
  type: StudioTemplateType;
  thumbnailUrl?: string | null;
  previewUrl?: string | null;
  themeId?: string | null;
  schemaVersion: number;
  templateDefinition: Record<string, any>;
  requiredFields: string[];
  optionalFields: string[];
  sourceTypes: StudioSourceType[];
  isFree: boolean;
  isPremium: boolean;
  price?: number | null;
  currency: string;
  discountPercent: number;
  finalPrice?: number | null;
  isNew: boolean;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudioCreation {
  id: string;
  userId: string;
  relationshipId?: string | null;
  templateId: string;
  themeId?: string | null;
  sourceType: StudioSourceType;
  sourceId: string;
  inputSnapshot: Record<string, any>;
  outputType: StudioOutputType;
  status: StudioCreationStatus;
  outputUrl?: string | null;
  thumbnailUrl?: string | null;
  metadata: Record<string, any>;
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudioGenerationJob {
  id: string;
  creationId: string;
  status: StudioJobStatus;
  provider?: string | null;
  payload: Record<string, any>;
  result?: Record<string, any> | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudioTemplatesResponse {
  data: StudioTemplate[];
  meta: {
    total: number;
    page?: number;
    limit?: number;
  };
}

export interface StudioCreationsResponse {
  data: StudioCreation[];
  meta: {
    total: number;
  };
}

export interface StudioGenerateResponse {
  creation: StudioCreation;
  job: {
    id: string;
    creationId: string;
    status: StudioJobStatus;
  };
}

export interface Relationship {
  id: string;
  user1Id: string;
  user2Id: string | null;
  status: string;
  partnerName?: string | null;
  anniversaryDate?: string | null;
  createdAt: string;
}

export interface CollectionHeaderMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
}

export interface CollectionHeader {
  id: string;
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  category?: 'couple' | 'family' | 'friends' | 'trips' | 'personal' | 'custom' | null;
  categoryLabel?: string | null;
  members: CollectionHeaderMember[];
  memberCount: number;
  memoryCount: number;
  storyCount: number;
  wrappedCount: number;
}

export interface CollectionSummary {
  id: string;
  title: string;
  partnerName?: string | null;
  anniversaryDate?: string | null;
  /** Uploaded cover banner image; render a default illustration when absent. */
  coverImageUrl?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  memoryCount: number;
  storyCount: number;
  wrappedCount: number;
  category?: 'couple' | 'family' | 'friends' | 'trips' | 'personal' | 'custom' | null;
  categoryLabel?: string | null;
  subtitle?: string;
  members: Array<{
    userId: string;
    displayName: string;
    avatarUrl?: string | null;
    role: string;
    status: string;
  }>;
}

export interface HomeDashboard {
  collectionCount: number;
  collections: CollectionSummary[];
  recentMemories: Array<{
    id: string;
    title: string;
    date: string;
    relationshipId?: string | null;
    collectionId?: string | null;
    collectionTitle: string;
    isFavorite?: boolean;
    source?: string;
  }>;
  recentStories: Array<{
    id: string;
    title: string;
    createdAt: string;
    relationshipId: string;
    collectionId?: string;
    collectionTitle: string;
    coverImageUrl?: string | null;
  }>;
  recentWrappeds: Array<{
    id: string;
    title?: string | null;
    createdAt: string;
    relationshipId: string;
    collectionId?: string;
    collectionTitle: string;
    status?: string;
  }>;
  activity: Array<{
    id: string;
    collectionId: string;
    collectionTitle?: string;
    eventType: string;
    entityType: string;
    entityId?: string | null;
    createdAt: string;
    actor?: { displayName: string; avatarUrl?: string | null; isYou?: boolean };
  }>;
  onThisDay: Array<{
    id: string;
    title: string;
    description?: string | null;
    date: string;
    collectionId: string;
    collectionTitle: string;
    href: string;
    yearsAgo: number;
  }>;
  continueWhereLeftOff: {
    collectionId: string;
    collectionTitle: string;
    updatedAt: string;
  } | null;
  attention?: Array<{
    id: string;
    kind: 'request' | 'poll' | 'suggestion';
    title: string;
    subtitle: string;
    href: string;
    createdAt: string;
  }>;
}

export interface ProcessingJob {
  id: string;
  relationshipId: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'FAILED_VALIDATION';
  errorLog?: string | null;
  createdAt: string;
}

export interface MemoryCandidate {
  id: string;
  importId: string;
  relationshipId: string;
  title: string;
  description?: string | null;
  eventDate?: string | null;
  location?: { name: string; latitude: number; longitude: number } | null;
  quote?: string | null;
  type?: string | null;
  confidence?: number | null;
  importance?: number | null;
  sourceMessageIds: string[];
  mediaIds: string[];
  score: number;
  aiMetadata?: Record<string, any>;
  status: 'PENDING' | 'KEPT' | 'HIDDEN';
  createdAt: string;
  updatedAt: string;
}

export interface ImportJob {
  id: string;
  relationshipId: string;
  status: 'QUEUED' | 'PARSING' | 'CHUNKING' | 'ANALYZING' | 'MERGING' | 'SCORING' | 'CANDIDATES_READY' | 'AWAITING_NAMES' | 'COMPLETED' | 'FAILED';
  messageCount?: number | null;
  participantCount?: number | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatParticipant {
  id: string;
  importId: string;
  originalName: string;
  displayName: string;
  senderKey: string;
  normalizedName: string;
  messageCount: number;
  firstMessageAt?: string | null;
  lastMessageAt?: string | null;
  isCurrentUser: boolean;
  isSelected: boolean;
  createdAt: string;
}

export interface ParticipantPatch {
  displayName?: string;
  isCurrentUser?: boolean;
  isSelected?: boolean;
}

export interface ImportParticipantsResponse {
  data: ChatParticipant[];
  meta: { total: number };
}


export interface ImportStatusResponse {
  importId: string;
  status: string;
  messageCount: number | null;
  participantCount: number | null;
  startedAt?: string | null;
  completedAt?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  analysisMetadata?: {
    chunksTotal?: number;
    chunksSucceeded?: number;
    chunksFailed?: number;
    candidatesCreated?: number;
  } | Record<string, unknown> | null;
  jobs: ProcessingJob[];
}

export interface StoryMediaItem {
  id: string;
  url: string;
  mimeType?: string | null;
  category?: string | null;
  source?: string | null;
}

export interface StoryMediaGroup {
  memoryId: string;
  media: StoryMediaItem[];
}

export interface StoryGenerateResponse {
  id: string;
  title: string;
  relationshipId: string;
  sourceImportId: string | null;
  status?: StoryStatus;
  version?: number;
  chapters: number;
  aiMetadata?: Record<string, any>;
}

export interface WrappedGenerateResponse {
  wrappedId: string;
  jobId?: string | null;
  status: string;
  aiMetadata?: Record<string, any>;
}

// A real import collection available for Wrapped creation (from /api/wrapped/collections).
export interface WrappedCollectionOption {
  id: string;
  sourceImportId: string;
  status: string;
  filename: string;
  fileType: string;
  importDate: string | null;
  messageCount: number;
  keptMemoryCount: number;
  participants: string[];
  errorCode: string | null;
}

// One entry of the Wrapped library (from GET /api/wrapped).
export type WrappedCardKind = 'conversation' | 'collection' | 'yearly' | 'media';

export interface WrappedLibraryItem {
  id: string;
  relationshipId: string;
  sourceImportId: string | null;
  title: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
  updatedAt: string;
  messageCount: number;
  memoryCount: number;
  activeDays: number;
  mediaCount?: number;
  participants: string[];
  participantCount?: number;
  kind?: WrappedCardKind;
  subtitle?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  coverImageUrl?: string | null;
  collectionName?: string | null;
  stepLabel?: string | null;
  failureReason?: string | null;
  importFilename: string | null;
  importStatus: string | null;
  importDate: string | null;
}

export const apiClient = {
  healthCheck: async (): Promise<{ status: string; timestamp: string }> => {
    return request<{ status: string; timestamp: string }>('/api/health');
  },

  getCurrentUser: async (): Promise<CurrentUser> => {
    return request<CurrentUser>('/api/me');
  },

  syncUser: async (): Promise<CurrentUser & { action: string }> => {
    return request<CurrentUser & { action: string }>('/api/auth/sync', {
      method: 'POST',
    });
  },

  getRelationship: async (id: string): Promise<Relationship> => {
    return request<Relationship>(`/api/relationships/${id}`);
  },

  getRelationships: async (): Promise<Relationship[]> => {
    const result = await request<{ data: Relationship[]; meta: { total: number } }>('/api/relationships');
    return result.data;
  },

  createRelationship: async (data: {
    partnerName?: string;
    name?: string;
    anniversaryDate?: string;
    category?: string;
    categoryLabel?: string;
  }): Promise<Relationship> => {
    return request<Relationship>('/api/relationships', {
      method: 'POST',
      body: JSON.stringify({
        partnerName: data.partnerName || data.name,
        anniversaryDate: data.anniversaryDate,
        category: data.category,
        categoryLabel: data.categoryLabel,
      }),
    });
  },

  getMemories: async (params?: { relationshipId?: string }): Promise<Memory[]> => {
    const query = params?.relationshipId ? `?relationshipId=${encodeURIComponent(params.relationshipId)}` : '';
    const result = await request<{ data: Memory[]; meta: { total: number } }>(`/api/memories${query}`);
    return result.data;
  },

  getMemoryPage: async (params: MemoryListParams = {}): Promise<MemoryListPage> => {
    const query = new URLSearchParams();
    query.set('limit', String(params.limit ?? 24));
    const entries: Array<[string, string | number | null | undefined]> = [
      ['relationshipId', params.relationshipId],
      ['cursor', params.cursor],
      ['q', params.q],
      ['type', params.type],
      ['source', params.source],
      ['media', params.media],
      ['privacy', params.privacy],
      ['year', params.year],
      ['sort', params.sort],
      ['memberId', params.member],
      ['archive', params.archive],
      ['emotion', params.emotion],
      ['tag', params.tag],
    ];
    for (const [key, value] of entries) {
      if (value === undefined || value === null || value === '' || value === 'ALL') continue;
      query.set(key, String(value));
    }
    const qs = query.toString();
    return request<MemoryListPage>(`/api/memories${qs ? `?${qs}` : ''}`);
  },

  getMemory: async (id: string): Promise<Memory> => {
    return request<Memory>(`/api/memories/${id}`);
  },

  createMemory: async (relationshipId: string, data: Partial<Memory>): Promise<Memory> => {
    return request<Memory>(`/api/relationships/${relationshipId}/memories`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateMemory: async (id: string, data: MemoryWriteInput): Promise<Memory> => {
    return request<Memory>(`/api/memories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteMemory: async (id: string): Promise<void> => {
    return request<void>(`/api/memories/${id}`, {
      method: 'DELETE',
    });
  },

  getMemoryCollections: async (): Promise<{ data: MemoryCollection[]; meta: { total: number } }> => {
    return request<{ data: MemoryCollection[]; meta: { total: number } }>('/api/memories/collections');
  },

  getMemoryCollection: async (id: string): Promise<{ data: Memory[]; meta: { total: number } }> => {
    return request<{ data: Memory[]; meta: { total: number } }>(`/api/memories/collections/${id}`);
  },

  updateMemoryFavorite: async (id: string, isFavorite: boolean): Promise<Memory> => {
    return request<Memory>(`/api/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isFavorite }),
    });
  },

  updateMemoryArchived: async (id: string, isArchived: boolean): Promise<Memory> => {
    return request<Memory>(`/api/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isArchived }),
    });
  },

  detachMemoryMedia: async (id: string, mediaId: string, source: 'user' | 'memory'): Promise<void> => {
    return request<void>(`/api/memories/${id}/media/${mediaId}?source=${source}`, {
      method: 'DELETE',
    });
  },

  /** Marks an existing memory media row as the cover. Does not upload or delete files. */
  setMemoryCover: async (id: string, mediaId: string): Promise<{ ok: true }> => {
    return request<{ ok: true }>(`/api/memories/${id}/media/${mediaId}/cover`, {
      method: 'PATCH',
    });
  },

  getMemoryUnderstanding: async (id: string): Promise<AiUnderstanding> => {
    return request<AiUnderstanding>(`/api/memories/${id}/ai-understanding`);
  },

  prepareMemoryUnderstanding: async (id: string): Promise<AiUnderstanding> => {
    return request<AiUnderstanding>(`/api/memories/${id}/ai-analysis`, { method: 'POST' });
  },

  getMemoryEvidence: async (id: string): Promise<MemoryEvidenceSummary> => {
    return request<MemoryEvidenceSummary>(`/api/memories/${id}/evidence`);
  },

  getMemoryRelatedMessages: async (id: string, query?: { limit?: number; cursor?: string | null }): Promise<RelatedMessagePage> => {
    const params = new URLSearchParams();
    if (query?.limit) params.set('limit', String(query.limit));
    if (query?.cursor) params.set('cursor', query.cursor);
    const suffix = params.toString() ? `?${params.toString()}` : '';
    return request<RelatedMessagePage>(`/api/memories/${id}/related-messages${suffix}`);
  },

  getRelatedMemories: async (id: string): Promise<{ data: RelatedMemoryCard[]; meta: { total: number; limit: number } }> => {
    return request<{ data: RelatedMemoryCard[]; meta: { total: number; limit: number } }>(`/api/memories/${id}/related`);
  },

  getExportEntitlements: async (): Promise<ExportEntitlements> => {
    return request<ExportEntitlements>('/api/exports/entitlements');
  },

  createMemoryExport: async (id: string, body: { format: 'image'; tier: ExportTier }): Promise<MemoryExportJob> => {
    return request<MemoryExportJob>(`/api/memories/${id}/exports`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getMemoryExport: async (jobId: string): Promise<MemoryExportJob> => {
    return request<MemoryExportJob>(`/api/exports/${jobId}`);
  },

  previewMemoryShare: async (id: string, body: { selection: ShareDocumentSelection }): Promise<ShareDocument> => {
    return request<ShareDocument>(`/api/memories/${id}/share-preview`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getMemoryShare: async (id: string, shareId: string): Promise<MemoryShareResult> => {
    return request<MemoryShareResult>(`/api/memories/${id}/shares/${shareId}`);
  },

  createMemoryShare: async (id: string, body: {
    visibility: 'private' | 'members' | 'link' | 'external';
    selection: ShareDocumentSelection;
  }): Promise<MemoryShareResult> => {
    return request<MemoryShareResult>(`/api/memories/${id}/share`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  revokeMemoryShare: async (id: string, shareId: string): Promise<{ shareId: string; revoked: true }> => {
    return request(`/api/memories/${id}/shares/${shareId}/revoke`, { method: 'POST' });
  },

  getPublicShare: async (token: string): Promise<PublicShare> => {
    return request<PublicShare>(`/api/shares/${encodeURIComponent(token)}`);
  },

  getStories: async (params?: { relationshipId?: string; publication?: 'archived' }): Promise<Story[]> => {
    const query = new URLSearchParams();
    if (params?.relationshipId) query.set('relationshipId', params.relationshipId);
    if (params?.publication) query.set('publication', params.publication);
    const qs = query.toString();
    const result = await request<{ data: Story[]; meta: { total: number } }>(`/api/stories${qs ? `?${qs}` : ''}`);
    return result.data;
  },

  getStory: async (id: string): Promise<Story> => {
    return request<Story>(`/api/stories/${id}`);
  },

  getStoryChapters: async (id: string): Promise<{ data: Chapter[]; meta: { total: number } }> => {
    return request<{ data: Chapter[]; meta: { total: number } }>(`/api/stories/${id}/chapters`);
  },

  // Source memory cards (name-corrected previews) for a story's chapters. Strictly
  // collection-scoped by the server. Used by the reader for source highlights.
  getStorySourceMemories: async (id: string): Promise<{ data: StorySourceMemory[]; meta: { total: number } }> => {
    return request<{ data: StorySourceMemory[]; meta: { total: number } }>(`/api/stories/${id}/memories`);
  },

  // --- Story Collaboration (Story Contributions) ---------------------------
  getStoryContributions: async (storyId: string, includeHidden = false): Promise<{ data: StoryContribution[]; meta: { total: number } }> => {
    const query = includeHidden ? '?includeHidden=1' : '';
    return request<{ data: StoryContribution[]; meta: { total: number } }>(`/api/stories/${storyId}/contributions${query}`);
  },

  createStoryContribution: async (
    storyId: string,
    chapterId: string,
    input: { type: StoryContributionType; content: string; visibility: StoryContributionVisibility; sourceMemoryId?: string | null },
  ): Promise<StoryContribution> => {
    return request<StoryContribution>(`/api/stories/${storyId}/chapters/${chapterId}/contributions`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  uploadStoryContributionMedia: async (
    storyId: string,
    chapterId: string,
    file: File,
    options?: { visibility?: StoryContributionVisibility; sourceMemoryId?: string | null; content?: string },
  ): Promise<StoryContribution> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', file);
    const query = new URLSearchParams();
    if (options?.visibility) query.set('visibility', options.visibility);
    if (options?.sourceMemoryId) query.set('sourceMemoryId', options.sourceMemoryId);
    if (options?.content) query.set('content', options.content);
    const qs = query.toString();
    const res = await fetch(`${API_URL}/api/stories/${storyId}/chapters/${chapterId}/contributions/media${qs ? `?${qs}` : ''}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    if (!res.ok) {
      const message = await res.text().catch(() => '');
      throw { status: res.status, code: 'UPLOAD_FAILED', message: message || 'Could not upload media' } as ApiError;
    }
    return res.json();
  },

  updateStoryContribution: async (
    id: string,
    input: { content?: string; visibility?: StoryContributionVisibility },
  ): Promise<StoryContribution> => {
    return request<StoryContribution>(`/api/story-contributions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  deleteStoryContribution: async (id: string): Promise<void> => {
    await request<void>(`/api/story-contributions/${id}`, { method: 'DELETE' });
  },

  moderateStoryContribution: async (id: string, action: 'approve' | 'hide' | 'remove'): Promise<StoryContribution | { id: string; deleted: true }> => {
    return request(`/api/story-contributions/${id}/moderate`, { method: 'POST', body: JSON.stringify({ action }) });
  },

  createStory: async (relationshipId: string, title?: string): Promise<Story> => {
    return request<Story>('/api/stories', {
      method: 'POST',
      body: JSON.stringify({ relationshipId, title }),
    });
  },

  // sourceImportId is OPTIONAL. When omitted/null the server generates a
  // COLLECTION-LEVEL story from all eligible memories in the relationship
  // (imported + manual + member). When provided, it stays import-scoped.
  // Real media attached to a story's chapters' memories, grouped by memory.
  getStoryMedia: async (id: string): Promise<{ data: StoryMediaGroup[]; meta: { total: number } }> => {
    return request<{ data: StoryMediaGroup[]; meta: { total: number } }>(`/api/stories/${id}/media`);
  },

  generateStory: async (relationshipId: string, sourceImportId?: string | null, title?: string): Promise<StoryGenerateResponse> => {
    return request<StoryGenerateResponse>('/api/stories/generate', {
      method: 'POST',
      body: JSON.stringify({ relationshipId, sourceImportId: sourceImportId ?? null, title }),
    });
  },

  getStoryEditor: async (id: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/editor`);
  },

  ensureStoryDraft: async (id: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/draft`, { method: 'POST', body: '{}' });
  },

  updateStoryDraft: async (id: string, patch: StoryDraftPatch): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  },

  addStoryChapter: async (id: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/chapters`, { method: 'POST', body: '{}' });
  },

  updateStoryChapter: async (id: string, chapterId: string, patch: StoryChapterPatch): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/chapters/${chapterId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteStoryChapter: async (id: string, chapterId: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/chapters/${chapterId}`, { method: 'DELETE' });
  },

  duplicateStoryChapter: async (id: string, chapterId: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/chapters/${chapterId}/duplicate`, { method: 'POST', body: '{}' });
  },

  reorderStoryChapters: async (id: string, ids: string[]): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/chapters/reorder`, {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
  },

  assistStoryChapter: async (
    id: string,
    chapterId: string,
    body: { action: StoryAssistAction; instruction?: string },
  ): Promise<{ proposal: { summary: string | null; narrative: string } }> => {
    return request(`/api/stories/${id}/chapters/${chapterId}/assist`, { method: 'POST', body: JSON.stringify(body) });
  },

  regenerateStoryDraft: async (id: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/regenerate`, { method: 'POST', body: '{}' });
  },

  publishStoryDraft: async (id: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/publish`, { method: 'POST', body: '{}' });
  },

  discardStoryDraft: async (id: string): Promise<{ discarded: boolean; currentId: string }> => {
    return request(`/api/stories/${id}/discard`, { method: 'POST', body: '{}' });
  },

  restoreStoryVersion: async (id: string, sourceId: string): Promise<StoryEditorDocument> => {
    return request<StoryEditorDocument>(`/api/stories/${id}/restore`, {
      method: 'POST',
      body: JSON.stringify({ sourceId }),
    });
  },

  archiveStory: async (id: string): Promise<{ archived: true }> => {
    return request(`/api/stories/${id}/archive`, { method: 'POST', body: '{}' });
  },

  unarchiveStory: async (id: string): Promise<{ restored: true; id: string }> => {
    return request(`/api/stories/${id}/unarchive`, { method: 'POST', body: '{}' });
  },

  deleteStory: async (id: string): Promise<{ deleted: true; memoriesKept: true }> => {
    return request(`/api/stories/${id}`, { method: 'DELETE' });
  },

  searchStoryMemories: async (id: string, params: StoryMemoryPickerQuery): Promise<StoryMemoryPicker> => {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.tag) query.set('tag', params.tag);
    if (params.place) query.set('place', params.place);
    if (params.person) query.set('person', params.person);
    if (params.year) query.set('year', params.year);
    const qs = query.toString();
    return request<StoryMemoryPicker>(`/api/stories/${id}/memory-picker${qs ? `?${qs}` : ''}`);
  },

  uploadStoryCover: async (id: string, file: File): Promise<StoryEditorDocument> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_URL}/api/stories/${id}/cover`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    if (!res.ok) {
      const message = await res.text().catch(() => '');
      throw { status: res.status, code: 'UPLOAD_FAILED', message: message || 'Could not update the cover' } as ApiError;
    }
    return res.json();
  },

  getWrapped: async (): Promise<WrappedStatusResponse> => {
    return request<WrappedStatusResponse>('/api/wrapped/latest');
  },

  // Full collection-aware Wrapped library.
  getWrappedLibrary: async (params?: { relationshipId?: string }): Promise<{ data: WrappedLibraryItem[]; meta: { total: number } }> => {
    const query = params?.relationshipId ? `?relationshipId=${encodeURIComponent(params.relationshipId)}` : '';
    return request<{ data: WrappedLibraryItem[]; meta: { total: number } }>(`/api/wrapped${query}`);
  },

  // Real import collections available for Wrapped creation.
  getWrappedCollections: async (relationshipId: string): Promise<{ data: WrappedCollectionOption[]; meta: { total: number } }> => {
    return request<{ data: WrappedCollectionOption[]; meta: { total: number } }>(`/api/wrapped/collections?relationshipId=${encodeURIComponent(relationshipId)}`);
  },

  getWrappedById: async (id: string): Promise<any> => {
    return request<any>(`/api/wrapped/${id}`);
  },

  getWrappedSlides: async (id: string): Promise<{ data: any[]; meta: { total: number } }> => {
    return request<{ data: any[]; meta: { total: number } }>(`/api/wrapped/${id}/slides`);
  },

  generateWrapped: async (relationshipId: string, sourceImportId: string): Promise<WrappedGenerateResponse> => {
    return request<WrappedGenerateResponse>('/api/wrapped/generate', {
      method: 'POST',
      body: JSON.stringify({ relationshipId, sourceImportId }),
    });
  },

  deleteWrapped: async (id: string): Promise<void> => {
    return request<void>(`/api/wrapped/${id}`, {
      method: 'DELETE',
    });
  },

  renameWrapped: async (id: string, title: string): Promise<{ id: string; title: string }> => {
    return request<{ id: string; title: string }>(`/api/wrapped/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  },

  // Download the Wrapped poster PNG (auth via token provider, triggers browser save).
  downloadWrapped: async (id: string): Promise<void> => {
    const token = await getToken();
    const response = await fetch(`${API_URL}/api/wrapped/${id}/download`, {
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      let message = 'Download failed.';
      try {
        const errData = await response.json();
        message = errData?.error?.message || message;
      } catch {
        // ignore parse errors
      }
      throw { status: response.status, code: 'DOWNLOAD_FAILED', message } as ApiError;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `memoryos-wrapped-${id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  createImport: async (relationshipId: string, file: File): Promise<{ importId: string; jobId: string; status: string }> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('relationshipId', relationshipId);
    formData.append('file', file);

    const response = await fetch(`${API_URL}/api/imports`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    if (!response.ok) {
      let error: ApiError;
      try {
        const errorData = await response.json();
        error = {
          status: response.status,
          code: errorData.error?.code || 'INTERNAL_ERROR',
          message: errorData.error?.message || 'An unexpected error occurred.',
          requestId: errorData.error?.requestId,
        };
      } catch {
        error = {
          status: response.status,
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred.',
        };
      }
      throw error;
    }

    return response.json();
  },

  getImport: async (id: string): Promise<any> => {
    return request<any>(`/api/imports/${id}`);
  },

  getImportStatus: async (id: string): Promise<ImportStatusResponse> => {
    return request<ImportStatusResponse>(`/api/imports/${id}/status`);
  },

  retryImportAnalysis: async (id: string): Promise<{ importId: string; jobId: string; status: string }> => {
    return request(`/api/imports/${id}/retry-analysis`, { method: 'POST' });
  },

  getImportParticipants: async (id: string): Promise<ImportParticipantsResponse> => {
    return request<ImportParticipantsResponse>(`/api/imports/${id}/participants`);
  },

  updateParticipant: async (importId: string, participantId: string, data: ParticipantPatch): Promise<ChatParticipant> => {
    return request<ChatParticipant>(`/api/imports/${importId}/participants/${participantId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  refreshImportNames: async (id: string): Promise<{ refreshed: number }> => {
    return request<{ refreshed: number }>(`/api/imports/${id}/refresh-names`, {
      method: 'POST',
    });
  },


  getMemoryCandidates: async (params?: { relationshipId?: string; importId?: string; status?: string }): Promise<{ data: MemoryCandidate[]; meta: { total: number } }> => {
    const query = new URLSearchParams();
    if (params?.relationshipId) query.set('relationshipId', params.relationshipId);
    if (params?.importId) query.set('importId', params.importId);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return request<{ data: MemoryCandidate[]; meta: { total: number } }>(`/api/memory-candidates${qs ? `?${qs}` : ''}`);
  },

  getMemoryCandidate: async (id: string): Promise<MemoryCandidate> => {
    return request<MemoryCandidate>(`/api/memory-candidates/${id}`);
  },

  keepMemoryCandidate: async (id: string): Promise<MemoryCandidate> => {
    return request<MemoryCandidate>(`/api/memory-candidates/${id}/keep`, {
      method: 'POST',
    });
  },

  hideMemoryCandidate: async (id: string): Promise<MemoryCandidate> => {
    return request<MemoryCandidate>(`/api/memory-candidates/${id}/hide`, {
      method: 'POST',
    });
  },

  keepAllMemoryCandidates: async (params: { importId: string; relationshipId?: string }): Promise<{ kept: number; total: number; errors?: string[] }> => {
    return request<{ kept: number; total: number; errors?: string[] }>(`/api/memory-candidates/keep-all`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  deleteMemoryCandidate: async (id: string): Promise<void> => {
    return request<void>(`/api/memory-candidates/${id}`, {
      method: 'DELETE',
    });
  },

  getStudioTemplates: async (params?: {
    category?: string;
    type?: string;
    premium?: boolean;
    free?: boolean;
    theme?: string;
    search?: string;
    sort?: string;
    sortDir?: string;
    page?: number;
    limit?: number;
  }): Promise<StudioTemplatesResponse> => {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.type) query.set('type', params.type);
    if (params?.premium !== undefined) query.set('premium', String(params.premium));
    if (params?.free !== undefined) query.set('free', String(params.free));
    if (params?.theme) query.set('theme', params.theme);
    if (params?.search) query.set('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.sortDir) query.set('sortDir', params.sortDir);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    return request<StudioTemplatesResponse>(`/api/studio/templates${qs ? `?${qs}` : ''}`);
  },

  getStudioTemplate: async (id: string): Promise<StudioTemplate> => {
    return request<StudioTemplate>(`/api/studio/templates/${id}`);
  },

  getStudioThemes: async (): Promise<{ data: StudioTheme[]; meta: { total: number } }> => {
    return request<{ data: StudioTheme[]; meta: { total: number } }>('/api/studio/themes');
  },

  getStudioTheme: async (id: string): Promise<StudioTheme> => {
    return request<StudioTheme>(`/api/studio/themes/${id}`);
  },

  getStudioCreations: async (params?: {
    status?: string;
    relationshipId?: string;
  }): Promise<StudioCreationsResponse> => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.relationshipId) query.set('relationshipId', params.relationshipId);

    const qs = query.toString();
    return request<StudioCreationsResponse>(`/api/studio/creations${qs ? `?${qs}` : ''}`);
  },

  getStudioCreation: async (id: string): Promise<StudioCreation> => {
    return request<StudioCreation>(`/api/studio/creations/${id}`);
  },

  deleteStudioCreation: async (id: string): Promise<void> => {
    return request<void>(`/api/studio/creations/${id}`, {
      method: 'DELETE',
    });
  },

  generateStudioCreation: async (data: {
    templateId: string;
    themeId?: string | null;
    sourceType: StudioSourceType;
    sourceId: string;
  }): Promise<StudioGenerateResponse> => {
    return request<StudioGenerateResponse>('/api/studio/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getStudioJob: async (id: string): Promise<StudioGenerationJob> => {
    return request<StudioGenerationJob>(`/api/studio/jobs/${id}`);
  },

  getCollection: async (id: string): Promise<any> => {
    return request<any>(`/api/collections/${id}`);
  },

  getCollectionHeader: async (id: string): Promise<CollectionHeader> => {
    return request<CollectionHeader>(`/api/collections/${id}/header`);
  },

  getCollections: async (): Promise<{ data: CollectionSummary[]; meta: { total: number } }> => {
    return request(`/api/collections`);
  },

  getHomeDashboard: async (): Promise<HomeDashboard> => {
    return request('/api/home');
  },

  getCollectionMembers: async (id: string): Promise<{ data: CollectionMember[]; meta: { total: number }; currentRole: string }> => {
    return request(`/api/collections/${id}/members`);
  },

  createCollectionInvite: async (id: string, body?: { role?: string; note?: string }): Promise<{ id: string; status: string; role?: string; expiresAt: string; inviteUrl: string; token?: string; permissions?: string[] }> => {
    return request(`/api/collections/${id}/invites`, { method: 'POST', body: JSON.stringify(body || {}) });
  },

  getCollectionInvite: async (id: string): Promise<any> => {
    return request(`/api/collections/${id}/invites`);
  },

  getCollectionInvites: async (id: string): Promise<any> => {
    return request(`/api/collections/${id}/invites`);
  },

  revokeCollectionInvite: async (id: string, inviteId: string): Promise<any> => {
    return request(`/api/collections/${id}/invites/${inviteId}/revoke`, { method: 'POST' });
  },

  changeMemberRole: async (id: string, memberUserId: string, role: string): Promise<{ ok: boolean; role: string }> => {
    return request(`/api/collections/${id}/members/${memberUserId}`, { method: 'PATCH', body: JSON.stringify({ role }) });
  },

  transferOwnership: async (id: string, targetUserId: string): Promise<{ ok: boolean }> => {
    return request(`/api/collections/${id}/transfer`, { method: 'POST', body: JSON.stringify({ targetUserId }) });
  },

  acceptOwnershipTransfer: async (id: string): Promise<{ ok: boolean }> => {
    return request(`/api/collections/${id}/transfer/accept`, { method: 'POST' });
  },

  setCollectionMute: async (id: string, muteRoutine: boolean): Promise<{ muteRoutine: boolean }> => {
    return request(`/api/collections/${id}/notifications`, { method: 'PATCH', body: JSON.stringify({ muteRoutine }) });
  },

  listComments: async (parentType: string, parentId: string, cursor?: string | null): Promise<{ data: Array<{ id: string; body: string; state: string; parentCommentId: string | null; mentionIds: string[]; createdAt: string; isYou: boolean; author: { userId: string; displayName: string } }>; nextCursor: string | null }> => {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    return request(`/api/discussions/${parentType}/${parentId}/comments${query}`);
  },

  createComment: async (parentType: string, parentId: string, body: { body: string; parentCommentId?: string | null; clientKey?: string; mentionIds?: string[] }) => {
    return request(`/api/discussions/${parentType}/${parentId}/comments`, { method: 'POST', body: JSON.stringify(body) });
  },

  deleteComment: async (id: string): Promise<void> => {
    return request(`/api/comments/${id}`, { method: 'DELETE' });
  },

  getReactions: async (targetType: string, targetId: string): Promise<{ count: number; mine: string | null }> => {
    return request(`/api/reactions?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`);
  },

  setReaction: async (targetType: string, targetId: string, reaction: string | null) => {
    return request('/api/reactions', { method: 'POST', body: JSON.stringify({ targetType, targetId, reaction }) });
  },

  createContributionRequest: async (collectionId: string, body: { recipientId: string; memoryId?: string | null; prompt: string; message?: string | null; dueAt?: string | null }) => {
    return request(`/api/collections/${collectionId}/requests`, { method: 'POST', body: JSON.stringify(body) });
  },

  getContributionRequest: async (id: string) => {
    return request<any>(`/api/requests/${id}`);
  },

  declineContributionRequest: async (id: string) => {
    return request(`/api/requests/${id}/decline`, { method: 'POST' });
  },

  cancelContributionRequest: async (id: string) => {
    return request(`/api/requests/${id}/cancel`, { method: 'POST' });
  },

  completeContributionRequest: async (id: string, contributionId: string) => {
    return request(`/api/requests/${id}/complete`, { method: 'POST', body: JSON.stringify({ contributionId }) });
  },

  createStorySuggestion: async (storyId: string, body: { chapterId?: string | null; suggestionType: string; payload: Record<string, unknown> }) => {
    return request(`/api/stories/${storyId}/suggestions`, { method: 'POST', body: JSON.stringify(body) });
  },

  listStorySuggestions: async (storyId: string) => {
    return request<{ data: Array<{ id: string; suggestionType: string; status: string; payload: Record<string, unknown> }> }>(`/api/stories/${storyId}/suggestions`);
  },

  getStorySuggestion: async (id: string) => {
    return request<any>(`/api/suggestions/${id}`);
  },

  decideStorySuggestion: async (id: string, decision: 'accept' | 'reject', reason?: string) => {
    return request(`/api/suggestions/${id}/decision`, { method: 'POST', body: JSON.stringify({ decision, reason }) });
  },

  createPoll: async (collectionId: string, body: { question: string; options: string[]; targetType?: string; targetId?: string | null; closesAt?: string | null }) => {
    return request<any>(`/api/collections/${collectionId}/polls`, { method: 'POST', body: JSON.stringify(body) });
  },

  getPoll: async (id: string) => {
    return request<any>(`/api/polls/${id}`);
  },

  voteOnPoll: async (id: string, optionId: string) => {
    return request<any>(`/api/polls/${id}/votes`, { method: 'POST', body: JSON.stringify({ optionId }) });
  },

  closePoll: async (id: string) => {
    return request<any>(`/api/polls/${id}/close`, { method: 'POST' });
  },

  deletePoll: async (id: string): Promise<{ ok: boolean }> => {
    return request(`/api/polls/${id}/delete`, { method: 'POST' });
  },

  declineInvite: async (token: string): Promise<{ ok: boolean }> => {
    return request(`/api/invites/${token}/decline`, { method: 'POST' });
  },

  removeCollectionMember: async (id: string, memberUserId: string): Promise<void> => {
    return request(`/api/collections/${id}/members/${memberUserId}`, { method: 'DELETE' });
  },

  leaveCollection: async (id: string): Promise<void> => {
    return request(`/api/collections/${id}/leave`, { method: 'POST' });
  },

  getCollectionActivity: async (id: string): Promise<{ data: CollectionActivity[]; meta: { total: number } }> => {
    return request(`/api/collections/${id}/activity`);
  },

  getCollectionTimeline: async (id: string, filter = 'All'): Promise<{ data: TimelineItem[]; meta: { total: number } }> => {
    return request(`/api/collections/${id}/timeline?filter=${encodeURIComponent(filter)}`);
  },

  getOnThisDay: async (id: string): Promise<OnThisDayResponse> => {
    return request(`/api/collections/${id}/on-this-day`);
  },

  createCollectionMemory: async (id: string, data: MemoryWriteInput & { title: string }): Promise<Memory> => {
    return request(`/api/collections/${id}/memories`, { method: 'POST', body: JSON.stringify(data) });
  },

  getInvitePreview: async (token: string): Promise<InvitePreview> => {
    return request(`/api/invites/${token}`);
  },

  acceptInvite: async (token: string): Promise<{ collectionId: string; alreadyMember: boolean }> => {
    return request(`/api/invites/${token}/accept`, { method: 'POST' });
  },

  getMemoryPerspectives: async (id: string): Promise<{ data: MemoryPerspective[]; meta: { total: number } }> => {
    return request(`/api/memories/${id}/perspectives`);
  },

  saveMemoryPerspective: async (id: string, data: { body: string; visibility: 'SHARED' | 'PRIVATE'; perspectiveId?: string | null; expectedVersion?: number | null }): Promise<MemoryPerspective> => {
    return request(`/api/memories/${id}/perspectives`, { method: 'POST', body: JSON.stringify(data) });
  },

  uploadMemoryMedia: async (id: string, file: File, perspectiveId?: string | null): Promise<any> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', file);
    const query = perspectiveId ? `?perspectiveId=${encodeURIComponent(perspectiveId)}` : '';
    const response = await fetch(`${API_URL}/api/memories/${id}/media${query}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!response.ok) {
      throw { status: response.status, code: 'UPLOAD_FAILED', message: 'Could not upload media' } as ApiError;
    }
    return response.json();
  },

  getMemoryQuestions: async (id: string): Promise<{ data: MemoryQuestion[]; meta: { total: number } }> => {
    return request(`/api/memories/${id}/questions`);
  },

  answerMemoryQuestion: async (memoryId: string, questionId: string, answer: string): Promise<any> => {
    return request(`/api/memories/${memoryId}/questions/${questionId}/answers`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    });
  },

  getStoryPerspectives: async (id: string): Promise<{ data: MemoryPerspective[]; meta: { total: number } }> => {
    return request(`/api/stories/${id}/perspectives`);
  },

  getNotifications: async (): Promise<{ unreadCount: number; data: AppNotification[]; meta: { total: number } }> => {
    return request('/api/notifications');
  },

  markNotificationRead: async (id: string): Promise<any> => {
    return request(`/api/notifications/${id}/read`, { method: 'POST' });
  },

  markAllNotificationsRead: async (): Promise<{ ok: boolean }> => {
    return request('/api/notifications/read-all', { method: 'POST' });
  },

  getMe: async (): Promise<CurrentUser> => {
    return request('/api/me');
  },

  updateProfile: async (data: {
    name?: string;
    bio?: string | null;
    avatarUrl?: string | null;
    preferences?: Partial<UserPreferences>;
  }): Promise<CurrentUser> => {
    return request('/api/me', { method: 'PATCH', body: JSON.stringify(data) });
  },

  uploadAvatar: async (file: File): Promise<{ avatarUrl: string; user: Partial<CurrentUser> }> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${API_URL}/api/me/avatar`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!response.ok) {
      throw { status: response.status, code: 'UPLOAD_FAILED', message: 'Could not upload avatar' } as ApiError;
    }
    return response.json();
  },

  getCollectionSettings: async (id: string): Promise<CollectionSettingsResponse> => {
    return request(`/api/collections/${id}/settings`);
  },

  updateCollectionSettings: async (
    id: string,
    data: {
      title?: string;
      description?: string | null;
      anniversaryDate?: string | null;
      coverImageUrl?: string | null;
      settings?: Partial<CollectionSettings>;
    }
  ): Promise<CollectionSettingsResponse> => {
    return request(`/api/collections/${id}/settings`, { method: 'PATCH', body: JSON.stringify(data) });
  },

  uploadCollectionCover: async (id: string, file: File): Promise<{ id: string; coverImageUrl: string }> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${API_URL}/api/collections/${id}/cover`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!response.ok) {
      throw { status: response.status, code: 'UPLOAD_FAILED', message: 'Could not upload collection cover' } as ApiError;
    }
    return response.json();
  },

  // ── Danger Zone ──────────────────────────────────────────────────────────

  /** Real, count-based preview of what deleting the account will remove. */
  getAccountDeletionImpact: async (): Promise<AccountDeletionImpact> => {
    return request<AccountDeletionImpact>('/api/me/deletion-impact');
  },

  /** Irreversible. Requires the literal `DELETE` token. */
  deleteAccount: async (confirmation: string): Promise<AccountDeletionResult> => {
    return request<AccountDeletionResult>('/api/me', {
      method: 'DELETE',
      body: JSON.stringify({ confirmation }),
    });
  },

  /** Real, count-based preview of what deleting the collection will remove. */
  getCollectionDeletionImpact: async (id: string): Promise<CollectionDeletionImpact> => {
    return request<CollectionDeletionImpact>(`/api/collections/${id}/deletion-impact`);
  },

  /** Irreversible. Owner-only. Requires the literal `DELETE` token. */
  deleteCollection: async (id: string, confirmation: string): Promise<CollectionDeletionResult> => {
    return request<CollectionDeletionResult>(`/api/collections/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ confirmation }),
    });
  },
};

export interface CollectionMember {
  id: string;
  collectionId: string;
  userId: string;
  role: string;
  status: string;
  joinedAt: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface CollectionActivity {
  id: string;
  collectionId: string;
  eventType: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor: { userId: string; displayName: string; avatarUrl?: string | null; isYou?: boolean };
}

export interface TimelineItem {
  id: string;
  type: string;
  title: string;
  date: string;
  entityId: string;
  href: string;
}

export interface OnThisDayResponse {
  memories: Array<{ id: string; title: string; description?: string | null; date: string; yearsAgo: number; href: string }>;
  conversationDays: Array<{ date: string; yearsAgo: number; messageCount: number; excerpt: string | null }>;
  hasContent: boolean;
}

export interface InvitePreview {
  collectionId: string | null;
  title: string | null;
  coverImageUrl?: string | null;
  inviterName: string | null;
  inviterAvatarUrl?: string | null;
  role?: string | null;
  permissions?: string[];
  status: string;
  expiresAt: string;
}

export interface MemoryPerspective {
  id: string;
  memoryId: string;
  userId: string;
  body: string;
  visibility: string;
  version?: number;
  role?: string | null;
  createdAt: string;
  updatedAt?: string;
  isYou?: boolean;
  displayName: string;
  avatarUrl?: string | null;
  media?: Array<{ id: string; url: string; mimeType: string; category?: string | null }>;
}

export interface MemoryQuestion {
  id: string;
  prompt: string;
  createdAt: string;
  answers: Array<{ id: string; userId: string; answer: string; createdAt: string; isYou: boolean; displayName: string }>;
}

export {
  eligibleMentionIds,
  mentionDedupeKey,
  mentionQueryAtCursor,
  retainedMentionIds,
} from './mentions';

export interface AppNotification {
  id: string;
  type: string;
  entityType: string;
  entityId: string | null;
  collectionId?: string | null;
  preview?: string | null;
  anchor?: string | null;
  readAt: string | null;
  createdAt: string;
  href?: string;
  actor: { userId: string; displayName: string; avatarUrl?: string | null } | null;
}

