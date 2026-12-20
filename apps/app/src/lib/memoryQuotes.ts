export type MemoryQuote = { text: string; speaker: string; timestamp: string };

/** Coerce stored quotes (array, single object, or string) into a list. */
export function asMemoryQuotes(quotes: unknown): MemoryQuote[] {
  if (Array.isArray(quotes)) {
    return quotes.flatMap((q) => asMemoryQuotes(q));
  }
  if (typeof quotes === 'string' && quotes.trim()) {
    return [{ text: quotes, speaker: '', timestamp: '' }];
  }
  if (quotes && typeof quotes === 'object') {
    const o = quotes as { text?: unknown; quote?: unknown; speaker?: unknown; timestamp?: unknown };
    const text = String(o.text ?? o.quote ?? '').trim();
    if (!text) return [];
    return [{
      text,
      speaker: String(o.speaker ?? ''),
      timestamp: String(o.timestamp ?? ''),
    }];
  }
  return [];
}
