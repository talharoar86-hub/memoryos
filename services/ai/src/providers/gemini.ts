import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { AIProvider, AIProviderError, validateMemoryAnalysis, validateMemoryCandidates, validateStoryChapters, validateWrappedEditorial, validateStoryPlan, validateChapterNarrative } from '../provider';
import type { AIProviderType, AIMetadata, MemoryAnalysisInput, MemoryAnalysisOutput, MemoryCandidateInput, MemoryCandidateOutput, StoryChapterInput, StoryChapterOutput, WrappedEditorialInput, WrappedEditorialOutput, StoryPlanInput, StoryPlanOutput, StoryChapterNarrativeInput, StoryChapterNarrativeOutput } from '../types';
import { MemoryAnalysisOutputSchema, MemoryCandidateOutputSchema, StoryChapterOutputSchema, StoryPlanOutputSchema, StoryChapterNarrativeOutputSchema } from '../types/schemas';
import { getPrompt, renderPrompt, MEMORY_ANALYSIS_PROMPTS, MEMORY_PROMPTS, STORY_PROMPTS, WRAPPED_PROMPTS } from '../prompts';
import { prependTone } from '../tone';

export class GeminiProvider implements AIProvider {
  readonly type: AIProviderType = 'gemini';
  readonly model: string;

  private client: GoogleGenAI;
  private apiKey: string;

  constructor(apiKey: string, model: string = 'gemini-3.5-flash') {
    if (!apiKey) {
      throw new AIProviderError('Gemini API key is required', 'MISSING_API_KEY', 'gemini');
    }
    this.apiKey = apiKey;
    this.model = model;
    this.client = new GoogleGenAI({ apiKey });
  }

