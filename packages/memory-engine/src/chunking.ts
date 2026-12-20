/**
 * Conversation Chunking Module
 * Splits a large chat into logical conversation/event windows with overlap.
 */
export interface ChatMessageForChunking {
  id: string;
  senderName: string;
  messageText: string | null;
  sentAt: Date;
  messageType: string;
  mediaReference?: string | null;
}

export interface ConversationChunk {
  id: string;
  index: number;
  messages: ChatMessageForChunking[];
  participants: string[];
  firstMessageAt: Date;
  lastMessageAt: Date;
  messageCount: number;
  tags: string[];
  overlapFromPrevious: number;
}

export interface ChunkingOptions {
  maxMessagesPerChunk: number;
  inactivityThresholdMs: number;
  minMessagesPerChunk: number;
  overlapMessages: number;
}

const DEFAULT_OPTIONS: ChunkingOptions = {
  maxMessagesPerChunk: 200,
  inactivityThresholdMs: 2 * 60 * 60 * 1000,
  minMessagesPerChunk: 12,
  overlapMessages: 12,
};

const EVENT_BOUNDARY_MARKERS = [
  /created group/i, /added/i, /left the group/i,
  /changed the subject/i, /changed this group/i, /security code changed/i,
];

function createChunk(messages: ChatMessageForChunking[], index: number, overlapFromPrevious = 0): ConversationChunk {
  const participants = [...new Set(messages.map((m) => m.senderName).filter(Boolean))];
  const tags = detectChunkTags(messages);
  return {
    id: `chunk-${index}`,
    index,
    messages,
    participants,
    firstMessageAt: messages[0].sentAt,
    lastMessageAt: messages[messages.length - 1].sentAt,
    messageCount: messages.length,
    tags,
    overlapFromPrevious,
  };
}

function isNaturalBoundary(prev: ChatMessageForChunking, curr: ChatMessageForChunking, thresholdMs: number): boolean {
  const timeGap = curr.sentAt.getTime() - prev.sentAt.getTime();
  if (timeGap > thresholdMs) return true;
  const currText = curr.messageText || '';
  if (EVENT_BOUNDARY_MARKERS.some((p) => p.test(currText))) return true;
  return false;
}

function findSafeCut(
  messages: ChatMessageForChunking[],
  start: number,
  maxLen: number,
  minLen: number,
  thresholdMs: number,
): number {
  const hardEnd = Math.min(start + maxLen, messages.length);
  if (hardEnd >= messages.length) return messages.length;
  const minEnd = Math.min(messages.length, start + minLen);
  for (let i = hardEnd; i > minEnd; i--) {
    if (isNaturalBoundary(messages[i - 1], messages[i], thresholdMs)) return i;
    const prevMedia = !!(messages[i - 1].mediaReference || /media/i.test(messages[i - 1].messageType));
    if (prevMedia && i < hardEnd) continue;
  }
  return hardEnd;
}

export function chunkConversation(
  messages: ChatMessageForChunking[],
  options: Partial<ChunkingOptions> = {},
): ConversationChunk[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  if (messages.length === 0) return [];
  const sorted = [...messages].sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
  if (sorted.length <= opts.maxMessagesPerChunk) {
    return [createChunk(sorted, 0, 0)];
  }

  const ranges: { start: number; end: number }[] = [];
  let start = 0;
  while (start < sorted.length) {
    const end = findSafeCut(sorted, start, opts.maxMessagesPerChunk, opts.minMessagesPerChunk, opts.inactivityThresholdMs);
    ranges.push({ start, end });
    if (end >= sorted.length) break;
    start = end;
  }

  const overlap = Math.max(0, opts.overlapMessages);
  return ranges.map((range, idx) => {
    const overlapStart = idx === 0 ? range.start : Math.max(0, range.start - overlap);
    const slice = sorted.slice(overlapStart, range.end);
    return createChunk(slice, idx, range.start - overlapStart);
  });
}

const TAG_PATTERNS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: 'birthday', pattern: /birthday|b[- ]?day|bday/i },
  { tag: 'anniversary', pattern: /anniversary/i },
  { tag: 'trip', pattern: /trip|travel|flight|hotel|vacation|holiday|journey/i },
  { tag: 'celebration', pattern: /congrats|congratulations|celebrate|party|graduat/i },
  { tag: 'emotional', pattern: /miss you|love you|cry|tears|heart|❤️|💕|😭|🥺/i },
  { tag: 'argument', pattern: /angry|upset|hate|stop|never|always|fault|blame/i },
  { tag: 'planning', pattern: /plan|schedule|tomorrow|tonight|let'?s go|meet at/i },
  { tag: 'funny', pattern: /😂|lmao|haha|lol|roast|funny|joke/i },
  { tag: 'media-rich', pattern: /<Media omitted>|image omitted|video omitted/i },
  { tag: 'milestone', pattern: /first time|remember when|finally|got the|accepted|promoted|new job/i },
];

function detectChunkTags(messages: ChatMessageForChunking[]): string[] {
  const tags: string[] = [];
  const allText = messages.map((m) => m.messageText || '').join(' ');
  for (const { tag, pattern } of TAG_PATTERNS) {
    if (pattern.test(allText)) tags.push(tag);
  }
  return tags;
}
