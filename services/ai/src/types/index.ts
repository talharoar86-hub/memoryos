export type AIProviderType = 'gemini' | 'openai' | 'anthropic' | 'fallback';

export interface AIMetadata {
  provider: AIProviderType;
  model: string;
  promptVersion: string;
  analysisVersion: string;
}

export interface MemoryCandidateInput {
  relationshipId?: string;
  messages: Array<{
    id: string;
    senderName: string;
    messageText: string;
    sentAt: Date | string;
    messageType: string;
    isMedia?: boolean;
    index?: number;
    text?: string;
    sender?: string;
    mediaIds?: string[];
    mediaReference?: string | null;
  }>;
  participants: Array<{
    displayName: string;
    messageCount?: number;
    originalName?: string;
    senderKey?: string;
    isCurrentUser?: boolean;
  }>;
  analytics: {
    messageCount: number;
    activeDays: number;
    longestConversation: number;
    topEmoji: string | null;
    topMonth: string | null;
    favoriteHour: string | null;
    mediaCount?: number;
    photoCount?: number;
    videoCount?: number;
    audioCount?: number;
    documentCount?: number;
    participantCount?: number;
    messagesPerDay?: number;
    busiestDay?: string | null;
    busiestHour?: number | null;
    longestStreak?: number;
  };
  targetCandidateCount?: number;
  chunkInfo?: {
    index: number;
    total: number;
    messageCount: number;
    firstMessageAt: string;
    lastMessageAt: string;
    tags: string[];
  };
  availableMedia?: Array<{
    id: string;
    messageId: string | null;
    originalFilename: string;
    mediaType: string;
  }>;
  chunks?: Array<{
    id: string;
    messages: Array<{
      id: string;
      senderName: string;
      messageText: string;
      sentAt: Date | string;
      messageType: string;
    }>;
    tags: string[];
  }>;
  styleTone?: string;
}

export interface MemoryAnalysisInput {
  title: string;
  description: string | null;
  date: string | null;
  place: string | null;
  people: string[];
  messages: Array<{ senderName: string; text: string }>;
  styleTone?: string;
}

export interface MemoryAnalysisOutput {
  summary?: string | null;
  whyItMatters?: string | null;
  importance?: string | null;
  milestoneType?: string | null;
  themes?: string[];
  context?: string | null;
  insights?: Array<{ text: string }>;
  confidence?: 'High confidence' | 'Medium confidence' | 'Needs review' | null;
}

export interface MemoryCandidateOutput {
  title: string;
  description?: string | null | undefined;
  eventDate?: string | Date | null | undefined;
  location?: string | null | undefined;
  quote?: string | null | undefined;
  type?: string | null | undefined;
  importance: number;
  confidence: number;
  sourceMessageIds: string[];
  relatedMessageIds?: string[];
  startMessageId?: string | null;
  endMessageId?: string | null;
  mediaIds?: string[];
  relatedMediaIds?: string[];
  participantIds?: string[];
}

export interface StoryChapterInput {
  relationshipId: string;
  memories: Array<{
    id: string;
    title: string;
    description: string;
    date: Date;
    location?: string;
    quotes: Array<{ text: string; speaker: string }>;
  }>;
  // Import-scoped participant identity mapping (display names). Used so the AI
  // never substitutes relationship names or invents full names. Never global.
  participants?: Array<{
    displayName: string;
    originalName?: string;
    senderKey?: string;
    isCurrentUser?: boolean;
  }>;
  styleTone?: string;
}

export interface StoryChapterOutput {
  chapters: Array<{
    title: string;
    description?: string | null | undefined;
    summary?: string | null | undefined;
    narrative?: string | null | undefined;
    memoryIds: string[];
    orderIndex: number;
  }>;
}

// ---------------------------------------------------------------------------
// Story V2 two-stage generation.
//
// Stage 1 (plan): cluster eligible memories into a chronological, thematic
//   chapter structure (3-7 chapters typical). Assigns memory ids to chapters.
// Stage 2 (narrative): for a single chapter, write multi-paragraph, fully
//   source-grounded prose from that chapter's real memories.
// ---------------------------------------------------------------------------

export interface StoryPlanInput {
  relationshipId: string;
  memories: Array<{
    id: string;
    title: string;
    description: string;
    date: Date;
    location?: string;
    quoteCount?: number;
  }>;
  participants?: Array<{
    displayName: string;
    originalName?: string;
    senderKey?: string;
    isCurrentUser?: boolean;
  }>;
  // Optional SHARED human Story Contributions to consider when planning. These
  // are a SEPARATE category from source memories — never source facts, and
  // PRIVATE contributions are never included by the caller.
  contributions?: Array<{
    type: 'TEXT' | 'NOTE';
    content: string;
    author: string;
  }>;
  styleTone?: string;
}

export interface StoryPlanOutput {
  title: string;
  chapters: Array<{
    title: string;
    summary?: string | null | undefined;
    theme?: string | null | undefined;
    memoryIds: string[];
    orderIndex: number;
  }>;
}

export interface StoryChapterNarrativeInput {
  chapterTitle: string;
  chapterSummary?: string;
  theme?: string;
  // Full source memories belonging to THIS chapter (real content, not titles only).
  memories: Array<{
    id: string;
    title: string;
    description: string;
    date: Date;
    location?: string;
    quotes: Array<{ text: string; speaker: string }>;
  }>;
  participants?: Array<{
    displayName: string;
    originalName?: string;
    senderKey?: string;
    isCurrentUser?: boolean;
  }>;
  // When set, revise the existing chapter. Callers persist the draft only after the user accepts it.
  assist?: {
    action: 'rewrite' | 'warmer' | 'concise' | 'expand' | 'playful' | 'romantic' | 'regenerate' | 'custom';
    existingNarrative: string;
    existingSummary?: string;
    instruction?: string;
    style?: string;
    length?: string;
    perspective?: string;
  };
  styleTone?: string;
}

export interface StoryChapterNarrativeOutput {
  summary?: string | null | undefined;
  narrative: string;
}

export interface WrappedEditorialInput {
  analytics: {
    messageCount: number;
    activeDays: number;
    longestConversation: number;
    topEmoji: string | null;
    topMonth: string | null;
    favoriteHour: string | null;
    memoryCount: number;
    topSender: string | null;
  };
  // Import-scoped participant display names, so the editorial never invents or
  // mislabels people and never uses relationship names.
  participants?: Array<{
    displayName: string;
    originalName?: string;
    isCurrentUser?: boolean;
  }>;
  styleTone?: string;
}

export interface WrappedEditorialOutput {
  slides: Array<{
    title: string;
    description: string;
    type: string;
    stats: Record<string, any>;
  }>;
}
