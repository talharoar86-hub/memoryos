import { FastifyInstance } from 'fastify';
import { eq, and, desc, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { chatImports, chatParticipants, chatMessages, memoryCandidates, processingJobs } from '@memoryos/database/src/schema';
import { decodeWhatsAppBuffer, extractWhatsAppZip, parseWhatsAppChatV2 } from '@memoryos/whatsapp';
import { AIProviderRouter } from '@memoryos/ai';
import { normalizeSenderKey, resolveNamesInText, type ParticipantIdentity } from '../services/identity';
import { createStorageProvider, type UploadedFile } from '@memoryos/storage';
import { extractAndStoreMedia, type MediaExtractionEntry, linkChatMediaToMessages } from './media';
import { computeChatAnalytics } from './chatAnalyzer';
import { insertChatMessagesBatched, insertChatParticipantsBatched, type ChatMessageInsert } from './importPersistence';
import { LocalJobQueue, type Job, type JobProcessor } from '@memoryos/job-queue';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { generateCandidatesV2 } from './candidate-engine';
import { loadAutoSuggest, loadGenerationTone } from './generationTone';
import { assertCollectionAccess } from './collaboration';
import {
  IN_PROGRESS_IMPORT_STATUSES,
  RESUMABLE_JOB_STATUSES,
  recoverImportJobs,
  shouldSkipReprocessing,
  type ImportJobPayload,
  type ImportJobStore,
} from './importRecovery';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IMPORT_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/imports');

if (!fs.existsSync(IMPORT_STORAGE_DIR)) {
  fs.mkdirSync(IMPORT_STORAGE_DIR, { recursive: true });
}

const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: IMPORT_STORAGE_DIR,
});
const jobQueue = new LocalJobQueue();

function analysisFailureMessage(detail: string | undefined): string {
  if (detail && /429|503|500|502|504|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|quota/i.test(detail)) {
    return 'The AI service was busy, so this chat could not be analyzed. Please try again in a few minutes.';
  }
  return 'Conversation analysis failed for every chunk.';
}

async function updateProcessingJobStatus(jobId: string | undefined, status: string, error?: string): Promise<void> {
  if (!jobId) return;
  try {
    const updates: Record<string, any> = { status };
    if (error !== undefined) updates.errorLog = error;
    if (status === 'COMPLETED' || status === 'FAILED') {
      updates.completedAt = new Date();
    }
    if (status === 'PROCESSING') {
      updates.startedAt = new Date();
    }
    await db.update(processingJobs)
      .set(updates)
      .where(eq(processingJobs.id, jobId));
  } catch (err) {
    console.error('[import] Failed to update processing_jobs status:', (err as Error).message);
  }
}

jobQueue.setStatusCallback(async (job: Job) => {
  const payload = job.payload as ImportJobPayload;
  console.log(`[job-queue] IMPORT_JOB_STATUS jobId=${job.id} status=${job.status} attempts=${job.attempts} importId=${payload?.importId}`);
  await updateProcessingJobStatus(job.id, job.status, job.error);
});


class ImportJobProcessor implements JobProcessor<ImportJobPayload> {
  private aiRouter: AIProviderRouter;

  constructor(aiRouter: AIProviderRouter) {
    this.aiRouter = aiRouter;
  }