  private modelAttempts(): string[] {
    const configured = process.env.GEMINI_FALLBACK_MODELS || 'gemini-flash-latest,gemini-3.8-flash';
    const fallbacks = configured
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item !== this.model);
    return [this.model, ...fallbacks];
  }

  private isTransientProviderError(error: Error | undefined): boolean {
    const message = error?.message || '';
    return /429|500|502|503|504|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|quota/i.test(message);
  }

  /**
   * Try the configured model once. When Google reports overload or quota,
   * continue with the fallback models instead of failing the whole import.
   */
  private async callWithRetry<T>(fn: (model: string) => Promise<T>): Promise<T> {
    const models = this.modelAttempts();
    let lastError: Error | undefined;
    for (let index = 0; index < models.length; index++) {
      const model = models[index];
      try {
        return await fn(model);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const canTryNext = this.isTransientProviderError(lastError) && index < models.length - 1;
        if (!canTryNext) {
          throw lastError;
        }
        console.warn(`[gemini] ${model} unavailable, trying the next model`);
      }
    }
    throw lastError;
  }

  async generateStructuredMemory(input: MemoryCandidateInput, promptVersion = 'memory-v1'): Promise<{ output: MemoryCandidateOutput[]; metadata: AIMetadata }> {
    try {
      const promptTemplate = getPrompt(promptVersion, MEMORY_PROMPTS);
      const chatData = JSON.stringify({
        chunk: input.chunkInfo || null,
        messages: input.messages.map((m) => ({
          id: m.id,
          sender: m.senderName,
          text: m.messageText,
          time: m.sentAt,
          type: m.messageType,
          mediaReference: m.mediaReference || null,
        })),
        participants: input.participants,
        analytics: input.analytics,
      }, null, 2);
      const availableMedia = JSON.stringify(input.availableMedia || [], null, 2);
      const prompt = prependTone(renderPrompt(promptTemplate, {
        CHAT_DATA: chatData,
        AVAILABLE_MEDIA: availableMedia,
        TARGET_COUNT: String(input.targetCandidateCount ?? 4),
      }), input.styleTone);

      let usedModel = this.model;
      const response = await this.callWithRetry(async (model) => {
        usedModel = model;
        return this.client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: (zodToJsonSchema as any)(MemoryCandidateOutputSchema as any, { $schema: 'http://json-schema.org/draft-07/schema#' }) as any,
            temperature: 0.2,
            maxOutputTokens: 8192,
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
      });

      const responseText = response.text;
      const parsed = JSON.parse(responseText || '{}');
      const memories = validateMemoryCandidates(parsed);

      return {
        output: memories,
        metadata: {
          provider: 'gemini',
          model: usedModel,
          promptVersion,
          analysisVersion: 'v1',
        },
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw new AIProviderError(`Invalid AI output: ${error.message}`, 'INVALID_OUTPUT', 'gemini', error);
      }
      const cause = error instanceof Error ? error : undefined;
      throw new AIProviderError(
        cause?.message || 'Unknown error',
        'PROVIDER_ERROR',
        'gemini',
        cause
      );
    }
  }

  async generateMemoryAnalysis(input: MemoryAnalysisInput, promptVersion = 'analysis-v1'): Promise<{ output: MemoryAnalysisOutput; metadata: AIMetadata }> {
    try {
      const prompt = prependTone(renderPrompt(getPrompt(promptVersion, MEMORY_ANALYSIS_PROMPTS), {
        MEMORY: JSON.stringify(input),
      }), input.styleTone);
      let usedModel = this.model;
      const response = await this.callWithRetry((model) => {
        usedModel = model;
        return this.client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: (zodToJsonSchema as any)(MemoryAnalysisOutputSchema as any, { $schema: 'http://json-schema.org/draft-07/schema#' }) as any,
            temperature: 0.2,
          },
        });
      });
      const output = validateMemoryAnalysis(JSON.parse(response.text || '{}'));
      return {
        output,
        metadata: {
          provider: 'gemini',
          model: usedModel,
          promptVersion,
          analysisVersion: 'v1',
        },
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw new AIProviderError(`Invalid AI output: ${error.message}`, 'INVALID_OUTPUT', 'gemini', error);
      }
      const cause = error instanceof Error ? error : undefined;
      throw new AIProviderError(cause?.message || 'Unknown error', 'PROVIDER_ERROR', 'gemini', cause);
    }
  }

  async generateStructuredStory(input: StoryChapterInput, promptVersion = 'story-v1'): Promise<{ output: StoryChapterOutput; metadata: AIMetadata }> {
    try {
      const promptTemplate = getPrompt(promptVersion, STORY_PROMPTS);
      const memoriesJson = JSON.stringify({
        memories: input.memories.map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          date: m.date,
          location: m.location,
          quotes: m.quotes,
        })),
        // Canonical, import-scoped participant display names so the AI never
        // substitutes relationship names or invents full names.
        participants: input.participants ?? [],
      }, null, 2);

      const prompt = prependTone(renderPrompt(promptTemplate, { MEMORIES: memoriesJson }), input.styleTone);

      let usedModel = this.model;
      const response = await this.callWithRetry((model) => {
        usedModel = model;
        return this.client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: (zodToJsonSchema as any)(StoryChapterOutputSchema as any, { $schema: 'http://json-schema.org/draft-07/schema#' }) as any,
            temperature: 0.3,
          },
        });
      });

      const responseText = response.text;
      const parsed = JSON.parse(responseText || '{}');
      const chapters = validateStoryChapters(parsed);

      return {
        output: chapters,
        metadata: {
          provider: 'gemini',
          model: usedModel,
          promptVersion,
          analysisVersion: 'v1',
        },
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw new AIProviderError(`Invalid AI output: ${error.message}`, 'INVALID_OUTPUT', 'gemini', error);
      }
      const cause = error instanceof Error ? error : undefined;
      throw new AIProviderError(
        cause?.message || 'Unknown error',
        'PROVIDER_ERROR',
        'gemini',
        cause
      );
    }
  }

  // Stage 1 of Story V2: plan the chapter structure (cluster + arc) from all
  // eligible memories. No prose — just titles, summaries, themes, and the exact
  // memory-id assignment per chapter.
  async generateStoryPlan(input: StoryPlanInput, promptVersion = 'story-plan-v2'): Promise<{ output: StoryPlanOutput; metadata: AIMetadata }> {
    try {
      const promptTemplate = getPrompt(promptVersion, STORY_PROMPTS);
      const memoriesJson = JSON.stringify({
        memories: input.memories
          .slice()
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
          .map((m) => ({
            id: m.id,
            title: m.title,
            // Keep the plan input compact but representative: a trimmed synopsis
            // is enough to cluster; full text is used in stage 2.
            synopsis: (m.description || '').slice(0, 600),
            date: m.date,
            location: m.location,
            quoteCount: m.quoteCount ?? 0,
          })),
        participants: input.participants ?? [],
        // SEPARATE category — human contributions, not source facts. Only SHARED
        // contributions are ever passed in (private ones are filtered upstream).
        contributions: (input.contributions ?? []).map((c) => ({
          type: c.type,
          author: c.author,
          content: c.content,
        })),
      }, null, 2);

      const prompt = prependTone(renderPrompt(promptTemplate, { MEMORIES: memoriesJson }), input.styleTone);

      let usedModel = this.model;
      const response = await this.callWithRetry((model) => {
        usedModel = model;
        return this.client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: (zodToJsonSchema as any)(StoryPlanOutputSchema as any, { $schema: 'http://json-schema.org/draft-07/schema#' }) as any,
            temperature: 0.4,
            maxOutputTokens: 16384,
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
      });

      const responseText = response.text;
      const parsed = JSON.parse(responseText || '{}');
      const plan = validateStoryPlan(parsed);

      return {
        output: plan,
        metadata: { provider: 'gemini', model: usedModel, promptVersion, analysisVersion: 'v2' },
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw new AIProviderError(`Invalid AI output: ${error.message}`, 'INVALID_OUTPUT', 'gemini', error);
      }
      const cause = error instanceof Error ? error : undefined;
      throw new AIProviderError(cause?.message || 'Unknown error', 'PROVIDER_ERROR', 'gemini', cause);
    }
  }

  // Stage 2 of Story V2: write the full multi-paragraph, source-grounded prose
  // for ONE chapter, using that chapter's real memories (full descriptions + quotes).
  async generateChapterNarrative(input: StoryChapterNarrativeInput, promptVersion = 'story-narrative-v2'): Promise<{ output: StoryChapterNarrativeOutput; metadata: AIMetadata }> {
    try {
      const assisting = Boolean(input.assist);
      const resolvedPromptVersion = assisting ? 'story-assist-v1' : promptVersion;
      const promptTemplate = getPrompt(resolvedPromptVersion, STORY_PROMPTS);
      const chapterJson = JSON.stringify({
        chapterTitle: input.chapterTitle,
        chapterSummary: input.chapterSummary || '',
        theme: input.theme || '',
        memories: input.memories
          .slice()
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
          .map((m) => ({
            id: m.id,
            title: m.title,
            description: m.description,
            date: m.date,
            location: m.location,
            quotes: m.quotes,
          })),
        participants: input.participants ?? [],
        assist: input.assist ?? null,
      }, null, 2);

      const prompt = prependTone(renderPrompt(promptTemplate, { CHAPTER: chapterJson }), input.styleTone);

      let usedModel = this.model;
      const response = await this.callWithRetry((model) => {
        usedModel = model;
        return this.client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: (zodToJsonSchema as any)(StoryChapterNarrativeOutputSchema as any, { $schema: 'http://json-schema.org/draft-07/schema#' }) as any,
            temperature: input.assist?.action === 'regenerate' ? 0.7 : input.assist ? 0.4 : 0.6,
            maxOutputTokens: 16384,
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
      });

      const responseText = response.text;
      const parsed = JSON.parse(responseText || '{}');
      const narrative = validateChapterNarrative(parsed);

      return {
        output: narrative,
        metadata: { provider: 'gemini', model: usedModel, promptVersion: resolvedPromptVersion, analysisVersion: 'v2' },
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw new AIProviderError(`Invalid AI output: ${error.message}`, 'INVALID_OUTPUT', 'gemini', error);
      }
      const cause = error instanceof Error ? error : undefined;
      throw new AIProviderError(cause?.message || 'Unknown error', 'PROVIDER_ERROR', 'gemini', cause);
    }
  }

  async generateStructuredWrapped(input: WrappedEditorialInput, promptVersion = 'wrapped-v1'): Promise<{ output: WrappedEditorialOutput; metadata: AIMetadata }> {
    try {
      const promptTemplate = getPrompt(promptVersion, WRAPPED_PROMPTS);
      const analyticsJson = JSON.stringify(
        { analytics: input.analytics, participants: input.participants ?? [] },
        null, 2
      );
      const prompt = prependTone(renderPrompt(promptTemplate, { ANALYTICS: analyticsJson }), input.styleTone);
      const responseSchema = z.object({
        slides: z.array(z.object({
          title: z.string().min(1).max(255),
          description: z.string(),
          type: z.string(),
        })).min(1),
      });

      let usedModel = this.model;
      const response = await this.callWithRetry((model) => {
        usedModel = model;
        return this.client.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: (zodToJsonSchema as any)(responseSchema, { $schema: 'http://json-schema.org/draft-07/schema#' }) as any,
            temperature: 0.4,
            maxOutputTokens: 4096,
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
      });

      const responseText = response.text;
      const parsed = responseSchema.parse(JSON.parse(responseText || '{}'));
      const slides = validateWrappedEditorial({
        slides: parsed.slides.map((slide) => ({ ...slide, stats: {} })),
      });

      return {
        output: slides,
        metadata: {
          provider: 'gemini',
          model: usedModel,
          promptVersion,
          analysisVersion: 'v1',
        },
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw new AIProviderError(`Invalid AI output: ${error.message}`, 'INVALID_OUTPUT', 'gemini', error);
      }
      const cause = error instanceof Error ? error : undefined;
      throw new AIProviderError(
        cause?.message || 'Unknown error',
        'PROVIDER_ERROR',
        'gemini',
        cause
      );
    }
  }
}
