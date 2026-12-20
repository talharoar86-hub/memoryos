/**
 * Read-only integrity + optional real-provider benchmark.
 * Uses persisted chat_messages when present. Does not invent timings.
 *
 *   pnpm --filter @memoryos/api exec tsx scripts/benchmark-pipeline.ts
 *   BENCHMARK_FULL=1  — AI every chunk including 5000-message slices
 *   BENCHMARK_SKIP_AI=1 — chunking/SQL only
 */
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import postgres from 'postgres';
import { chunkConversation, getPipelineConfig, mapWithConcurrency } from '@memoryos/memory-engine';
import { AIProviderRouter } from '@memoryos/ai';

dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
dotenv.config({ path: path.join(__dirname, '../.env') });

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function gapCount(messages: Array<{ sentAt: Date }>, gapMs: number): number {
  let n = 0;
  for (let i = 1; i < messages.length; i++) {
    if (messages[i].sentAt.getTime() - messages[i - 1].sentAt.getTime() > gapMs) n += 1;
  }
  return n;
}

async function main() {
  const report: Record<string, unknown> = {
    startedAt: new Date().toISOString(),
    geminiKeyPresent: Boolean(process.env.GEMINI_API_KEY),
    skipAi: process.env.BENCHMARK_SKIP_AI === '1',
    fullAi: process.env.BENCHMARK_FULL === '1',
  };

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    report.error = 'DATABASE_URL missing';
    console.log(JSON.stringify(report, null, 2));
    process.exit(1);
  }

  const isSupabase = connectionString.includes('supabase.co') || connectionString.includes('pooler.supabase.com');
  const sql = postgres(connectionString, {
    max: 1,
    prepare: false,
    ...(isSupabase ? { ssl: 'require' as const } : {}),
  });

  try {
    const imports = await sql`
      SELECT id, status, message_count, original_filename, relationship_id
      FROM chat_imports
      ORDER BY COALESCE(message_count, 0) DESC
      LIMIT 20
    `;
    report.imports = imports;

    const integrity = await sql`
      SELECT
        (SELECT count(*)::int FROM chat_media) AS chat_media,
        (SELECT count(*)::int FROM chat_media WHERE message_id IS NULL) AS chat_media_unlinked,
        (SELECT count(*)::int FROM memory_media) AS memory_media,
        (SELECT count(*)::int FROM memory_media mm
          LEFT JOIN chat_media cm ON cm.id = mm.chat_media_id
          WHERE mm.chat_media_id IS NOT NULL AND cm.id IS NULL) AS orphan_memory_media,
        (SELECT count(*)::int FROM memory_messages) AS memory_messages,
        (SELECT count(*)::int FROM memory_messages mj
          LEFT JOIN chat_messages m ON m.id = mj.message_id
          WHERE m.id IS NULL) AS orphan_memory_messages,
        (SELECT count(*)::int FROM user_added_media) AS user_added_media,
        (SELECT count(*)::int FROM memory_media
          WHERE url LIKE 'http%' AND url LIKE '%X-Amz%') AS signed_url_rows
    `;
    report.databaseIntegrity = integrity[0];

    const isolation = await sql`
      SELECT count(*)::int AS cross_import_memory_media
      FROM memory_media mm
      JOIN memories mem ON mem.id = mm.memory_id
      JOIN chat_media cm ON cm.id = mm.chat_media_id
      WHERE mem.source_import_id IS NOT NULL AND cm.import_id <> mem.source_import_id
    `;
    report.crossImportMemoryMedia = isolation[0].cross_import_memory_media;

    const indexes = await sql`
      SELECT indexname, tablename
      FROM pg_indexes
      WHERE tablename IN ('chat_media','memory_media','memory_messages','user_added_media','candidate_chunk_cache')
      ORDER BY tablename, indexname
    `;
    report.indexes = indexes;

    const config = getPipelineConfig();
    report.pipelineConfig = config;

    const largest = imports[0];
    if (!largest) {
      report.chunkBenchmarks = 'NO_REAL_IMPORTS';
      report.aiBenchmark = 'SKIPPED_NO_IMPORT';
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    const allMessages = await sql`
      SELECT id, sender_name, message_text, sent_at, message_type, media_reference
      FROM chat_messages
      WHERE import_id = ${largest.id}
      ORDER BY sent_at ASC
    `;
    report.sourceImportId = largest.id;
    report.sourceMessageCount = allMessages.length;
    report.sourceFilename = largest.original_filename;

    const participants = await sql`
      SELECT id, original_name, display_name, sender_key, is_current_user, is_selected
      FROM chat_participants
      WHERE import_id = ${largest.id}
    `;
    report.participants = participants;

    const media = await sql`
      SELECT id, original_filename, media_type, message_id, storage_reference, size_bytes
      FROM chat_media
      WHERE import_id = ${largest.id}
    `;
    report.chatMedia = {
      count: media.length,
      byType: media.reduce((acc: Record<string, number>, row) => {
        acc[row.media_type] = (acc[row.media_type] || 0) + 1;
        return acc;
      }, {}),
      linkedToMessage: media.filter((m) => m.message_id).length,
      sampleStorageReferences: media.slice(0, 5).map((m) => m.storage_reference),
    };

    const storageDir = path.join(__dirname, '../../../temp/storage/media');
    const fileChecks = [];
    for (const row of media.slice(0, 8)) {
      if (!row.storage_reference) {
        fileChecks.push({ id: row.id, exists: false, reason: 'no storage_reference' });
        continue;
      }
      const full = path.join(storageDir, row.storage_reference);
      const exists = fs.existsSync(full);
      let magic: string | null = null;
      if (exists) {
        const buf = fs.readFileSync(full);
        magic = buf.subarray(0, 4).toString('hex');
      }
      fileChecks.push({ id: row.id, filename: row.original_filename, exists, magic, bytes: exists ? fs.statSync(full).size : 0 });
    }
    report.localMediaFileChecks = fileChecks;

    const sizes = [200, 500, 1000, 5000].filter((n) => allMessages.length >= n || n === Math.min(200, allMessages.length));
    const uniqueSizes = Array.from(new Set([
      ...[200, 500, 1000, 5000].filter((n) => allMessages.length >= n),
      allMessages.length,
    ])).sort((a, b) => a - b);

    const chunkBenchmarks = uniqueSizes.map((n) => {
      const slice = allMessages.slice(0, n).map((m) => ({
        id: m.id,
        senderName: m.sender_name,
        messageText: m.message_text,
        sentAt: new Date(m.sent_at),
        messageType: m.message_type,
        mediaReference: m.media_reference,
      }));
      const chunks = chunkConversation(slice, {
        maxMessagesPerChunk: config.chunkMaxMessages,
        inactivityThresholdMs: config.chunkGapMinutes * 60 * 1000,
        minMessagesPerChunk: config.chunkMinMessages,
        overlapMessages: config.chunkOverlapMessages,
      });
      const sizesArr = chunks.map((c) => c.messageCount);
      return {
        messageCount: n,
        chunkCount: chunks.length,
        minChunkSize: sizesArr.length ? Math.min(...sizesArr) : 0,
        maxChunkSize: sizesArr.length ? Math.max(...sizesArr) : 0,
        overlap: config.chunkOverlapMessages,
        gapMinutes: config.chunkGapMinutes,
        gapBoundaries: gapCount(slice, config.chunkGapMinutes * 60 * 1000),
        chunkSizes: sizesArr,
      };
    });
    report.chunkBenchmarks = chunkBenchmarks;

    if (report.skipAi || !process.env.GEMINI_API_KEY) {
      report.aiBenchmark = process.env.GEMINI_API_KEY ? 'SKIPPED_BY_FLAG' : 'SKIPPED_NO_GEMINI_API_KEY';
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    const router = new AIProviderRouter({
      type: 'gemini',
      apiKey: process.env.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || undefined,
    });

    const aiTargets = uniqueSizes.filter((n) => n <= 1000 || process.env.BENCHMARK_FULL === '1');
    const aiRuns = [];

    for (const n of aiTargets) {
      const slice = allMessages.slice(0, n).map((m) => ({
        id: m.id,
        senderName: m.sender_name,
        messageText: m.message_text,
        sentAt: new Date(m.sent_at),
        messageType: m.message_type,
        mediaReference: m.media_reference,
      }));
      const chunks = chunkConversation(slice, {
        maxMessagesPerChunk: config.chunkMaxMessages,
        inactivityThresholdMs: config.chunkGapMinutes * 60 * 1000,
        minMessagesPerChunk: config.chunkMinMessages,
        overlapMessages: config.chunkOverlapMessages,
      });

      const cache = new Map<string, unknown>();
      const runOnce = async (label: string) => {
        let inFlight = 0;
        let observedMax = 0;
        let cacheHits = 0;
        let aiCalls = 0;
        const callDurations: number[] = [];
        const callLog: Array<Record<string, unknown>> = [];
        const started = Date.now();
        await mapWithConcurrency(chunks, config.aiChunkConcurrency, async (chunk) => {
          inFlight += 1;
          observedMax = Math.max(observedMax, inFlight);
          const key = `${chunk.messages[0].id}:${chunk.messages[chunk.messages.length - 1].id}:${chunk.messageCount}`;
          if (cache.has(key)) {
            cacheHits += 1;
            inFlight -= 1;
            return;
          }
          const input = {
            messages: chunk.messages.map((m) => ({
              id: m.id,
              senderName: m.senderName,
              messageText: m.messageText || '',
              sentAt: m.sentAt,
              messageType: m.messageType,
              mediaReference: m.mediaReference || null,
            })),
            participants: participants.map((p) => ({
              displayName: p.display_name,
              originalName: p.original_name,
              senderKey: p.sender_key,
              isCurrentUser: p.is_current_user,
            })),
            analytics: { messageCount: n, activeDays: 1, longestConversation: 1, topEmoji: null, topMonth: null, favoriteHour: null },
            chunkInfo: {
              index: chunk.index,
              total: chunks.length,
              messageCount: chunk.messageCount,
              firstMessageAt: chunk.firstMessageAt.toISOString(),
              lastMessageAt: chunk.lastMessageAt.toISOString(),
              tags: chunk.tags,
            },
            targetCandidateCount: 4,
          };
          const t0 = Date.now();
          try {
            aiCalls += 1;
            const result = await router.generateStructuredMemory(input as any, 'memory-v1');
            const durationMs = Date.now() - t0;
            callDurations.push(durationMs);
            cache.set(key, result.output);
            callLog.push({
              chunkIndex: chunk.index,
              durationMs,
              inputBytes: Buffer.byteLength(JSON.stringify(input)),
              outputBytes: Buffer.byteLength(JSON.stringify(result.output || [])),
              success: true,
              candidateCount: result.output?.length || 0,
            });
          } catch (err) {
            const durationMs = Date.now() - t0;
            callDurations.push(durationMs);
            callLog.push({
              chunkIndex: chunk.index,
              durationMs,
              success: false,
              error: (err as Error).message,
            });
          }
          inFlight -= 1;
        });
        return {
          label,
          messageCount: n,
          chunkCount: chunks.length,
          aiCalls,
          cacheHits,
          observedMaxConcurrency: observedMax,
          configuredConcurrency: config.aiChunkConcurrency,
          totalMs: Date.now() - started,
          totalAiMs: callDurations.reduce((a, b) => a + b, 0),
          fastestAiMs: callDurations.length ? Math.min(...callDurations) : null,
          slowestAiMs: callDurations.length ? Math.max(...callDurations) : null,
          p50: percentile(callDurations, 50),
          p95: percentile(callDurations, 95),
          averageAiMs: callDurations.length ? Math.round(callDurations.reduce((a, b) => a + b, 0) / callDurations.length) : null,
          calls: callLog,
        };
      };

      const cold = await runOnce('cold');
      const warm = await runOnce('warm');
      aiRuns.push({
        messageCount: n,
        cold,
        warm,
        timeSavedMs: cold.totalMs - warm.totalMs,
        target40s: { pass: cold.totalMs <= 40000, measuredMs: cold.totalMs },
      });
    }

    report.aiBenchmark = aiRuns;
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