  async process(job: Job<ImportJobPayload>): Promise<void> {
    const { importId, storageKey, originalFilename, fileType, jobId, retryAnalysisOnly } = job.payload;

    const imp = await db.select().from(chatImports).where(eq(chatImports.id, importId)).limit(1);
    if (imp.length === 0) return;

    if (shouldSkipReprocessing(imp[0].status, Boolean(retryAnalysisOnly))) {
      return;
    }

    if (retryAnalysisOnly) {
      await updateProcessingJobStatus(jobId, 'PROCESSING');
      await this.generateCandidatesWithAI(importId, jobId);
      return;
    }

    console.log(`[import] PARSING_STARTED importId=${importId} jobId=${jobId}`);
    await updateProcessingJobStatus(jobId, 'PROCESSING');
    await db.update(chatImports).set({ status: 'PARSING', updatedAt: new Date() }).where(eq(chatImports.id, importId));

    try {
      const buffer = await storageProvider.retrieve(storageKey);
      if (!buffer) {
        throw new Error('File not found in storage');
      }

      let chatText: string;
      let parsedFilename = originalFilename;
      let extractedMediaEntries: MediaExtractionEntry[] = [];
      let decodeInfo = decodeWhatsAppBuffer(buffer);
      const mediaDiagnostics: Record<string, unknown> = {
        filesDiscovered: 0,
        filesSupported: 0,
        filesSkipped: 0,
        filesStored: 0,
        chatMediaInserted: 0,
        chatMediaFailed: 0,
        mediaAssociationMatched: 0,
        mediaAssociationUnmatched: 0,
      };

      if (fileType === 'ZIP') {
        const extracted = await extractWhatsAppZip(buffer);
        chatText = extracted.text;
        parsedFilename = extracted.filename;
        extractedMediaEntries = extracted.mediaEntries;
        decodeInfo = extracted.decode;
        Object.assign(mediaDiagnostics, extracted.diagnostics);
      } else {
        decodeInfo = decodeWhatsAppBuffer(buffer);
        chatText = decodeInfo.text.trim();
      }

      if (extractedMediaEntries.length > 0) {
        console.log(`[import] MEDIA_EXTRACTION_STARTED importId=${importId} count=${extractedMediaEntries.length}`);
        try {
          const mediaResult = await extractAndStoreMedia(importId, extractedMediaEntries);
          mediaDiagnostics.chatMediaInserted = mediaResult.stored;
          mediaDiagnostics.chatMediaFailed = mediaResult.failed;
          mediaDiagnostics.filesStored = mediaResult.stored;
          console.log(`[import] MEDIA_EXTRACTION_COMPLETED importId=${importId} stored=${mediaResult.stored} failed=${mediaResult.failed}`);
        } catch (err) {
          console.error(`[import] MEDIA_EXTRACTION_FAILED importId=${importId}`, (err as Error).message);
          mediaDiagnostics.chatMediaFailed = extractedMediaEntries.length;
        }
      }

      if (!chatText || chatText.length === 0) {
        await db.update(chatImports).set({
          status: 'FAILED',
          errorCode: 'WHATSAPP_CHAT_EMPTY',
          errorMessage: 'The chat file is empty or could not be decoded.',
          analysisMetadata: {
            encodingDetected: decodeInfo.encodingDetected,
            replacementCharacterCount: decodeInfo.replacementCharacterCount,
            parseWarnings: decodeInfo.parseWarnings,
            media: mediaDiagnostics,
          },
          updatedAt: new Date(),
        }).where(eq(chatImports.id, importId));
        return;
      }

      const parsed = parseWhatsAppChatV2(chatText, parsedFilename);
      console.log(`[import] PARSING_COMPLETED importId=${importId} participants=${parsed.participantCount} messages=${parsed.messageCount} encoding=${decodeInfo.encodingDetected} replacements=${decodeInfo.replacementCharacterCount}`);

      await db.delete(chatMessages).where(eq(chatMessages.importId, importId));
      await db.delete(chatParticipants).where(eq(chatParticipants.importId, importId));
      // Retry / worker restart: delete-by-importId then batched insert. No outer transaction
      // covering the whole import (avoids holding a pool connection through AI). Partial
      // batch failure is repaired on the next run because this delete runs first.
      // Retries replace unresolved candidates while preserving the user's terminal decisions.
      await db.delete(memoryCandidates).where(and(
        eq(memoryCandidates.importId, importId),
        eq(memoryCandidates.status, 'PENDING')
      ));

      const participantRows = parsed.participants.map((p) => ({
        importId,
        originalName: p.displayName,
        senderKey: p.normalizedName,
        displayName: p.displayName,
        normalizedName: p.normalizedName,
        messageCount: p.messageCount,
        firstMessageAt: p.firstMessageAt,
        lastMessageAt: p.lastMessageAt,
        isCurrentUser: false,
        isSelected: true,
      }));
      await insertChatParticipantsBatched(participantRows);

      const dbParticipants = await db.select().from(chatParticipants).where(eq(chatParticipants.importId, importId));
      const participantNameMap = new Map(dbParticipants.map(p => [p.senderKey, p.id]));

      const messageIdMap = new Map<string, string>();
      const messageRows: ChatMessageInsert[] = parsed.messages.map((m) => {
        const realId = crypto.randomUUID();
        messageIdMap.set(m.id, realId);
        const participantId = participantNameMap.get(normalizeSenderKey(m.senderName)) || null;
        return {
          id: realId,
          importId,
          participantId,
          senderName: m.senderName,
          messageText: m.messageText,
          sentAt: m.sentAt,
          messageType: m.messageType,
          mediaReference: m.mediaReference,
          replyReference: m.replyReference,
          metadata: m.metadata ?? {},
        };
      });
      await insertChatMessagesBatched(messageRows);
      const association = await linkChatMediaToMessages(importId);
      mediaDiagnostics.mediaAssociationMatched = association.linked;
      mediaDiagnostics.mediaAssociationUnmatched = association.unmatched;
      console.log(`[import] MEDIA_ASSOCIATION importId=${importId} matched=${association.linked} unmatched=${association.unmatched}`);

      const parseDiagnostics = {
        encodingDetected: decodeInfo.encodingDetected,
        replacementCharacterCount: decodeInfo.replacementCharacterCount,
        parseWarnings: [...decodeInfo.parseWarnings, ...(parsed.parseWarnings || [])],
        qualityDegraded: decodeInfo.qualityDegraded,
        media: mediaDiagnostics,
      };
      await db.update(chatImports).set({
        analysisMetadata: parseDiagnostics,
        updatedAt: new Date(),
      }).where(eq(chatImports.id, importId));

      console.log(`[import] ANALYSIS_STARTED importId=${importId} jobId=${jobId}`);
      await this.generateCandidatesWithAI(importId, jobId);
     } catch (err) {
      const errorMessage = (err as Error).message;
      let errorCode = 'IMPORT_FAILED';
      if (errorMessage === 'WHATSAPP_CHAT_FILE_NOT_FOUND') {
        errorCode = 'WHATSAPP_CHAT_FILE_NOT_FOUND';
      } else if (errorMessage === 'WHATSAPP_CHAT_EMPTY') {
        errorCode = 'WHATSAPP_CHAT_EMPTY';
      } else if (errorMessage.includes('parse') || errorMessage.includes('Parse')) {
        errorCode = 'WHATSAPP_PARSE_FAILED';
      }
      const coded = err as { code?: string };
      if (coded.code === 'ZIP_LIMIT_EXCEEDED') {
        errorCode = 'ZIP_LIMIT_EXCEEDED';
      }
      console.log(`[import] IMPORT_FAILED importId=${importId} jobId=${jobId} error=${errorCode} message=${errorMessage}`);
      if (errorCode === 'ZIP_LIMIT_EXCEEDED' && storageKey) {
        try {
          await storageProvider.delete(storageKey);
        } catch (cleanupErr) {
          console.error(`[import] ZIP cleanup failed importId=${importId}`, (cleanupErr as Error).message);
        }
      }
      await db.update(chatImports).set({
        status: 'FAILED',
        errorCode,
        errorMessage: errorMessage.slice(0, 500),
        updatedAt: new Date(),
      }).where(eq(chatImports.id, importId));
      await updateProcessingJobStatus(jobId, 'FAILED', errorMessage.slice(0, 500));
    }
  }

