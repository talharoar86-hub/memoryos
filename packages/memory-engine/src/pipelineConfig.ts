/**
 * Pipeline knobs for chunking and bounded AI concurrency.
 * Values are environment-driven so they can be tuned without code changes.
 */
export interface PipelineConfig {
  chunkMaxMessages: number;
  chunkOverlapMessages: number;
  chunkGapMinutes: number;
  chunkMinMessages: number;
  aiChunkConcurrency: number;
  aiChunkMaxRetries: number;
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = Number(process.env[name]);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, Math.round(raw)));
}

export function getPipelineConfig(): PipelineConfig {
  return {
    chunkMaxMessages: envInt('CHUNK_MAX_MESSAGES', 200, 20, 2000),
    chunkOverlapMessages: envInt('CHUNK_OVERLAP_MESSAGES', 12, 0, 80),
    chunkGapMinutes: envInt('CHUNK_GAP_MINUTES', 120, 5, 24 * 60),
    chunkMinMessages: envInt('CHUNK_MIN_MESSAGES', 12, 1, 200),
    aiChunkConcurrency: envInt('AI_CHUNK_CONCURRENCY', 3, 1, 8),
    aiChunkMaxRetries: envInt('AI_CHUNK_MAX_RETRIES', 3, 0, 6),
  };
}
