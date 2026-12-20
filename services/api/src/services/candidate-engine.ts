import { createHash } from 'crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '../lib/db';
import {
  chatMessages,
  chatMedia,
  chatParticipants,
  memoryCandidates,
  candidateChunkCache,
} from '@memoryos/database/src/schema';
import { AIProviderRouter, type MemoryCandidateInput, type MemoryCandidateOutput } from '@memoryos/ai';
import {
  chunkConversation,
  scoreCandidates,
  deduplicateCandidates,
  ensureTemporalDiversity,
  computeAdaptiveTarget,
  getPipelineConfig,
  mapWithConcurrency,
  withBoundedRetry,
  filterRelevantMediaIds,
  mediaIdsForCandidateMessages,
  type ChatMessageForChunking,
} from '@memoryos/memory-engine';
import { computeChatAnalytics } from './chatAnalyzer';
import { buildParticipantSnapshot, type ParticipantIdentity } from './identity';

export interface CandidateEngineOptions {
  aiProvider: AIProviderRouter;
  importId: string;
  relationshipId: string;
  targetCount?: number;
  onStage?: (stage: string) => Promise<void> | void;
  styleTone?: string;
}

export interface ChunkAiCallMetric {
  chunkIndex: number;
  durationMs: number;
  inputBytes: number;
  outputBytes: number;
  success: boolean;
  cacheHit: boolean;
  messageCount: number;
}

export interface CandidateEngineResult {
  candidatesCreated: number;
  candidateIds: string[];
  chunkCount: number;
  chunksSucceeded: number;
  chunksFailed: number;
  completionStatus: 'COMPLETED' | 'PARTIAL' | 'FAILED';
  aiCallCount: number;
  cacheHits: number;
  cacheMisses: number;
  retries: number;
  targetUsed: number;
  observedMaxConcurrency: number;
  configuredConcurrency: number;
  timings: {
    chunkMs: number;
    mergeMs: number;
    dedupeMs: number;
    scoreMs: number;
    persistMs: number;
    totalAiMs: number;
    totalMs: number;
    fastestAiMs: number | null;
    slowestAiMs: number | null;
  };
  chunkSizes: number[];
  overlapMessages: number;
  aiCalls: ChunkAiCallMetric[];
  providerError?: string;
}

const PROMPT_VERSION = 'memory-v1';

function chunkCacheKey(input: {
  importId: string;
  firstId: string;
  lastId: string;
  messageCount: number;
  model: string;
}): string {
  return createHash('sha256')
    .update([input.importId, input.firstId, input.lastId, String(input.messageCount), PROMPT_VERSION, input.model].join('|'))
    .digest('hex');
}

function allowedMessageIds(chunkMessages: ChatMessageForChunking[]): Set<string> {
  return new Set(chunkMessages.map((m) => m.id));
}

function sanitizeCandidate(
  raw: MemoryCandidateOutput,
  chunkMessageIds: Set<string>,
  importId: string,
  allMessages: Array<{ id: string; importId: string; sentAt: Date; mediaReference: string | null }>,
  allMedia: Array<{ id: string; importId: string; messageId: string | null; originalFilename: string | null }>,
  participantIds: string[],
): (MemoryCandidateOutput & { sourceMessageIds: string[] }) | null {
  const related = [...(raw.sourceMessageIds || []), ...(raw.relatedMessageIds || [])];
  if (raw.startMessageId) related.push(raw.startMessageId);
  if (raw.endMessageId) related.push(raw.endMessageId);
  const sourceMessageIds = Array.from(new Set(related.filter((id) => chunkMessageIds.has(id))));
  if (sourceMessageIds.length === 0) return null;
  const title = (raw.title || '').trim();
  if (!title) return null;
  const proposedMedia = [...(raw.mediaIds || []), ...(raw.relatedMediaIds || [])];
  let mediaIds = filterRelevantMediaIds({
    importId,
    candidateMessageIds: sourceMessageIds,
    allMessages,
    allMedia,
    proposedMediaIds: proposedMedia,
  });
  if (mediaIds.length === 0) {
    mediaIds = mediaIdsForCandidateMessages({ importId, candidateMessageIds: sourceMessageIds, allMedia });
  }
  return {
    title,
    description: raw.description ?? null,
    eventDate: raw.eventDate ?? null,
    location: raw.location ?? null,
    quote: raw.quote ?? null,
    type: raw.type ?? null,
    importance: raw.importance,
    confidence: raw.confidence,
    sourceMessageIds,
    mediaIds,
    participantIds,
    startMessageId: sourceMessageIds[0],
    endMessageId: sourceMessageIds[sourceMessageIds.length - 1],
    relatedMessageIds: sourceMessageIds,
  } as MemoryCandidateOutput & { sourceMessageIds: string[]; mediaIds: string[] };
}