  private async generateCandidatesWithAI(importId: string, jobId?: string): Promise<void> {
    const imp = await db.select().from(chatImports).where(eq(chatImports.id, importId)).limit(1);
    if (imp.length === 0) return;

    const setStage = async (status: string) => {
      await db.update(chatImports).set({ status, updatedAt: new Date() }).where(eq(chatImports.id, importId));
      await updateProcessingJobStatus(jobId, status);
      console.log(`[import] STAGE importId=${importId} jobId=${jobId} status=${status}`);
    };

    if (!(await loadAutoSuggest(imp[0].userId))) {
      await db.update(chatImports).set({
        status: 'COMPLETED',
        completedAt: new Date(),
        analysisMetadata: {
          ...(imp[0].analysisMetadata || {}),
          autoSuggestMemories: false,
          suggestionsSkipped: true,
        },
        updatedAt: new Date(),
      }).where(eq(chatImports.id, importId));
      await updateProcessingJobStatus(jobId, 'COMPLETED');
      console.log(`[import] SUGGESTIONS_SKIPPED importId=${importId} jobId=${jobId}`);
      return;
    }

    const styleTone = await loadGenerationTone(imp[0].userId, imp[0].relationshipId, false);
    let result;
    try {
      result = await generateCandidatesV2({
        aiProvider: this.aiRouter,
        importId,
        relationshipId: imp[0].relationshipId,
        onStage: setStage,
        styleTone,
      });
      console.log(`[import] ANALYSIS_COMPLETED importId=${importId} jobId=${jobId} status=${result.completionStatus} candidates=${result.candidatesCreated} chunks=${result.chunkCount} succeeded=${result.chunksSucceeded} failed=${result.chunksFailed} aiCalls=${result.aiCallCount} cacheHits=${result.cacheHits} totalMs=${result.timings.totalMs}`);
    } catch (err) {
      console.error(`[import] AI_MEMORY_GENERATION_FAILED importId=${importId} jobId=${jobId} error=${(err as Error).message}`);
      throw new Error(`AI memory generation failed: ${(err as Error).message}`);
    }

    const analysisMetadata = {
      ...(imp[0].analysisMetadata || {}),
      chunksTotal: result.chunkCount,
      chunksSucceeded: result.chunksSucceeded,
      chunksFailed: result.chunksFailed,
      aiCallCount: result.aiCallCount,
      cacheHits: result.cacheHits,
      cacheMisses: result.cacheMisses,
      retries: result.retries,
      observedMaxConcurrency: result.observedMaxConcurrency,
      configuredConcurrency: result.configuredConcurrency,
      timings: result.timings,
      chunkSizes: result.chunkSizes,
      overlapMessages: result.overlapMessages,
      candidatesCreated: result.candidatesCreated,
    };

    if (result.completionStatus === 'FAILED') {
      const errorMessage = analysisFailureMessage(result.providerError);
      await db.update(chatImports).set({
        status: 'FAILED',
        errorCode: 'ANALYSIS_FAILED',
        errorMessage,
        analysisMetadata: {
          ...analysisMetadata,
          providerError: result.providerError || null,
        },
        updatedAt: new Date(),
      }).where(eq(chatImports.id, importId));
      await updateProcessingJobStatus(jobId, 'FAILED', errorMessage);
      return;
    }

    const status = result.completionStatus === 'PARTIAL' ? 'PARTIAL' : 'COMPLETED';
    await db.update(chatImports).set({
      completedAt: new Date(),
      status,
      errorCode: result.completionStatus === 'PARTIAL' ? 'ANALYSIS_PARTIAL' : null,
      errorMessage: result.completionStatus === 'PARTIAL'
        ? 'Some parts of this conversation could not be analyzed.'
        : null,
      analysisMetadata,
      updatedAt: new Date(),
    }).where(eq(chatImports.id, importId));

    await updateProcessingJobStatus(jobId, status);
    console.log(`[import] JOB_COMPLETED importId=${importId} jobId=${jobId} status=${status}`);
  }
}

