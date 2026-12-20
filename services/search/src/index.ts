import { Memory } from '@memoryos/types';

/**
 * @memoryos/search
 * 
 * Search Client Abstraction Service.
 * Provides a unified search interface for keyword-based and semantic search
 * across memories. In production, this connects to Elasticsearch, Typesense,
 * or a vector database for semantic search (MVP 4).
 */

export interface SearchQuery {
  text: string;
  relationshipId?: string;
  tags?: string[];
  dateFrom?: Date;
  dateTo?: Date;
  source?: 'AI' | 'MANUAL';
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  memory: Memory;
  score: number;
  highlights: string[];
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  took: number; // milliseconds
}

/**
 * In-memory keyword search implementation for development.
 * Production implementation would delegate to a proper search engine.
 */
export function searchMemories(
  memories: Memory[],
  query: SearchQuery
): SearchResponse {
  const startTime = Date.now();
  const searchText = query.text.toLowerCase();

  let filtered = memories;

  // Filter by relationship
  if (query.relationshipId) {
    filtered = filtered.filter((m) => m.relationshipId === query.relationshipId);
  }

  // Filter by source
  if (query.source) {
    filtered = filtered.filter((m) => m.source === query.source);
  }

  // Filter by date range
  if (query.dateFrom) {
    const from = new Date(query.dateFrom).getTime();
    filtered = filtered.filter((m) => new Date(m.date).getTime() >= from);
  }
  if (query.dateTo) {
    const to = new Date(query.dateTo).getTime();
    filtered = filtered.filter((m) => new Date(m.date).getTime() <= to);
  }

  // Filter by tags
  if (query.tags && query.tags.length > 0) {
    const queryTags = query.tags.map((t) => t.toLowerCase());
    filtered = filtered.filter((m) =>
      m.tags.some((tag) => queryTags.includes(tag.toLowerCase()))
    );
  }

  // Score and rank by keyword relevance
  const scored: SearchResult[] = filtered
    .map((memory) => {
      const { score, highlights } = calculateRelevanceScore(memory, searchText);
      return { memory, score, highlights };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  // Apply pagination
  const offset = query.offset ?? 0;
  const limit = query.limit ?? 20;
  const paginated = scored.slice(offset, offset + limit);

  return {
    results: paginated,
    total: scored.length,
    took: Date.now() - startTime,
  };
}

/**
 * Calculates a simple relevance score for keyword matching.
 */
function calculateRelevanceScore(
  memory: Memory,
  searchText: string
): { score: number; highlights: string[] } {
  let score = 0;
  const highlights: string[] = [];

  // Title match (highest weight)
  if (memory.title.toLowerCase().includes(searchText)) {
    score += 10;
    highlights.push(memory.title);
  }

  // Description match
  if (memory.description?.toLowerCase().includes(searchText)) {
    score += 5;
    highlights.push(memory.description);
  }

  // Tag match
  for (const tag of memory.tags) {
    if (tag.toLowerCase().includes(searchText)) {
      score += 3;
      highlights.push(`#${tag}`);
    }
  }

  // Quote match
  for (const quote of memory.quotes) {
    if (quote.text.toLowerCase().includes(searchText)) {
      score += 4;
      highlights.push(`"${quote.text}"`);
    }
  }

  // Location match
  if (memory.location?.name.toLowerCase().includes(searchText)) {
    score += 3;
    highlights.push(memory.location.name);
  }

  return { score, highlights };
}

/**
 * Builds an autocomplete suggestion list based on existing memory data.
 */
export function getAutocompleteSuggestions(
  memories: Memory[],
  query: string,
  limit: number = 5
): string[] {
  const suggestions = new Set<string>();
  const q = query.toLowerCase();

  for (const mem of memories) {
    if (mem.title.toLowerCase().includes(q)) suggestions.add(mem.title);
    for (const tag of mem.tags) {
      if (tag.toLowerCase().includes(q)) suggestions.add(`#${tag}`);
    }
    if (mem.location?.name.toLowerCase().includes(q)) {
      suggestions.add(mem.location.name);
    }
    if (suggestions.size >= limit) break;
  }

  return Array.from(suggestions).slice(0, limit);
}
