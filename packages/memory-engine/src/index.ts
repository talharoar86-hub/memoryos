import { Memory } from '@memoryos/types';
import { MemorySchema } from '@memoryos/schemas';

export function validateMemory(data: unknown): Memory {
  return MemorySchema.parse(data) as unknown as Memory;
}

export function extractTags(text: string): string[] {
  const hashtagRegex = /#(\w+)/g;
  const matches = text.match(hashtagRegex) || [];
  return Array.from(new Set(matches.map((m) => m.substring(1).toLowerCase())));
}

export function filterMemoriesByTag(memories: Memory[], tag: string): Memory[] {
  const cleanTag = tag.trim().toLowerCase();
  return memories.filter((memory) => 
    memory.tags.some((t) => t.toLowerCase() === cleanTag)
  );
}

export { chunkConversation } from './chunking';
export type { ConversationChunk, ChatMessageForChunking, ChunkingOptions } from './chunking';

export { scoreCandidates, computeSignals, computeCompositeScore } from './scoring';
export type { ScoringSignals, ScoredCandidate } from './scoring';

export { deduplicateCandidates } from './dedup';
export type { DedupCandidate } from './dedup';

export { ensureTemporalDiversity, getTimelineEras } from './temporal-diversity';
export type { TemporalCandidate, TimelineEra } from './temporal-diversity';

export { computeAdaptiveTarget } from './adaptive-target';
export type { AdaptiveTargetInput, AdaptiveTargetResult } from './adaptive-target';

export { getPipelineConfig } from './pipelineConfig';
export type { PipelineConfig } from './pipelineConfig';

export { mapWithConcurrency, withBoundedRetry, isRetryableProviderError } from './boundedConcurrency';

export { filterRelevantMediaIds, mediaIdsForCandidateMessages } from './mediaRelevance';
export type { MediaForRelevance, MessageForMedia } from './mediaRelevance';