let aiRouter: AIProviderRouter | null = null;

function getAIRouter(): AIProviderRouter {
  if (!aiRouter) {
    const providerType = (process.env.AI_PROVIDER || 'gemini') as 'gemini' | 'openai' | 'anthropic';
    let apiKey = '';
    let model: string | undefined;
    switch (providerType) {
      case 'gemini':
        apiKey = process.env.GEMINI_API_KEY || '';
        model = process.env.GEMINI_MODEL || undefined;
        break;
      case 'openai':
        apiKey = process.env.OPENAI_API_KEY || '';
        model = process.env.OPENAI_MODEL || undefined;
        break;
      case 'anthropic':
        apiKey = process.env.ANTHROPIC_API_KEY || '';
        model = process.env.ANTHROPIC_MODEL || undefined;
        break;
    }
    aiRouter = new AIProviderRouter({ type: providerType, apiKey, model });
  }
  return aiRouter;
}

jobQueue.registerProcessor('import', {
  async process(job) {
    await new ImportJobProcessor(getAIRouter()).process(job as Job<ImportJobPayload>);
  },
});

async function getUser(request: AuthenticatedRequest) {
  return resolveMemoryOsUser(request);
}

/** Active collection members may import. Invited and former members may not. */
async function verifyRelationshipOwnership(userId: string, relationshipId: string) {
  const { rel } = await assertCollectionAccess(userId, relationshipId);
  return rel;
}