function emptyResult(extra: Partial<CandidateEngineResult> = {}): CandidateEngineResult {
  return {
    candidatesCreated: 0,
    candidateIds: [],
    chunkCount: 0,
    chunksSucceeded: 0,
    chunksFailed: 0,
    completionStatus: 'FAILED',
    aiCallCount: 0,
    cacheHits: 0,
    cacheMisses: 0,
    retries: 0,
    targetUsed: 0,
    observedMaxConcurrency: 0,
    configuredConcurrency: getPipelineConfig().aiChunkConcurrency,
    timings: {
      chunkMs: 0,
      mergeMs: 0,
      dedupeMs: 0,
      scoreMs: 0,
      persistMs: 0,
      totalAiMs: 0,
      totalMs: 0,
      fastestAiMs: null,
      slowestAiMs: null,
    },
    chunkSizes: [],
    overlapMessages: getPipelineConfig().chunkOverlapMessages,
    aiCalls: [],
    ...extra,
  };
}

export async function generateCandidatesV2(options: CandidateEngineOptions): Promise<CandidateEngineResult> {
  const totalStart = Date.now();
  const { aiProvider, importId, relationshipId } = options;
  const config = getPipelineConfig();
  const model = aiProvider.getProvider().model;
  let aiCallCount = 0;
  let cacheHits = 0;
  let retries = 0;
  let inFlight = 0;
  let observedMaxConcurrency = 0;

  const stage = async (name: string) => {
    if (options.onStage) await options.onStage(name);
  };

  await stage('CHUNKING');
  const chunkStart = Date.now();

  const messages = await db.select().from(chatMessages).where(eq(chatMessages.importId, importId));
  if (messages.length === 0) {
    return emptyResult({ completionStatus: 'FAILED', timings: { ...emptyResult().timings, totalMs: Date.now() - totalStart } });
  }

  const [allMedia, participants, analytics] = await Promise.all([
    db.select().from(chatMedia).where(eq(chatMedia.importId, importId)),
    db.select().from(chatParticipants).where(eq(chatParticipants.importId, importId)),
    computeChatAnalytics(importId),
  ]);

  const snapshot = buildParticipantSnapshot({ importId }, participants as ParticipantIdentity[]);
  const participantsForAI = participants.map((p) => ({
    displayName: p.displayName,
    messageCount: p.messageCount,
    originalName: p.originalName,
    senderKey: p.senderKey,
    isCurrentUser: p.isCurrentUser,
    id: p.id,
  }));
  const participantIds = participants.map((p) => p.id);

  const conversationSpanMs = analytics.firstMessageAt && analytics.lastMessageAt
    ? analytics.lastMessageAt.getTime() - analytics.firstMessageAt.getTime()
    : 0;
  const conversationSpanDays = Math.max(1, Math.ceil(conversationSpanMs / (24 * 60 * 60 * 1000)));

  const chunkMessages: ChatMessageForChunking[] = messages.map((m) => ({
    id: m.id,
    senderName: m.senderName,
    messageText: m.messageText,
    sentAt: new Date(m.sentAt),
    messageType: m.messageType,
    mediaReference: m.mediaReference,
  }));

  const chunks = chunkConversation(chunkMessages, {
    maxMessagesPerChunk: config.chunkMaxMessages,
    inactivityThresholdMs: config.chunkGapMinutes * 60 * 1000,
    minMessagesPerChunk: config.chunkMinMessages,
    overlapMessages: config.chunkOverlapMessages,
  });
  const chunkMs = Date.now() - chunkStart;

  const adaptive = computeAdaptiveTarget({
    messageCount: messages.length,
    chunkCount: chunks.length,
    eventDensity: analytics.messagesPerDay,
    mediaRatio: allMedia.length / Math.max(messages.length, 1),
    participantCount: analytics.participantCount,
    conversationSpanDays,
  });
  const finalCount = options.targetCount ?? adaptive.target;
  const baseTargetPerChunk = Math.max(2, Math.ceil(finalCount / Math.max(chunks.length, 1)));

  console.log(`[candidate-engine] importId=${importId} messages=${messages.length} chunks=${chunks.length} concurrency=${config.aiChunkConcurrency} target=${finalCount}`);

  await stage('ANALYZING');

  const mediaForChunk = (chunk: typeof chunks[0]) => {
    const ids = new Set(chunk.messages.map((m) => m.id));
    return allMedia
      .filter((media) => (media.messageId && ids.has(media.messageId)) || chunk.messages.some((m) => m.mediaReference && media.originalFilename && m.mediaReference.endsWith(media.originalFilename)))
      .map((media) => ({
        id: media.id,
        messageId: media.messageId,
        originalFilename: media.originalFilename,
        mediaType: media.mediaType,
      }));
  };

  const allMessagesForFilter = messages.map((m) => ({
    id: m.id,
    importId: m.importId,
    sentAt: new Date(m.sentAt),
    mediaReference: m.mediaReference,
  }));
  const allMediaForFilter = allMedia.map((m) => ({
    id: m.id,
    importId: m.importId,
    messageId: m.messageId,
    originalFilename: m.originalFilename,
  }));

  type ChunkWork = {
    output: MemoryCandidateOutput[];
    failed: boolean;
    metric: ChunkAiCallMetric;
  };

  let providerError = '';
  const chunkResults = await mapWithConcurrency(chunks, config.aiChunkConcurrency, async (chunk): Promise<ChunkWork> => {
    inFlight += 1;
    observedMaxConcurrency = Math.max(observedMaxConcurrency, inFlight);
    const firstId = chunk.messages[0].id;
    const lastId = chunk.messages[chunk.messages.length - 1].id;
    const key = chunkCacheKey({
      importId,
      firstId,
      lastId,
      messageCount: chunk.messageCount,
      model,
    });

    const cached = await db.select().from(candidateChunkCache).where(eq(candidateChunkCache.chunkKey, key)).limit(1);
    if (cached.length) {
      cacheHits += 1;
      inFlight -= 1;
      const output = (cached[0].payload as MemoryCandidateOutput[]) || [];
      return {
        output,
        failed: false,
        metric: {
          chunkIndex: chunk.index,
          durationMs: 0,
          inputBytes: 0,
          outputBytes: Buffer.byteLength(JSON.stringify(output)),
          success: true,
          cacheHit: true,
          messageCount: chunk.messageCount,
        },
      };
    }

    const input: MemoryCandidateInput = {
      relationshipId,
      messages: chunk.messages.map((m) => ({
        id: m.id,
        senderName: m.senderName,
        messageText: m.messageText || '',
        sentAt: m.sentAt,
        messageType: m.messageType,
        mediaReference: m.mediaReference || null,
      })),
      participants: participantsForAI,
      analytics: {
        messageCount: analytics.messageCount,
        activeDays: analytics.activeDays,
        longestConversation: analytics.longestConversation,
        topEmoji: analytics.topEmoji,
        topMonth: analytics.topMonth,
        favoriteHour: analytics.favoriteHour,
        mediaCount: analytics.mediaCount,
        photoCount: analytics.photoCount,
        videoCount: analytics.videoCount,
        audioCount: analytics.audioCount,
        documentCount: analytics.documentCount,
        participantCount: analytics.participantCount,
        messagesPerDay: analytics.messagesPerDay,
        busiestDay: analytics.busiestDay,
        busiestHour: analytics.busiestHour,
        longestStreak: analytics.longestStreak,
      },
      chunkInfo: {
        index: chunk.index,
        total: chunks.length,
        messageCount: chunk.messageCount,
        firstMessageAt: chunk.firstMessageAt.toISOString(),
        lastMessageAt: chunk.lastMessageAt.toISOString(),
        tags: chunk.tags,
      },
      targetCandidateCount: baseTargetPerChunk,
      availableMedia: mediaForChunk(chunk),
      styleTone: options.styleTone,
    };
    const inputBytes = Buffer.byteLength(JSON.stringify(input));
    const started = Date.now();

    try {
      const result = await withBoundedRetry(async () => {
        aiCallCount += 1;
        return aiProvider.generateStructuredMemory(input, PROMPT_VERSION);
      }, config.aiChunkMaxRetries, () => {
        retries += 1;
      });
      const output = result.output || [];
      try {
        await db.insert(candidateChunkCache).values({
          importId,
          chunkKey: key,
          payload: output,
        });
      } catch {
        // unique chunk_key — another retry wrote the same analysis
      }
      inFlight -= 1;
      return {
        output,
        failed: false,
        metric: {
          chunkIndex: chunk.index,
          durationMs: Date.now() - started,
          inputBytes,
          outputBytes: Buffer.byteLength(JSON.stringify(output)),
          success: true,
          cacheHit: false,
          messageCount: chunk.messageCount,
        },
      };
    } catch (err) {
      const message = (err as Error).message || 'Unknown analysis error';
      providerError = message;
      console.error(`[candidate-engine] Chunk ${chunk.index} failed:`, message);
      inFlight -= 1;
      return {
        output: [],
        failed: true,
        metric: {
          chunkIndex: chunk.index,
          durationMs: Date.now() - started,
          inputBytes,
          outputBytes: 0,
          success: false,
          cacheHit: false,
          messageCount: chunk.messageCount,
        },
      };
    }
  });

  await stage('MERGING');
  const mergeStart = Date.now();

  const allowedByChunk = chunks.map((c) => allowedMessageIds(c.messages));
  const merged: MemoryCandidateOutput[] = [];
  chunkResults.forEach((work, idx) => {
    if (work.failed) return;
    const allowed = allowedByChunk[idx];
    for (const raw of work.output) {
      const clean = sanitizeCandidate(raw, allowed, importId, allMessagesForFilter, allMediaForFilter, participantIds);
      if (clean) merged.push(clean);
    }
  });
  const mergeMs = Date.now() - mergeStart;

  await stage('SCORING');
  const scoreStart = Date.now();
  const scored = scoreCandidates(
    merged.map((c) => ({
      id: `temp-${c.sourceMessageIds[0]}-${(c.title || '').slice(0, 24)}`,
      title: c.title,
      description: c.description,
      type: c.type,
      eventDate: c.eventDate ? new Date(c.eventDate) : null,
      sourceMessageIds: c.sourceMessageIds,
      mediaIds: c.mediaIds || [],
      confidence: c.confidence,
      importance: c.importance,
      location: c.location,
      quote: c.quote,
      startMessageId: c.startMessageId,
      endMessageId: c.endMessageId,
      participantIds,
    })),
    { totalMessages: messages.length, totalCandidates: merged.length },
  );
  const scoreMs = Date.now() - scoreStart;
  const dedupeStart = Date.now();
  const deduped = deduplicateCandidates(scored);
  const diversified = ensureTemporalDiversity(deduped);
  const selected = diversified.slice(0, finalCount);
  const dedupeMs = Date.now() - dedupeStart;

  const persistStart = Date.now();
  await db.delete(memoryCandidates).where(and(
    eq(memoryCandidates.importId, importId),
    eq(memoryCandidates.status, 'PENDING'),
  ));

  const candidateIds: string[] = [];
  for (const candidate of selected) {
    if (!candidate.sourceMessageIds?.length) continue;
    const inserted = await db.insert(memoryCandidates).values({
      relationshipId,
      importId,
      title: candidate.title,
      description: candidate.description || null,
      type: candidate.type || null,
      eventDate: candidate.eventDate ? new Date(candidate.eventDate) : null,
      location: (candidate as { location?: string | null }).location || null,
      quote: (candidate as { quote?: string | null }).quote || null,
      importance: candidate.importance,
      confidence: candidate.confidence,
      sourceMessageIds: candidate.sourceMessageIds,
      mediaIds: candidate.mediaIds || [],
      aiMetadata: {
        participantSnapshot: snapshot,
        participantIds,
        startMessageId: candidate.sourceMessageIds[0],
        endMessageId: candidate.sourceMessageIds[candidate.sourceMessageIds.length - 1],
        relatedMessageIds: candidate.sourceMessageIds,
        pipeline: 'chunk-v2',
        promptVersion: PROMPT_VERSION,
        model,
        chunkCount: chunks.length,
      },
      status: 'PENDING',
      score: candidate.compositeScore,
    }).returning();
    if (inserted.length > 0) candidateIds.push(inserted[0].id);
  }
  const persistMs = Date.now() - persistStart;

  const chunksFailed = chunkResults.filter((c) => c.failed).length;
  const chunksSucceeded = chunkResults.filter((c) => !c.failed).length;
  let completionStatus: 'COMPLETED' | 'PARTIAL' | 'FAILED' = 'COMPLETED';
  if (chunks.length > 0 && chunksSucceeded === 0) completionStatus = 'FAILED';
  else if (chunksFailed > 0) completionStatus = 'PARTIAL';

  const aiDurations = chunkResults.filter((c) => !c.metric.cacheHit).map((c) => c.metric.durationMs);
  const totalAiMs = aiDurations.reduce((a, b) => a + b, 0);

  await stage(completionStatus === 'COMPLETED' ? 'CANDIDATES_READY' : completionStatus);
  return {
    candidatesCreated: candidateIds.length,
    candidateIds,
    chunkCount: chunks.length,
    chunksSucceeded,
    chunksFailed,
    completionStatus,
    aiCallCount,
    cacheHits,
    cacheMisses: chunks.length - cacheHits,
    retries,
    targetUsed: finalCount,
    observedMaxConcurrency,
    configuredConcurrency: config.aiChunkConcurrency,
    timings: {
      chunkMs,
      mergeMs,
      dedupeMs,
      scoreMs,
      persistMs,
      totalAiMs,
      totalMs: Date.now() - totalStart,
      fastestAiMs: aiDurations.length ? Math.min(...aiDurations) : null,
      slowestAiMs: aiDurations.length ? Math.max(...aiDurations) : null,
    },
    chunkSizes: chunks.map((c) => c.messageCount),
    overlapMessages: config.chunkOverlapMessages,
    aiCalls: chunkResults.map((c) => c.metric),
    providerError: providerError ? providerError.slice(0, 500) : undefined,
  };
}
