import { eq, desc, sql, and, inArray, or, ne } from 'drizzle-orm';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { memories, stories, chapters, chatImports, chatParticipants, memoryMedia, userAddedMedia, memoryPerspectives } from '@memoryos/database/src/schema';
import { Memory } from '@memoryos/types';
import { AIProviderRouter, type StoryPlanInput, type StoryPlanOutput, type StoryChapterNarrativeInput, type AIMetadata } from '@memoryos/ai';
import { buildParticipantSnapshot, resolveNamesInText, resolveSenderName, type ParticipantIdentity } from './identity';
import { notDeletedMemorySql } from './memoryExperience';
import { loadGenerationTone } from './generationTone';

async function verifyRelationshipOwnership(userId: string, relationshipId: string) {
  const { assertCollectionAccess } = await import('./collaboration');
  const { rel } = await assertCollectionAccess(userId, relationshipId);
  return rel;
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

type PlannedChapter = {
  title: string;
  summary: string | null;
  theme: string | null;
  memoryIds: string[];
  orderIndex: number;
};

function chronologicalChapters(memories: Array<{ id: string; title: string; date: string | Date }>): PlannedChapter[] {
  const sorted = [...memories].sort((a, b) => {
    const left = new Date(a.date).getTime();
    const right = new Date(b.date).getTime();
    if (Number.isNaN(left) && Number.isNaN(right)) return 0;
    if (Number.isNaN(left)) return 1;
    if (Number.isNaN(right)) return -1;
    return left - right;
  });
  if (sorted.length === 0) return [];
  const count = sorted.length <= 2 ? 1 : sorted.length <= 6 ? Math.min(3, sorted.length) : Math.min(6, Math.ceil(sorted.length / 4));
  const size = Math.ceil(sorted.length / count);
  const chapters: PlannedChapter[] = [];
  for (let index = 0; index < count; index += 1) {
    const slice = sorted.slice(index * size, (index + 1) * size);
    if (slice.length === 0) continue;
    chapters.push({
      title: (slice[0].title || '').trim().slice(0, 255) || `Moments ${chapters.length + 1}`,
      summary: null,
      theme: null,
      memoryIds: slice.map((memory) => memory.id),
      orderIndex: chapters.length,
    });
  }
  return chapters;
}

function resolvePlanMemoryIds(rawIds: string[], refToId: Map<string, string>, realIds: Set<string>): string[] {
  const resolved: string[] = [];
  for (const raw of rawIds) {
    const token = String(raw || '').trim();
    if (!token) continue;
    const direct = refToId.get(token) || refToId.get(token.toLowerCase());
    if (direct) {
      resolved.push(direct);
      continue;
    }
    const match = token.match(/m\d+/i);
    if (match) {
      const fromRef = refToId.get(match[0].toLowerCase());
      if (fromRef) resolved.push(fromRef);
      continue;
    }
    if (realIds.has(token)) resolved.push(token);
  }
  return Array.from(new Set(resolved));
}

function mapDbMemoryToType(m: any): Memory {
  return {
    id: m.id,
    ownerId: m.ownerId,
    relationshipId: m.relationshipId,
    source: m.source,
    title: m.title,
    description: m.description,
    date: new Date(m.date),
    location: m.location,
    tags: m.tags,
    quotes: m.quotes,
    metadata: m.metadata,
    visibility: m.visibility,
    createdAt: new Date(m.createdAt),
    updatedAt: new Date(m.updatedAt),
  };
}


export function getStoryAIRouter() {
  return getAIRouter();
}

export async function generateStoryForUser(
  user: { id: string },
  body: Record<string, any>,
  log: { error: (...args: any[]) => void } = console,
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
    const { relationshipId, title, sourceImportId } = body;
    const asDraft = body.asDraft === true;
    const requestedLineage = typeof body.lineageId === 'string' && body.lineageId ? String(body.lineageId) : null;

    if (!relationshipId) {
      throw new AppError(422, 'relationshipId is required', 'VALIDATION_ERROR');
    }

    await verifyRelationshipOwnership(user.id, relationshipId);

    // ------------------------------------------------------------------
    // Story source resolution.
    //
    // sourceImportId PRESENT  -> import-scoped story (legacy/back-compat):
    //   only AI memories kept from that single import, deduped by title.
    //
    // sourceImportId ABSENT   -> COLLECTION-LEVEL story (new default from a
    //   collection): all eligible memories in the relationship/collection
    //   (imported AI + manual + member), scoped strictly by relationshipId.
    //   Regeneration ALWAYS creates a new version and never overwrites/dedups
    //   a previous generation.
    // ------------------------------------------------------------------
    const isImportScoped = !!sourceImportId;

    if (isImportScoped && !asDraft) {
      const importRow = await db.select().from(chatImports).where(eq(chatImports.id, sourceImportId)).limit(1);
      if (importRow.length === 0) {
        throw new AppError(404, 'Collection not found', 'NOT_FOUND');
      }
      if (importRow[0].userId !== user.id || importRow[0].relationshipId !== relationshipId) {
        throw new AppError(403, 'You do not have access to this collection', 'FORBIDDEN');
      }
    }

    // Eligible memories. Every memory MUST pass memory.relationshipId === collectionId.
    const memoryFilters = [eq(memories.relationshipId, relationshipId), notDeletedMemorySql];
    if (isImportScoped) {
      // Import-scoped: only AI memories from the selected import.
      memoryFilters.push(eq(memories.source, 'AI'));
      memoryFilters.push(eq(memories.sourceImportId, sourceImportId));
    } else {
      // Collection-level: include imported + manual + member memories, but never
      // leak another member's PRIVATE memory (owner can still use their own).
      memoryFilters.push(
        or(ne(memories.visibility, 'PRIVATE'), eq(memories.ownerId, user.id))!
      );
    }

    const keptMemories = await db.select().from(memories).where(and(...memoryFilters));

    if (keptMemories.length === 0) {
      throw new AppError(422, 'No eligible memories available to generate a story', 'NO_MEMORIES');
    }

    // Load the participant identity mapping. For an import-scoped story this is
    // the import's participants; for a collection-level story we aggregate the
    // participants across every import in the relationship. Story generation MUST
    // resolve names through this mapping (never relationship names) and MUST store
    // an immutable snapshot so later renames cannot mutate the generated story.
    let identities: ParticipantIdentity[];
    let participantSnapshot;
    if (isImportScoped) {
      const participants = await db
        .select()
        .from(chatParticipants)
        .where(eq(chatParticipants.importId, sourceImportId));
      identities = participants as ParticipantIdentity[];
      participantSnapshot = buildParticipantSnapshot({ importId: sourceImportId }, identities);
    } else {
      const relImports = await db
        .select({ id: chatImports.id })
        .from(chatImports)
        .where(eq(chatImports.relationshipId, relationshipId));
      const relImportIds = relImports.map((r) => r.id);
      const participants = relImportIds.length > 0
        ? await db.select().from(chatParticipants).where(inArray(chatParticipants.importId, relImportIds))
        : [];
      identities = participants as ParticipantIdentity[];
      participantSnapshot = buildParticipantSnapshot({ relationshipId }, identities);
    }

    // If a participant focus is selected (group subset), carry that into context;
    // otherwise the whole set is context.
    const selectedFocus = identities.filter((p) => p.isSelected);

    const storyTitle = title || (isImportScoped ? `Story of ${keptMemories.length} memories` : 'Our Story');

    // Dedup ONLY for import-scoped stories. Collection-level regeneration always
    // produces a new version so previous generations are preserved.
    if (isImportScoped) {
      const existingStory = await db.select().from(stories).where(and(
        eq(stories.relationshipId, relationshipId),
        eq(stories.sourceImportId, sourceImportId),
        eq(stories.title, storyTitle)
      )).orderBy(desc(stories.createdAt)).limit(1);

      if (existingStory.length > 0) {
        const existingChapters = await db.select().from(chapters)
          .where(eq(chapters.storyId, existingStory[0].id))
          .orderBy(chapters.orderIndex);
        return {
          statusCode: 200,
          payload: {
            ...existingStory[0],
            chapters: existingChapters.length,
            aiMetadata: { provider: 'cache', promptVersion: 'existing' },
          },
        };
      }
    }

    const memoryTypes = keptMemories.map(mapDbMemoryToType);

    // Resolve full, name-corrected memory content ONCE. Every memory keeps its
    // real title, full narrative/body, date, location and quotes — never titles only.
    const resolvedMemories = memoryTypes.map(m => ({
      id: m.id,
      title: resolveNamesInText(m.title, identities),
      description: resolveNamesInText(m.description || '', identities),
      date: m.date,
      location: m.location?.name || undefined,
      quotes: (Array.isArray(m.quotes) ? m.quotes : []).map((q: any) => ({
        text: typeof q === 'string' ? q : resolveNamesInText(q?.text || '', identities),
        speaker: typeof q === 'string' ? '' : (resolveNamesInText(q?.speaker || '', identities) || resolveSenderName(q?.speaker || '', identities) || ''),
      })),
    }));
    const memoryById = new Map(resolvedMemories.map(m => [m.id, m]));

    // The AI reliably echoes SHORT reference codes (m1, m2, ...) but frequently
    // drops raw UUIDs (the prior single-pass generation returned EMPTY memoryIds
    // for every chapter, destroying traceability). So we hand the planner stable
    // short refs and translate them back to real memory ids server-side.
    const refList = resolvedMemories.map((m, i) => ({ ref: `m${i + 1}`, mem: m }));
    const refToId = new Map<string, string>();
    for (const item of refList) {
      refToId.set(item.ref, item.mem.id);
      refToId.set(item.ref.toLowerCase(), item.mem.id);
    }
    const realMemoryIds = new Set(resolvedMemories.map((memory) => memory.id));

    const participantContext = selectedFocus.map(p => ({
      displayName: p.displayName,
      originalName: p.originalName,
      senderKey: p.senderKey,
      isCurrentUser: p.isCurrentUser,
    }));

    // Pre-load real media + perspectives for ALL eligible memories so we can
    // attach accurate, collection-scoped traceability to each chapter. These are
    // never fabricated and never cross-collection (they hang off these memories).
    const allMemoryIds = resolvedMemories.map(m => m.id);
    const importedMediaRows = allMemoryIds.length
      ? await db.select({ id: memoryMedia.id, memoryId: memoryMedia.memoryId }).from(memoryMedia).where(inArray(memoryMedia.memoryId, allMemoryIds))
      : [];
    const addedMediaRows = allMemoryIds.length
      ? await db.select().from(userAddedMedia).where(inArray(userAddedMedia.memoryId, allMemoryIds))
      : [];
    const perspectiveRows = allMemoryIds.length
      ? await db.select().from(memoryPerspectives).where(and(inArray(memoryPerspectives.memoryId, allMemoryIds), eq(memoryPerspectives.status, 'ACTIVE')))
      : [];
    // Private perspectives are per-user; do not bake them into shared chapter metadata.
    const privatePerspectiveIds = new Set(perspectiveRows.filter(p => p.visibility === 'PRIVATE').map(p => p.id));
    const mediaByMemory = new Map<string, string[]>();
    for (const row of importedMediaRows) {
      const list = mediaByMemory.get(row.memoryId) || [];
      list.push(row.id);
      mediaByMemory.set(row.memoryId, list);
    }
    for (const row of addedMediaRows) {
      // Skip user media tied to a PRIVATE perspective (per-viewer only).
      if (row.perspectiveId && privatePerspectiveIds.has(row.perspectiveId)) continue;
      const list = mediaByMemory.get(row.memoryId) || [];
      list.push(row.id);
      mediaByMemory.set(row.memoryId, list);
    }
    const sharedPerspectiveByMemory = new Map<string, string[]>();
    for (const row of perspectiveRows) {
      if (row.visibility !== 'SHARED') continue;
      const list = sharedPerspectiveByMemory.get(row.memoryId) || [];
      list.push(row.id);
      sharedPerspectiveByMemory.set(row.memoryId, list);
    }

    const aiRouter = getAIRouter();

    // Story Contributions from the most recent prior version in this scope feed
    // regeneration as a SEPARATE, clearly-labeled category. Only SHARED
    // contributions are gathered — PRIVATE ones are never sent to the AI, so
    // private content can never leak into the shared narrative.
    let sharedContributions: Array<{ type: 'TEXT' | 'NOTE'; content: string; author: string }> = [];
    try {
      const priorStory = await db.select({ id: stories.id }).from(stories).where(
        isImportScoped
          ? and(eq(stories.relationshipId, relationshipId), eq(stories.sourceImportId, sourceImportId))
          : and(eq(stories.relationshipId, relationshipId), sql`${stories.sourceImportId} IS NULL`)
      ).orderBy(desc(stories.createdAt)).limit(1);
      if (priorStory.length) {
        const { getSharedContributionsForRegeneration } = await import('./storyContributions');
        const contrib = await getSharedContributionsForRegeneration(priorStory[0].id);
        sharedContributions = contrib.map((c) => ({ type: c.type, content: c.content, author: c.author }));
      }
    } catch {
      // Contributions are optional enrichment; never block generation on them.
    }

    // ------------------------------------------------------------------
    // STAGE 1 — PLAN. Cluster eligible memories into a chronological/thematic
    // chapter arc (not one chapter per memory). If the model plan is unusable,
    // chapters are built from the saved memories instead of failing the request.
    // ------------------------------------------------------------------
    const styleTone = await loadGenerationTone(user.id, relationshipId, true);
    const planInput: StoryPlanInput = {
      relationshipId,
      styleTone,
      memories: refList.map(({ ref, mem }) => ({
        id: ref, // short stable reference the model can echo reliably
        title: mem.title,
        description: mem.description,
        date: mem.date,
        location: mem.location,
        quoteCount: mem.quotes.length,
      })),
      participants: participantContext,
      contributions: sharedContributions,
    };

    let plan: StoryPlanOutput | null = null;
    let planMetadata: AIMetadata | null = null;
    try {
      const planResult = await aiRouter.generateStoryPlan(planInput);
      plan = planResult.output;
      planMetadata = planResult.metadata;
    } catch (err: any) {
      log.error({ err }, 'Story planning failed; building chapters from the saved memories');
    }

    // Sanitize the plan against real data: translate short refs back to real
    // memory ids, drop any hallucinated/foreign refs, and keep only chapters that
    // reference at least one eligible memory. This guarantees real traceability.
    let planChapters: PlannedChapter[] = (plan?.chapters || [])
      .map((ch, index) => ({
        title: ch.title || `Moments ${index + 1}`,
        summary: ch.summary || null,
        theme: ch.theme || null,
        memoryIds: resolvePlanMemoryIds(ch.memoryIds || [], refToId, realMemoryIds),
        orderIndex: typeof ch.orderIndex === 'number' ? ch.orderIndex : index,
      }))
      .filter(ch => ch.memoryIds.length > 0)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((ch, index) => ({ ...ch, orderIndex: index }));

    if (planChapters.length > 0) {
      const used = new Set(planChapters.flatMap((chapter) => chapter.memoryIds));
      const missing = resolvedMemories.map((memory) => memory.id).filter((id) => !used.has(id));
      if (missing.length > 0) {
        const last = planChapters.length - 1;
        planChapters[last] = {
          ...planChapters[last],
          memoryIds: [...planChapters[last].memoryIds, ...missing],
        };
      }
    } else {
      planChapters = chronologicalChapters(resolvedMemories.map((memory) => ({
        id: memory.id,
        title: memory.title,
        date: memory.date,
      })));
      planMetadata = null;
    }

    if (planChapters.length === 0) {
      throw new AppError(422, 'No eligible memories available to generate a story', 'NO_MEMORIES');
    }

    const resolvedTitle = title || plan?.title || storyTitle;

    // Version lineage within scope. Previous versions are never destroyed.
    const scopeStories = await db.select({
      id: stories.id,
      lineageId: stories.lineageId,
      version: stories.version,
      publication: stories.publication,
      relationshipId: stories.relationshipId,
    }).from(stories).where(
      isImportScoped
        ? and(eq(stories.relationshipId, relationshipId), eq(stories.sourceImportId, sourceImportId))
        : and(eq(stories.relationshipId, relationshipId), sql`${stories.sourceImportId} IS NULL`)
    );
    if (requestedLineage) {
      const anyLineage = await db.select({ relationshipId: stories.relationshipId }).from(stories).where(eq(stories.lineageId, requestedLineage)).limit(1);
      if (anyLineage.length && anyLineage[0].relationshipId !== relationshipId) {
        throw new AppError(403, 'You do not have access to this story', 'FORBIDDEN');
      }
    }
    const lineageId = requestedLineage || scopeStories.find((row) => row.lineageId)?.lineageId || crypto.randomUUID();
    const remaining = scopeStories.filter((row) => !(asDraft && row.publication === 'DRAFT'));
    const nextVersion = remaining.reduce((max, row) => Math.max(max, row.version || 0), 0) + 1;

    // Persist the story as GENERATING first, so a crash mid-generation leaves an
    // honest state (never a fake READY story).
    const storyId = crypto.randomUUID();
    await db.insert(stories).values({
      id: storyId,
      relationshipId,
      userId: user.id,
      title: resolvedTitle,
      sourceImportId: sourceImportId || null,
      participantSnapshot,
      status: 'GENERATING',
      version: nextVersion,
      publication: asDraft ? 'VERSION' : 'CURRENT',
      lineageId,
      updatedAt: new Date(),
      generationMetadata: {
        sourceMemoryIds: allMemoryIds,
        sourceMemoryCount: allMemoryIds.length,
        plan: planMetadata,
        chapterCount: planChapters.length,
      },
    });

    // ------------------------------------------------------------------
    // STAGE 2 — NARRATIVE. For each chapter, write multi-paragraph, fully
    // source-grounded prose from that chapter's real memories. Per-chapter
    // failures degrade to a PARTIAL story (never a fabricated full story).
    // ------------------------------------------------------------------
    const failedChapters: number[] = [];
    let narrativeMetadata: AIMetadata | null = null;

    for (const planned of planChapters) {
      const chapterMemories = planned.memoryIds
        .map(id => memoryById.get(id))
        .filter((m): m is NonNullable<typeof m> => !!m);

      const chapterMediaIds = Array.from(new Set(planned.memoryIds.flatMap(id => mediaByMemory.get(id) || [])));
      const chapterPerspectiveIds = Array.from(new Set(planned.memoryIds.flatMap(id => sharedPerspectiveByMemory.get(id) || [])));

      let summary = planned.summary;
      let narrative = '';
      try {
        const narrativeInput: StoryChapterNarrativeInput = {
          chapterTitle: planned.title,
          chapterSummary: planned.summary || undefined,
          theme: planned.theme || undefined,
          memories: chapterMemories,
          participants: participantContext,
          styleTone,
        };
        const narrativeResult = await aiRouter.generateChapterNarrative(narrativeInput);
        narrativeMetadata = narrativeResult.metadata;
        narrative = (narrativeResult.output.narrative || '').trim();
        if (narrativeResult.output.summary) summary = narrativeResult.output.summary;
      } catch (err) {
        // Honest fallback: stitch the chapter's real memory descriptions so the
        // chapter is still source-grounded and readable, and flag PARTIAL.
        failedChapters.push(planned.orderIndex);
        narrative = chapterMemories
          .map(m => (m.description || '').trim())
          .filter(Boolean)
          .join('\n\n');
      }

      await db.insert(chapters).values({
        storyId,
        title: planned.title,
        summary: summary || null,
        narrative: narrative || null,
        description: summary || (narrative ? narrative.slice(0, 280) : ''),
        memoryIds: planned.memoryIds,
        mediaIds: chapterMediaIds,
        perspectiveIds: chapterPerspectiveIds,
        orderIndex: planned.orderIndex,
      });
    }

    const finalStatus = failedChapters.length === 0 ? 'READY' : 'PARTIAL';
    await db.update(stories).set({
      status: finalStatus,
      generationMetadata: {
        sourceMemoryIds: allMemoryIds,
        sourceMemoryCount: allMemoryIds.length,
        plan: planMetadata,
        narrative: narrativeMetadata,
        chapterCount: planChapters.length,
        failedChapterIndexes: failedChapters,
      },
    }).where(eq(stories.id, storyId));

    if (asDraft) {
      await db.transaction(async (tx) => {
        await tx.delete(stories).where(and(
          eq(stories.lineageId, lineageId),
          eq(stories.publication, 'DRAFT'),
          ne(stories.id, storyId),
        ));
        await tx.update(stories).set({ publication: 'DRAFT', updatedAt: new Date() }).where(eq(stories.id, storyId));
      });
    } else {
      await db.update(stories).set({ publication: 'VERSION', updatedAt: new Date() }).where(and(
        eq(stories.lineageId, lineageId),
        eq(stories.publication, 'CURRENT'),
        ne(stories.id, storyId),
      ));
    }

    const { emitCollaborationEvent } = await import('./collaboration');
    await emitCollaborationEvent({
      collectionId: relationshipId,
      actorUserId: user.id,
      eventType: 'STORY_CREATED',
      entityType: 'STORY',
      entityId: storyId,
    });

    return {
      statusCode: 201,
      payload: {
        id: storyId,
        title: resolvedTitle,
        relationshipId,
        sourceImportId: sourceImportId || null,
        status: finalStatus,
        version: nextVersion,
        publication: asDraft ? 'DRAFT' : 'CURRENT',
        lineageId,
        chapters: planChapters.length,
        aiMetadata: narrativeMetadata || planMetadata,
      },
    };
}