async function verifyImportOwnership(userId: string, importId: string) {
  const imp = await db.select().from(chatImports).where(eq(chatImports.id, importId)).limit(1);
  if (imp.length === 0) throw new AppError(404, 'Import not found', 'NOT_FOUND');
  if (imp[0].userId !== userId) throw new AppError(403, 'You do not have access to this import', 'FORBIDDEN');
  return imp[0];
}

/**
 * Re-resolve participant names in PENDING memory-candidate text fields using
 * the import's current identity mapping (originalName -> displayName).
 *
 * This is a server-side, deterministic rename — the AI never invents names and
 * relationship names are never injected. Only unresolved (PENDING) candidates
 * are affected so kept/hidden decisions are preserved.
 */
async function refreshCandidateNames(importId: string): Promise<number> {
  const participants = await db
    .select()
    .from(chatParticipants)
    .where(eq(chatParticipants.importId, importId));
  if (participants.length === 0) return 0;

  const identities = participants as ParticipantIdentity[];
  const pending = await db
    .select()
    .from(memoryCandidates)
    .where(and(eq(memoryCandidates.importId, importId), eq(memoryCandidates.status, 'PENDING')));

  let refreshed = 0;
  for (const candidate of pending) {
    const title = resolveNamesInText(candidate.title, identities);
    const description = candidate.description != null ? resolveNamesInText(candidate.description, identities) : null;
    const quote = candidate.quote != null ? resolveNamesInText(candidate.quote, identities) : null;

    if (
      title !== candidate.title ||
      description !== (candidate.description ?? null) ||
      quote !== (candidate.quote ?? null)
    ) {
      await db
        .update(memoryCandidates)
        .set({ title, description, quote, updatedAt: new Date() })
        .where(eq(memoryCandidates.id, candidate.id));
      refreshed++;
    }
  }
  return refreshed;
}

