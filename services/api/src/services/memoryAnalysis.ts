import { eq } from 'drizzle-orm';
import { AIProviderRouter, type MemoryAnalysisOutput } from '@memoryos/ai';
import { chatMessages, memories, memoryMessages } from '@memoryos/database/src/schema';
import { loadGenerationTone } from './generationTone';
import { db } from '../lib/db';
import { asRecord } from './memoryExperience';
import { presentAiAnalysis, storedAnalysisDocument } from './memoryDetailContract';

const PROMPT_VERSION = 'analysis-v1';

type MemoryRow = typeof memories.$inferSelect;

function analysisRouter(): AIProviderRouter {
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
    default: {
      const unreachable: never = providerType;
      return unreachable;
    }
  }
  return new AIProviderRouter({ type: providerType, apiKey, model });
}

async function writeAnalysis(memoryId: string, metadata: unknown, document: Record<string, unknown>) {
  const next = { ...asRecord(metadata), aiAnalysis: document };
  await db.update(memories).set({ metadata: next, updatedAt: new Date() }).where(eq(memories.id, memoryId));
}

async function analysisInput(memory: MemoryRow) {
  const linked = await db.select({
    senderName: chatMessages.senderName,
    text: chatMessages.messageText,
  }).from(memoryMessages)
    .innerJoin(chatMessages, eq(chatMessages.id, memoryMessages.messageId))
    .where(eq(memoryMessages.memoryId, memory.id))
    .limit(8);
  const snapshot = asRecord(asRecord(memory.metadata).participantSnapshot);
  const names = Array.isArray(snapshot.participants)
    ? snapshot.participants.flatMap((person) => {
      const name = asRecord(person).displayName;
      return typeof name === 'string' && name.trim() ? [name.trim()] : [];
    }).slice(0, 8)
    : [];
  return {
    title: memory.title,
    description: memory.description,
    date: memory.date ? memory.date.toISOString() : null,
    place: typeof memory.location === 'string' ? memory.location : null,
    people: names,
    messages: linked.flatMap((message) => {
      const text = message.text?.trim();
      return text ? [{ senderName: message.senderName, text: text.slice(0, 180) }] : [];
    }),
    styleTone: await loadGenerationTone(memory.ownerId, memory.relationshipId, false),
  };
}

export async function enqueueMemoryAnalysis(memory: MemoryRow) {
  await writeAnalysis(memory.id, memory.metadata, storedAnalysisDocument({ status: 'queued' }));
  setTimeout(() => {
    void processMemoryAnalysis(memory.id);
  }, 0);
  return presentAiAnalysis({ aiAnalysis: storedAnalysisDocument({ status: 'queued' }) });
}

async function processMemoryAnalysis(memoryId: string) {
  const rows = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  const memory = rows[0];
  if (!memory || memory.deletedAt) return;
  try {
    const router = analysisRouter();
    const result = await router.generateMemoryAnalysis(await analysisInput(memory), PROMPT_VERSION);
    const output: MemoryAnalysisOutput = result.output;
    await writeAnalysis(memory.id, memory.metadata, storedAnalysisDocument({
      status: 'ready',
      output,
      model: result.metadata.model,
      modelVersion: result.metadata.analysisVersion,
      promptVersion: result.metadata.promptVersion,
      generatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'ANALYSIS_FAILED';
    const current = (await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1))[0];
    if (!current) return;
    await writeAnalysis(current.id, current.metadata, storedAnalysisDocument({
      status: 'failed',
      errorCode: code,
      generatedAt: new Date().toISOString(),
    }));
  }
}