export async function importRoutes(fastify: FastifyInstance) {
  fastify.post('/api/imports', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');

    const user = await getUser(request);
    
    const data = await request.file();
    if (!data) {
      throw new AppError(422, 'File is required', 'FILE_REQUIRED');
    }

    const relField = data.fields?.relationshipId as any;
    const relationshipId = typeof relField === 'object' && relField !== null && 'value' in relField ? relField.value : relField;
    if (!relationshipId) {
      throw new AppError(422, 'relationshipId is required', 'RELATIONSHIP_REQUIRED');
    }

    await verifyRelationshipOwnership(user.id, relationshipId);

    const allowedTypes = ['txt', 'zip'];
    const ext = data.filename.split('.').pop()?.toLowerCase();
    if (!ext || !allowedTypes.includes(ext)) {
      throw new AppError(422, 'Unsupported file type. Use TXT or ZIP.', 'UNSUPPORTED_FILE_TYPE');
    }

    const fileType = ext.toUpperCase();
    const buffer = await data.toBuffer();
    const storageKey = `imports/${user.id}/${crypto.randomUUID()}.${ext}`;

    const existingImport = await db.select().from(chatImports)
      .where(and(
        eq(chatImports.userId, user.id),
        eq(chatImports.relationshipId, relationshipId),
        eq(chatImports.originalFilename, data.filename),
        sql`${chatImports.status} IN ('QUEUED', 'ANALYZING', 'PARSING', 'CHUNKING', 'MERGING', 'SCORING', 'CANDIDATES_READY', 'PARTIAL')`
      ))
      .limit(1);

    if (existingImport.length > 0) {
      return reply.status(200).send({
        importId: existingImport[0].id,
        jobId: existingImport[0].id,
        status: 'QUEUED',
        duplicate: true,
      });
    }

    const importId = crypto.randomUUID();
    const jobId = crypto.randomUUID();

    console.log(`[import] IMPORT_CREATED importId=${importId} userId=${user.id} filename=${data.filename} fileType=${fileType} fileSize=${buffer.length}`);

    await db.insert(chatImports).values({
      id: importId,
      userId: user.id,
      relationshipId,
      originalFilename: data.filename,
      fileType,
      fileSize: buffer.length,
      storageKey,
      status: 'QUEUED',
      startedAt: new Date(),
    });

    await db.insert(processingJobs).values({
      id: jobId,
      userId: user.id,
      relationshipId,
      importId,
      status: 'QUEUED',
    });

    await storageProvider.upload({
      filename: data.filename,
      mimeType: data.mimetype || 'application/octet-stream',
      size: buffer.length,
      buffer,
    }, storageKey);

      await jobQueue.enqueue('import', {
        importId,
        userId: user.id,
        relationshipId,
        storageKey,
        originalFilename: data.filename,
        fileType,
        jobId,
      }, jobId);

      console.log(`[import] JOB_CREATED jobId=${jobId} importId=${importId}`);
      console.log(`[import] JOB_ENQUEUED jobId=${jobId} importId=${importId}`);
    return reply.status(201).send({
      importId,
      jobId,
      status: 'QUEUED',
    });
  });

  fastify.get('/api/imports/:id', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const imp = await verifyImportOwnership(user.id, id);

    const participants = await db.select().from(chatParticipants).where(eq(chatParticipants.importId, id));
    const messageCount = await db.select({ count: sql<number>`count(*)` }).from(chatMessages).where(eq(chatMessages.importId, id));

    return reply.send({
      ...imp,
      participants,
      messageCount: Number(messageCount[0]?.count || 0),
    });
  });

  fastify.get('/api/imports/:id/status', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const imp = await verifyImportOwnership(user.id, id);

    const jobs = await db.select().from(processingJobs).where(and(eq(processingJobs.userId, user.id), eq(processingJobs.relationshipId, imp.relationshipId))).orderBy(desc(processingJobs.createdAt));

    return reply.send({
      importId: imp.id,
      status: imp.status,
      messageCount: imp.messageCount,
      participantCount: imp.participantCount,
      startedAt: imp.startedAt,
      completedAt: imp.completedAt,
      errorCode: imp.errorCode,
      errorMessage: imp.errorMessage,
      analysisMetadata: imp.analysisMetadata || {},
      jobs,
    });
  });

  fastify.post('/api/imports/:id/retry-analysis', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const imp = await verifyImportOwnership(user.id, id);
    if (imp.status !== 'PARTIAL' && imp.status !== 'FAILED') {
      throw new AppError(409, 'Retry is only available after a partial or failed analysis', 'INVALID_STATUS');
    }
    if (!(await loadAutoSuggest(user.id))) {
      throw new AppError(409, 'Automatic memory suggestions are turned off', 'SUGGESTIONS_DISABLED');
    }
    await verifyRelationshipOwnership(user.id, imp.relationshipId);

    const jobId = crypto.randomUUID();
    await db.insert(processingJobs).values({
      id: jobId,
      userId: user.id,
      relationshipId: imp.relationshipId,
      importId: id,
      status: 'QUEUED',
    });
    await db.update(chatImports).set({
      status: 'ANALYZING',
      errorCode: null,
      errorMessage: null,
      updatedAt: new Date(),
    }).where(eq(chatImports.id, id));

    await jobQueue.enqueue('import', {
      importId: id,
      userId: user.id,
      relationshipId: imp.relationshipId,
      storageKey: imp.storageKey || '',
      originalFilename: imp.originalFilename,
      fileType: imp.fileType,
      jobId,
      retryAnalysisOnly: true,
    }, jobId);

    return reply.send({ importId: id, jobId, status: 'ANALYZING' });
  });

  // IDENTITY: list the import-scoped participant identity mapping.
  // Ownership is derived from Clerk (import.user_id), never from a client-supplied userId.
  fastify.get('/api/imports/:id/participants', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    await verifyImportOwnership(user.id, id);

    const participants = await db
      .select()
      .from(chatParticipants)
      .where(eq(chatParticipants.importId, id))
      .orderBy(chatParticipants.createdAt);

    return reply.send({ data: participants, meta: { total: participants.length } });
  });

  // IDENTITY: confirm/rename a single participant, or mark "this is me".
  // Updates are strictly scoped to the import (import_id) and the owning user.
  fastify.patch('/api/imports/:id/participants/:participantId', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id, participantId } = request.params as { id: string; participantId: string };
    await verifyImportOwnership(user.id, id);

    const existing = await db
      .select()
      .from(chatParticipants)
      .where(and(eq(chatParticipants.importId, id), eq(chatParticipants.id, participantId)))
      .limit(1);
    if (existing.length === 0) {
      throw new AppError(404, 'Participant not found', 'NOT_FOUND');
    }

    const body = request.body as { displayName?: string; isCurrentUser?: boolean; isSelected?: boolean };
    const updates: Record<string, any> = { updatedAt: new Date() };
    let resolvedDisplayName: string | undefined;

    if (body.displayName !== undefined) {
      const trimmed = body.displayName.trim();
      if (trimmed.length === 0) {
        throw new AppError(422, 'displayName cannot be empty', 'VALIDATION_ERROR');
      }
      if (trimmed.length > 255) {
        throw new AppError(422, 'displayName is too long', 'VALIDATION_ERROR');
      }
      resolvedDisplayName = trimmed;
      updates.displayName = trimmed;
    }

    if (body.isCurrentUser === true) {
      // For 2-person chats only one participant can be "me". Enforce single-ownership
      // within this import. (Group chats treat isCurrentUser as informational.)
      await db
        .update(chatParticipants)
        .set({ isCurrentUser: false, updatedAt: new Date() })
        .where(eq(chatParticipants.importId, id));
    }
    updates.isCurrentUser = body.isCurrentUser === true;
    updates.isSelected = body.isSelected === undefined ? existing[0].isSelected : body.isSelected;

    const [updated] = await db
      .update(chatParticipants)
      .set(updates)
      .where(and(eq(chatParticipants.importId, id), eq(chatParticipants.id, participantId)))
      .returning();

    if (resolvedDisplayName !== undefined) {
      // Propagate the rename across already-generated content (candidates) using the
      // import's mapping. Memories/Stories/Wrapped are immutable snapshots and are
      // NOT retroactively renamed; only PENDING candidates reflect the change.
      await refreshCandidateNames(id);
    }

    return reply.send(updated);
  });

  // IDENTITY: apply the current participant identity mapping to PENDING memory
  // candidates (re-resolves originalName -> displayName in title/description/quote).
  // Does NOT touch HIDDEN/KEPT candidates or any generated story/wrapped/studio asset.
  fastify.post('/api/imports/:id/refresh-names', async (request: AuthenticatedRequest, reply) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    await verifyImportOwnership(user.id, id);

    const count = await refreshCandidateNames(id);
    return reply.send({ refreshed: count });
  });
}

function createDrizzleImportJobStore(): ImportJobStore {
  return {
    async listResumableJobs() {
      const rows = await db.select().from(processingJobs).where(inArray(processingJobs.status, [...RESUMABLE_JOB_STATUSES]));
      return rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        relationshipId: row.relationshipId,
        importId: row.importId,
        status: row.status,
        startedAt: row.startedAt,
        createdAt: row.createdAt,
        errorLog: row.errorLog,
      }));
    },
    async getImport(importId: string) {
      const rows = await db.select().from(chatImports).where(eq(chatImports.id, importId)).limit(1);
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        id: row.id,
        userId: row.userId,
        relationshipId: row.relationshipId,
        status: row.status,
        storageKey: row.storageKey,
        originalFilename: row.originalFilename,
        fileType: row.fileType,
      };
    },
    async collectionAccess(userId: string, relationshipId: string) {
      try {
        await assertCollectionAccess(userId, relationshipId);
        return 'ok';
      } catch (err) {
        if (err instanceof AppError && err.statusCode === 404) return 'missing';
        if (err instanceof AppError && err.statusCode === 403) return 'forbidden';
        throw err;
      }
    },
    async claimJob(id, expectedStatus, expectedStartedAt, recoveryAttempt) {
      const updates: { status: string; startedAt: Date; errorLog?: string } = {
        status: 'PROCESSING',
        startedAt: new Date(),
      };
      if (recoveryAttempt !== null) {
        updates.errorLog = `recovery_attempt=${recoveryAttempt}`;
      }
      const startedAtMatch = expectedStartedAt
        ? eq(processingJobs.startedAt, expectedStartedAt)
        : isNull(processingJobs.startedAt);
      const claimed = await db.update(processingJobs).set(updates).where(and(
        eq(processingJobs.id, id),
        eq(processingJobs.status, expectedStatus),
        startedAtMatch,
      )).returning({ id: processingJobs.id });
      return claimed.length > 0;
    },
    async markJob(id, status, error) {
      const updates: { status: string; errorLog?: string; completedAt?: Date } = { status };
      if (error !== undefined) updates.errorLog = error;
      if (status === 'COMPLETED' || status === 'FAILED') updates.completedAt = new Date();
      await db.update(processingJobs).set(updates).where(eq(processingJobs.id, id));
    },
    async markImportFailed(importId, errorCode, errorMessage) {
      await db.update(chatImports).set({
        status: 'FAILED',
        errorCode,
        errorMessage,
        updatedAt: new Date(),
      }).where(and(
        eq(chatImports.id, importId),
        inArray(chatImports.status, [...IN_PROGRESS_IMPORT_STATUSES]),
      ));
    },
  };
}

export async function startWorker(): Promise<void> {
  console.log('[worker] Starting import worker...');
  const report = await recoverImportJobs(jobQueue, createDrizzleImportJobStore());
  console.log(`[worker] Recovery resumed=${report.resumed.length} failed=${report.failed.length} completed=${report.completed.length} skipped=${report.skipped.length}`);
  await jobQueue.start();
  console.log('[worker] Worker started and listening for jobs.');
}



