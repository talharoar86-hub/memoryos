import { FastifyInstance } from 'fastify';
import { eq, and, desc, inArray, or, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '../lib/db';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import { users, relationships, wrapped as wrappedTable, wrappedSlides, chatMessages, chatImports, chatParticipants, chatMedia, memories, processingJobs } from '@memoryos/database/src/schema';
import { AIProviderRouter, type WrappedEditorialInput, type AIMetadata } from '@memoryos/ai';
import {
  buildParticipantSnapshot,
  resolveSenderName,
  type ParticipantIdentity,
  type ParticipantSnapshot,
} from '../services/identity';
import { buildWrappedPosterSvg } from './wrappedPoster';
import { notDeletedMemorySql } from './memoryExperience';
import { loadGenerationTone } from './generationTone';

// ═══════════════════════════════════════════════════════════════════
// Collection-scoped Wrapped analytics — PURE functions (unit-testable).
// Every input row is ALREADY scoped to the selected import by the route
// handlers below. These functions never query the database and never
// see data from any other collection.
// ═══════════════════════════════════════════════════════════════════

export interface CollectionMessage {
  senderName: string;
  messageText: string | null;
  sentAt: Date | string;
  messageType: string;
  mediaReference?: string | null;
}

export interface CollectionMemory {
  id: string;
  title: string;
  description?: string | null;
  isFavorite?: boolean;
  date: Date | string;
}

export interface CollectionParticipant {
  displayName: string;
  originalName: string;
  senderKey: string;
  isCurrentUser: boolean;
  isSelected: boolean;
  messageCount: number;
}

export interface WrappedParticipantShare {
  name: string;
  messageCount: number;
  percent: number;
  isCurrentUser: boolean;
}

export interface WrappedMemoryHighlight {
  id: string;
  title: string;
  date: string;
  isFavorite: boolean;
  excerpt: string | null;
}

export interface WrappedEmojiStat {
  emoji: string;
  count: number;
}

export interface WrappedWordStat {
  word: string;
  count: number;
}

export type WrappedAwardKey = 'starter' | 'emoji' | 'media' | 'night' | 'reply';

export interface WrappedAward {
  key: WrappedAwardKey;
  title: string;
  name: string;
}

export interface WrappedSnippet {
  text: string;
  speaker: string;
  timestamp: string;
}

export interface WrappedTimelineEvent {
  date: string;
  title: string;
  detail: string;
}

export interface WrappedRecap {
  emojiTotal: number;
  emojiStats: WrappedEmojiStat[];
  topWords: WrappedWordStat[];
  busiestDayCount: number;
  peakHour: number | null;
  peakHourCount: number;
  earlyBirds: string[];
  nightOwls: string[];
  awards: WrappedAward[];
  longestSessionMinutes: number;
  earliest: WrappedSnippet | null;
  latest: WrappedSnippet | null;
  timeline: WrappedTimelineEvent[];
}

export interface CollectionAnalytics {
  messageCount: number;
  activeDays: number;
  longestStreak: number;
  longestConversation: number;
  participantCount: number;
  chatType: 'DM' | 'GROUP';
  participantShares: WrappedParticipantShare[];
  topSender: string | null;
  topEmoji: string | null;
  busiestDay: string | null;
  busiestWeekday: string | null;
  busiestMonth: string | null;
  favoriteHour: string | null;
  firstMessageAt: string | null;
  lastMessageAt: string | null;
  spanDays: number | null;
  spanMonths: number | null;
  mediaCount: number;
  imageCount: number;
  videoCount: number;
  audioCount: number;
  documentCount: number;
  memoryCount: number;
  favoriteMemoryCount: number;
  memoryHighlights: WrappedMemoryHighlight[];
  quote: { text: string; speaker: string; timestamp: string } | null;
  topEmojis: string[];
  busiestDayCount: number;
  monthlySeries: { month: string; count: number }[];
  weekdaySeries: { day: string; count: number }[];
  recap: WrappedRecap;
}
function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthLabel(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'long' });
}

function weekdayLabel(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'long' });
}

function hourLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? 'AM' : 'PM'}`;
}

function computeLongestStreak(activeDayKeys: string[]): number {
  if (activeDayKeys.length === 0) return 0;
  const sorted = [...activeDayKeys].sort();
  let max = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00`).getTime();
    const curr = new Date(`${sorted[i]}T00:00:00`).getTime();
    if (curr - prev === 24 * 60 * 60 * 1000) {
      current++;
      max = Math.max(max, current);
    } else {
      current = 1;
    }
  }
  return max;
}

function mediaCategory(messageType: string): 'image' | 'video' | 'audio' | 'document' | null {
  const t = (messageType || '').toLowerCase();
  if (t.includes('image') || t.includes('photo') || t.includes('sticker')) return 'image';
  if (t.includes('video')) return 'video';
  if (t.includes('audio')) return 'audio';
  if (t.includes('doc') || t.includes('pdf')) return 'document';
  return null;
}

const WORD_STOP = new Set([
  'the', 'and', 'for', 'you', 'your', 'are', 'was', 'were', 'been', 'being', 'with', 'that', 'this', 'from',
  'have', 'has', 'had', 'not', 'but', 'what', 'when', 'where', 'who', 'why', 'how', 'all', 'can', 'just',
  'like', 'its', 'our', 'they', 'them', 'their', 'she', 'her', 'his', 'him', 'did', 'does', 'will', 'would',
  'could', 'should', 'about', 'into', 'over', 'after', 'before', 'there', 'here', 'than', 'then', 'too',
  'very', 'really', 'yeah', 'okay', 'yes', 'yep', 'hey', 'lol', 'omg', 'out', 'now', 'get', 'got', 'let',
  'lets', 'please', 'thanks', 'thank', 'haha', 'hahaha', 'http', 'https', 'www', 'com', 'dont', 'cant',
  'wont', 'ive', 'ill', 'youre', 'thats', 'whats', 'gonna', 'wanna', 'some', 'any', 'more', 'much',
]);

function meaningfulWords(text: string): string[] {
  const cleaned = text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu, ' ');
  const parts = cleaned.toLowerCase().split(/[^\p{L}\p{M}]+/u);
  return parts.filter((word) => word.length >= 3 && word.length <= 24 && !WORD_STOP.has(word) && !/\d/.test(word));
}

function leadingNames(counts: Record<string, number>, minEach: number, limit = 2): string[] {
  return Object.entries(counts)
    .filter(([, count]) => count >= minEach)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name]) => name);
}

function awardWinner(counts: Record<string, number>, minTotal: number): string | null {
  const entries = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  if (total < minTotal || entries.length === 0) return null;
  const top = entries[0][1];
  const tied = entries.filter(([, count]) => count === top).slice(0, 2);
  if (tied.length > 1) return `${tied[0][0]} & ${tied[1][0]}`;
  return tied[0][0];
}

function clipSnippet(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 110) return clean;
  return `${clean.slice(0, 107).trimEnd()}…`;
}

const SESSION_GAP_MS = 2 * 60 * 60 * 1000;
const REPLY_WINDOW_MS = 15 * 60 * 1000;

function buildConversationRecap(
  messages: CollectionMessage[],
  participants: CollectionParticipant[],
  dailyCounts: Record<string, number>,
  emojiCounts: Record<string, number>,
  wordCounts: Record<string, number>,
  senderEmoji: Record<string, number>,
  senderMedia: Record<string, number>,
  senderNight: Record<string, number>,
  senderEarly: Record<string, number>,
  hourlyCounts: Record<number, number>,
  busiestDay: string | null,
  firstMessageAt: Date | null,
  lastMessageAt: Date | null,
): { recap: WrappedRecap; longestConversation: number } {
  const ordered = [...messages].sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());
  const starterCounts: Record<string, number> = {};
  const replyCounts: Record<string, number> = {};
  let longestConversation = 0;
  let longestSessionMinutes = 0;
  let sessionStart: number | null = null;
  let sessionLast = 0;
  let sessionCount = 0;
  let prevSender = '';
  let prevTime = 0;

  const closeSession = () => {
    if (sessionStart === null || sessionCount === 0) return;
    const minutes = Math.max(0, Math.round((sessionLast - sessionStart) / 60000));
    if (minutes > longestSessionMinutes) longestSessionMinutes = minutes;
    if (sessionCount > longestConversation) longestConversation = sessionCount;
  };

  for (const message of ordered) {
    const time = new Date(message.sentAt).getTime();
    const sender = resolveSenderName(message.senderName, participants as ParticipantIdentity[]) || '';
    if (sessionStart === null || time - sessionLast > SESSION_GAP_MS) {
      closeSession();
      sessionStart = time;
      sessionCount = 0;
      if (sender) starterCounts[sender] = (starterCounts[sender] || 0) + 1;
    } else if (sender && prevSender && sender !== prevSender && time - prevTime <= REPLY_WINDOW_MS && time >= prevTime) {
      replyCounts[sender] = (replyCounts[sender] || 0) + 1;
    }
    sessionCount += 1;
    sessionLast = time;
    prevSender = sender;
    prevTime = time;
  }
  closeSession();

  const textMessages = ordered.filter((message) => {
    const text = (message.messageText || '').trim();
    return text.length >= 12 && mediaCategory(message.messageType) === null;
  });
  const toSnippet = (message: CollectionMessage): WrappedSnippet => ({
    text: clipSnippet(message.messageText || ''),
    speaker: resolveSenderName(message.senderName, participants as ParticipantIdentity[]) || 'Someone',
    timestamp: new Date(message.sentAt).toISOString(),
  });
  const earliest = textMessages.length > 0 ? toSnippet(textMessages[0]) : null;
  const latestMessage = textMessages.length > 1 ? textMessages[textMessages.length - 1] : null;
  const latest = latestMessage && earliest && new Date(latestMessage.sentAt).getTime() !== new Date(earliest.timestamp).getTime()
    ? toSnippet(latestMessage)
    : null;

  const awards: WrappedAward[] = [];
  const starter = awardWinner(starterCounts, 3);
  const emojiChamp = awardWinner(senderEmoji, 5);
  const mediaChamp = awardWinner(senderMedia, 3);
  const night = awardWinner(senderNight, 5);
  const reply = awardWinner(replyCounts, 8);
  if (starter) awards.push({ key: 'starter', title: 'Starts most conversations', name: starter });
  if (emojiChamp) awards.push({ key: 'emoji', title: 'Emoji champion', name: emojiChamp });
  if (mediaChamp) awards.push({ key: 'media', title: 'Shares most media', name: mediaChamp });
  if (night) awards.push({ key: 'night', title: 'Night owl', name: night });
  if (reply) awards.push({ key: 'reply', title: 'Replies first', name: reply });

  const emojiStats = Object.entries(emojiCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([emoji, count]) => ({ emoji, count }));
  const topWords = Object.entries(wordCounts)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 16)
    .map(([word, count]) => ({ word, count }));

  const peakEntry = Object.entries(hourlyCounts).sort((a, b) => b[1] - a[1])[0];
  const firstKey = firstMessageAt ? toDayKey(firstMessageAt) : null;
  const lastKey = lastMessageAt ? toDayKey(lastMessageAt) : null;
  const timeline: WrappedTimelineEvent[] = [];
  if (firstKey && dailyCounts[firstKey]) {
    timeline.push({ date: firstKey, title: 'Conversation started', detail: `${dailyCounts[firstKey]} messages` });
  }
  const rankedDays = Object.entries(dailyCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  for (const [day, count] of rankedDays) {
    if (timeline.length >= 4) break;
    if (day === firstKey || day === lastKey) continue;
    timeline.push({
      date: day,
      title: day === busiestDay ? 'Busiest day' : 'Active day',
      detail: `${count} messages`,
    });
  }
  if (lastKey && lastKey !== firstKey && dailyCounts[lastKey]) {
    timeline.push({ date: lastKey, title: 'Latest messages', detail: `${dailyCounts[lastKey]} messages` });
  }
  timeline.sort((a, b) => a.date.localeCompare(b.date));

  return {
    longestConversation,
    recap: {
      emojiTotal: Object.values(emojiCounts).reduce((sum, count) => sum + count, 0),
      emojiStats,
      topWords,
      busiestDayCount: busiestDay ? dailyCounts[busiestDay] || 0 : 0,
      peakHour: peakEntry ? Number(peakEntry[0]) : null,
      peakHourCount: peakEntry ? peakEntry[1] : 0,
      earlyBirds: leadingNames(senderEarly, 3),
      nightOwls: leadingNames(senderNight, 3),
      awards,
      longestSessionMinutes,
      earliest,
      latest,
      timeline,
    },
  };
}


export function computeCollectionAnalytics(
  messages: CollectionMessage[],
  participants: CollectionParticipant[],
  keptMemories: CollectionMemory[],
  chatMediaRecords: Array<{ mediaType: string }> = []
): CollectionAnalytics {
  // ── Conversation analytics: ALL real messages from the selected import ──
  const hourlyCounts: Record<number, number> = {};
  const monthlyCounts: Record<string, Date> = {};
  const monthlyMessageCounts: Record<string, number> = {};
  const dailyCounts: Record<string, number> = {};
  const weekdayCounts: Record<string, number> = {};
  const emojiRegex = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu;
  const emojiCounts: Record<string, number> = {};
  const senderCounts: Record<string, number> = {};
  const senderEmoji: Record<string, number> = {};
  const senderMedia: Record<string, number> = {};
  const senderNight: Record<string, number> = {};
  const senderEarly: Record<string, number> = {};
  const wordCounts: Record<string, number> = {};
  const mediaCounts = { image: 0, video: 0, audio: 0, document: 0 };
  let mediaCount = 0;

  let longestConversation = 0;
  let conversationMessages = 0;
  let firstMessageAt: Date | null = null;
  let lastMessageAt: Date | null = null;
  let busiestDay: string | null = null;
  let busiestDayCount = 0;
  // Longest real message becomes the quote (deterministic, never fabricated).
  let quote: { text: string; speaker: string; timestamp: string } | null = null;

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const date = new Date(m.sentAt);

    if (!firstMessageAt || date < firstMessageAt) firstMessageAt = date;
    if (!lastMessageAt || date > lastMessageAt) lastMessageAt = date;

    const hour = date.getHours();
    hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;

    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!monthlyCounts[monthKey] || date > monthlyCounts[monthKey]) monthlyCounts[monthKey] = date;
    monthlyMessageCounts[monthKey] = (monthlyMessageCounts[monthKey] || 0) + 1;

    const dayKey = toDayKey(date);
    dailyCounts[dayKey] = (dailyCounts[dayKey] || 0) + 1;
    if (dailyCounts[dayKey] > busiestDayCount) {
      busiestDayCount = dailyCounts[dayKey];
      busiestDay = dayKey;
    }

    const weekday = weekdayLabel(date);
    weekdayCounts[weekday] = (weekdayCounts[weekday] || 0) + 1;

    const text = m.messageText || '';
    let emojis: string[] = [];
    try {
      emojis = text.match(emojiRegex) || [];
    } catch {
      emojis = [];
    }
    for (const emoji of emojis) {
      emojiCounts[emoji] = (emojiCounts[emoji] || 0) + 1;
    }

    const resolvedSender = resolveSenderName(m.senderName, participants as ParticipantIdentity[]);
    if (resolvedSender) senderCounts[resolvedSender] = (senderCounts[resolvedSender] || 0) + 1;

    const category = mediaCategory(m.messageType);
    const hasMedia = !!m.mediaReference || (category !== null && m.messageType !== 'text');
    if (hasMedia) {
      mediaCount++;
      if (category) mediaCounts[category]++;
    }

    if (resolvedSender) {
      if (emojis.length > 0) senderEmoji[resolvedSender] = (senderEmoji[resolvedSender] || 0) + emojis.length;
      if (hasMedia) senderMedia[resolvedSender] = (senderMedia[resolvedSender] || 0) + 1;
      if (hour >= 22 || hour <= 1) senderNight[resolvedSender] = (senderNight[resolvedSender] || 0) + 1;
      if (hour >= 6 && hour <= 9) senderEarly[resolvedSender] = (senderEarly[resolvedSender] || 0) + 1;
    }
    if (text) {
      for (const word of meaningfulWords(text)) {
        wordCounts[word] = (wordCounts[word] || 0) + 1;
      }
    }
  }

  // Use chat_media records for more accurate media counts when available
  if (chatMediaRecords.length > 0) {
    mediaCount = chatMediaRecords.length;
    mediaCounts.image = chatMediaRecords.filter(m => m.mediaType === 'image').length;
    mediaCounts.video = chatMediaRecords.filter(m => m.mediaType === 'video').length;
    mediaCounts.audio = chatMediaRecords.filter(m => m.mediaType === 'audio').length;
    mediaCounts.document = chatMediaRecords.filter(m => m.mediaType === 'document').length;

  }

  // ── Participant distribution (import-scoped identity only) ──
  const sortedSenders = Object.entries(senderCounts).sort((a, b) => b[1] - a[1]);
  const totalSenderMessages = sortedSenders.reduce((sum, [, c]) => sum + c, 0) || 1;
  const participantShares: WrappedParticipantShare[] = participants
    .map((p) => {
      const count = senderCounts[p.displayName] || 0;
      return {
        name: p.displayName,
        messageCount: count,
        percent: Math.round((count / totalSenderMessages) * 100),
        isCurrentUser: !!p.isCurrentUser,
      };
    })
    .sort((a, b) => b.messageCount - a.messageCount);

  // ── Time span ──
  let spanDays: number | null = null;
  let spanMonths: number | null = null;
  if (firstMessageAt && lastMessageAt) {
    spanDays = Math.max(1, Math.ceil((lastMessageAt.getTime() - firstMessageAt.getTime()) / (24 * 60 * 60 * 1000)));
    spanMonths =
      (lastMessageAt.getFullYear() - firstMessageAt.getFullYear()) * 12 +
      (lastMessageAt.getMonth() - firstMessageAt.getMonth()) + 1;
  }

  // ── Memory highlights: ONLY kept memories of the selected import ──
  const sortedMemories = [...keptMemories].sort((a, b) => {
    if (!!b.isFavorite !== !!a.isFavorite) return b.isFavorite ? 1 : -1;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
  const memoryHighlights: WrappedMemoryHighlight[] = sortedMemories.slice(0, 6).map((mem) => {
    const raw = (mem.description || '').trim();
    return {
      id: mem.id,
      title: mem.title,
      date: new Date(mem.date).toISOString(),
      isFavorite: !!mem.isFavorite,
      excerpt: raw.length > 0 ? (raw.length > 160 ? `${raw.slice(0, 157).trimEnd()}…` : raw) : null,
    };
  });

  // ── Real quote: longest message from the selected import (min length 40) ──
  const quoteCandidate = messages
    .filter((m) => (m.messageText || '').trim().length >= 40 && mediaCategory(m.messageType) === null)
    .sort((a, b) => (b.messageText || '').length - (a.messageText || '').length)[0];
  if (quoteCandidate) {
    quote = {
      text: (quoteCandidate.messageText || '').trim(),
      speaker: resolveSenderName(quoteCandidate.senderName, participants as ParticipantIdentity[]),
      timestamp: new Date(quoteCandidate.sentAt).toISOString(),
    };
  }

  const busiestMonthEntry = Object.entries(monthlyCounts).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const busiestWeekday = Object.entries(weekdayCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const topHourEntry = Object.entries(hourlyCounts).sort((a, b) => b[1] - a[1])[0];
  const participantCount = participants.length;
  const emojiStats = Object.entries(emojiCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const conversation = buildConversationRecap(
    messages,
    participants,
    dailyCounts,
    emojiCounts,
    wordCounts,
    senderEmoji,
    senderMedia,
    senderNight,
    senderEarly,
    hourlyCounts,
    busiestDay,
    firstMessageAt,
    lastMessageAt,
  );
  longestConversation = conversation.longestConversation;

  return {
    messageCount: messages.length,
    activeDays: Object.keys(dailyCounts).length,
    longestStreak: computeLongestStreak(Object.keys(dailyCounts)),
    longestConversation,
    participantCount,
    chatType: participantCount > 2 ? 'GROUP' : 'DM',
    participantShares,
    topSender: sortedSenders[0]?.[0] || null,
    topEmoji: emojiStats[0]?.[0] || null,
    topEmojis: emojiStats.slice(0, 8).map(([emoji]) => emoji),
    busiestDayCount: busiestDay ? dailyCounts[busiestDay] || 0 : 0,
    busiestDay,
    busiestWeekday,
    busiestMonth: busiestMonthEntry.length > 0 ? monthLabel(busiestMonthEntry[0][1]) : null,
    favoriteHour: topHourEntry ? hourLabel(Number(topHourEntry[0])) : null,
    firstMessageAt: firstMessageAt ? firstMessageAt.toISOString() : null,
    lastMessageAt: lastMessageAt ? lastMessageAt.toISOString() : null,
    spanDays,
    spanMonths,
    mediaCount,
    imageCount: mediaCounts.image,
    videoCount: mediaCounts.video,
    audioCount: mediaCounts.audio,
    documentCount: mediaCounts.document,
    memoryCount: keptMemories.length,
    favoriteMemoryCount: keptMemories.filter((m) => m.isFavorite).length,
    memoryHighlights,
    monthlySeries: Object.keys(monthlyMessageCounts)
      .sort()
      .map((month) => ({ month, count: monthlyMessageCounts[month] })),
    weekdaySeries: messages.length === 0
      ? []
      : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        .map((day) => ({ day, count: weekdayCounts[day] || 0 })),
    quote,
    recap: conversation.recap,
  };
}

/**
 * Build the Wrapped display title from REAL participant data only.
 * Never invents a person's name; group labels are count-based.
 */
export function buildWrappedTitle(
  participants: CollectionParticipant[],
  messageCount: number
): string {
  let base: string;
  if (participants.length === 1) {
    base = participants[0].displayName;
  } else if (participants.length === 2) {
    const me = participants.find((p) => p.isCurrentUser);
    const other = participants.find((p) => !p.isCurrentUser);
    if (me && other && other.displayName) {
      base = `${other.displayName} & Me`;
    } else {
      const [a, b] = participants.map((p) => p.displayName);
      base = b ? `${a} & ${b}` : a;
    }
  } else if (participants.length > 2) {
    base = `${participants.length} Person Chat`;
  } else {
    base = 'Our Conversation';
  }
  return `${base} · Wrapped`.slice(0, 255);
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

async function getUser(request: AuthenticatedRequest) {
  return resolveMemoryOsUser(request);
}

async function verifyRelationshipOwnership(userId: string, relationshipId: string) {
  const { assertCollectionAccess } = await import('./collaboration');
  const { rel } = await assertCollectionAccess(userId, relationshipId);
  return rel;
}

const READY_IMPORT_STATUSES = new Set(['COMPLETED', 'PARTIAL', 'CANDIDATES_READY']);

function importCanBeWrapped(status: string | null | undefined, messageCount: number): boolean {
  if (messageCount > 0) return true;
  return READY_IMPORT_STATUSES.has((status || '').toUpperCase());
}

/** Imports stored on the collection, plus imports already used by this collection's memories. */
async function listCollectionImports(relationshipId: string) {
  const linkedRows = await db
    .select({ sourceImportId: memories.sourceImportId })
    .from(memories)
    .where(and(
      eq(memories.relationshipId, relationshipId),
      sql`${memories.sourceImportId} IS NOT NULL`,
      notDeletedMemorySql,
    ));
  const linkedIds = Array.from(new Set(
    linkedRows.map((row) => row.sourceImportId).filter((id): id is string => !!id),
  ));
  return db.select().from(chatImports).where(
    linkedIds.length > 0
      ? or(eq(chatImports.relationshipId, relationshipId), inArray(chatImports.id, linkedIds))
      : eq(chatImports.relationshipId, relationshipId),
  ).orderBy(desc(chatImports.createdAt));
}

// ─── Collection-scoped DB loaders ────────────────────────────────────
// Every query below is scoped to the selected sourceImportId ONLY.
// Never query "all messages/memories for relationship" here.

async function loadCollectionData(sourceImportId: string) {
  const [messages, participants, keptMemories, chatMediaRecords] = await Promise.all([
    db
      .select({
        id: chatMessages.id,
        senderName: chatMessages.senderName,
        messageText: chatMessages.messageText,
        sentAt: chatMessages.sentAt,
        messageType: chatMessages.messageType,
        mediaReference: chatMessages.mediaReference,
      })
      .from(chatMessages)
      .where(eq(chatMessages.importId, sourceImportId))
      .orderBy(chatMessages.sentAt),
    db
      .select()
      .from(chatParticipants)
      .where(eq(chatParticipants.importId, sourceImportId)),
    db
      .select({
        id: memories.id,
        title: memories.title,
        description: memories.description,
        isFavorite: memories.isFavorite,
        date: memories.date,
      })
      .from(memories)
      .where(and(eq(memories.sourceImportId, sourceImportId), eq(memories.source, 'AI'), notDeletedMemorySql)),
    db
      .select({ mediaType: chatMedia.mediaType })
      .from(chatMedia)
      .where(eq(chatMedia.importId, sourceImportId)),
  ]);
  return {
    messages: messages as CollectionMessage[],
    participants: participants as unknown as CollectionParticipant[],
    keptMemories: keptMemories as CollectionMemory[],
    chatMediaRecords: chatMediaRecords as Array<{ mediaType: string }>,
  };
}

function mapWrappedResponse(wrap: any, slides: any[]) {
  const analytics = (wrap.analytics || {}) as Record<string, any>;
  const snapshot = (wrap.participantSnapshot || {}) as ParticipantSnapshot;
  return {
    id: wrap.id,
    relationshipId: wrap.relationshipId,
    userId: wrap.userId,
    // Persisted source collection — the single source of truth for this Wrapped.
    sourceImportId: wrap.sourceImportId || null,
    title: wrap.title || null,
    status: wrap.status,
    messageCount: Number(analytics.messageCount || 0),
    activeDays: Number(analytics.activeDays || 0),
    longestConversation: Number(analytics.longestConversation || 0),
    topEmojis: analytics.topEmojis || (analytics.topEmoji ? [analytics.topEmoji] : []),
    monthlyActivity: analytics.monthlyActivity || [],
    relationshipMilestones: analytics.relationshipMilestones || [],
    highlights: analytics.highlights || slides.map((slide) => slide.description).filter(Boolean).slice(0, 3),
    participants: (snapshot.participants || []).map((p) => p.displayName),
    slides,
    createdAt: wrap.createdAt,
    updatedAt: wrap.updatedAt,
  };
}

function applyWrappedEditorial<T extends { description: string; stats: object }>(
  slides: T[],
  aiSlides: Array<{ description?: string; stats?: object } | undefined>,
): T[] {
  return slides.map((slide, index) => {
    const aiSlide = aiSlides[index];
    if (!aiSlide) return slide;
    return {
      ...slide,
      description: aiSlide.description || slide.description,
      stats: { ...slide.stats, ...(aiSlide.stats || {}) } as T['stats'],
    };
  });
}

function buildDeterministicSlides(analytics: CollectionAnalytics) {
  return [
    {
      title: 'Your Year in Memories',
      description: `You exchanged ${analytics.messageCount} messages across ${analytics.activeDays} active days.`,
      type: 'overview',
      stats: { messageCount: analytics.messageCount, activeDays: analytics.activeDays },
    },
    {
      title: 'Longest Conversation',
      description: `${analytics.longestConversation} messages in a single conversation.`,
      type: 'milestone',
      stats: { longestConversation: analytics.longestConversation },
    },
    {
      title: 'Favorite Emoji',
      description: analytics.topEmoji ? `Your most used emoji was ${analytics.topEmoji}` : 'No emojis detected.',
      type: 'fun',
      stats: { topEmoji: analytics.topEmoji },
    },
    {
      title: 'Top Month',
      description: analytics.busiestMonth ? `Your most active month was ${analytics.busiestMonth}` : 'Not enough data.',
      type: 'calendar',
      stats: { topMonth: analytics.busiestMonth },
    },
    {
      title: 'Memories Kept',
      description: `You kept ${analytics.memoryCount} memories from this conversation.`,
      type: 'memories',
      stats: { memoryCount: analytics.memoryCount },
    },
  ];
}

export function wrappedRoutes(fastify: FastifyInstance) {
  fastify.get('/api/wrapped/latest', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    try {
      const user = await getUser(request);

      const { getAccessibleCollectionIds } = await import('./collaboration');
      const relIds = await getAccessibleCollectionIds(user.id);
      if (relIds.length === 0) {
        return reply.send({ data: null, status: 'NOT_READY' });
      }

      const completed = await db.select()
        .from(wrappedTable)
        .where(and(
          eq(wrappedTable.userId, user.id),
          inArray(wrappedTable.relationshipId, relIds),
          eq(wrappedTable.status, 'COMPLETED')
        ))
        .orderBy(desc(wrappedTable.createdAt), desc(wrappedTable.id));

      for (const wrap of completed) {
        const slides = await db.select()
          .from(wrappedSlides)
          .where(eq(wrappedSlides.wrappedId, wrap.id))
          .orderBy(wrappedSlides.orderIndex, wrappedSlides.id);
        if (slides.length > 0) {
          return reply.send({ data: mapWrappedResponse(wrap, slides), status: 'READY' });
        }
      }

      return reply.send({ data: null, status: 'NOT_READY' });
    } catch (err) {
      console.error('[wrapped] GET /api/wrapped/latest error:', err);
      throw err;
    }
  });

  fastify.post('/api/wrapped/generate', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { relationshipId, sourceImportId } = request.body as Record<string, any>;

    if (!relationshipId) throw new AppError(422, 'relationshipId is required', 'VALIDATION_ERROR');
    if (!sourceImportId) {
      throw new AppError(422, 'sourceImportId is required — a Wrapped must be created from one selected collection', 'VALIDATION_ERROR');
    }

    // 1. The relationship must belong to the authenticated user.
    await verifyRelationshipOwnership(user.id, relationshipId);

    // 2. The source import must exist and already belong to this collection,
    //    either on the import row or through memories kept from that chat.
    const importRows = await db.select().from(chatImports).where(eq(chatImports.id, sourceImportId)).limit(1);
    if (importRows.length === 0) throw new AppError(404, 'Import not found', 'NOT_FOUND');
    const sourceImport = importRows[0];
    const linkedMemory = sourceImport.relationshipId === relationshipId
      ? []
      : await db.select({ id: memories.id }).from(memories).where(and(
        eq(memories.relationshipId, relationshipId),
        eq(memories.sourceImportId, sourceImportId),
        notDeletedMemorySql,
      )).limit(1);
    if (sourceImport.relationshipId !== relationshipId && linkedMemory.length === 0) {
      throw new AppError(403, 'This import does not belong to the selected relationship', 'FORBIDDEN');
    }

    // 3. The import must contain real messages.
    const messageCountRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(chatMessages)
      .where(eq(chatMessages.importId, sourceImportId));
    const messageCount = Number(messageCountRows[0]?.count || 0);
    if (!importCanBeWrapped(sourceImport.status, messageCount)) {
      throw new AppError(409, 'This conversation is not ready yet. Wait for the import to finish before creating a Wrapped.', 'IMPORT_NOT_READY');
    }
    if (messageCount === 0) {
      throw new AppError(422, 'This conversation has no messages to wrap.', 'IMPORT_EMPTY');
    }

    // 5. Duplicate protection: reuse an active generation for the SAME user + import
    //    (double-click / retry). Completed Wrappeds for the same import are allowed.
    const activeRows = await db.select().from(wrappedTable)
      .where(and(
        eq(wrappedTable.userId, user.id),
        eq(wrappedTable.sourceImportId, sourceImportId),
        inArray(wrappedTable.status, ['QUEUED', 'PROCESSING'])
      ))
      .orderBy(desc(wrappedTable.createdAt))
      .limit(1);
    if (activeRows.length > 0) {
      return reply.status(200).send({ wrappedId: activeRows[0].id, status: activeRows[0].status });
    }

    const wrappedId = crypto.randomUUID();
    await db.insert(wrappedTable).values({
      id: wrappedId,
      relationshipId,
      userId: user.id,
      sourceImportId,
      status: 'QUEUED',
    });
    const insertedJobs = await db.insert(processingJobs).values({
      userId: user.id,
      relationshipId,
      importId: sourceImportId,
      status: 'QUEUED',
    }).returning();
    const job = insertedJobs[0];

    try {
      await db.update(wrappedTable).set({ status: 'PROCESSING', updatedAt: new Date() }).where(eq(wrappedTable.id, wrappedId));
      if (job) {
        await db.update(processingJobs).set({ status: 'PROCESSING', startedAt: new Date() }).where(eq(processingJobs.id, job.id));
      }

      // ── Collection-scoped data: ONLY the selected import ──
      const { messages, participants, keptMemories, chatMediaRecords } = await loadCollectionData(sourceImportId);
      const analytics = computeCollectionAnalytics(messages, participants, keptMemories, chatMediaRecords);

      // Immutable import-scoped participant snapshot (never renamed later).
      const participantSnapshot = buildParticipantSnapshot({ importId: sourceImportId }, participants as ParticipantIdentity[]);
      const title = buildWrappedTitle(participants, analytics.messageCount);

      const participantsForAI = participants.map((p) => ({
        displayName: p.displayName,
        originalName: p.originalName,
        isCurrentUser: p.isCurrentUser,
      }));

      let editorialSlides = buildDeterministicSlides(analytics);
      let aiMetadata: AIMetadata | null = null;

      try {
        const aiRouterInstance = getAIRouter();
        const input: WrappedEditorialInput = {
          analytics: analytics as any,
          participants: participantsForAI,
          styleTone: await loadGenerationTone(user.id, relationshipId, false),
        };
        const result = await aiRouterInstance.generateStructuredWrapped(input);
        aiMetadata = result.metadata;
        editorialSlides = applyWrappedEditorial(editorialSlides, result.output.slides);
      } catch (err) {
        request.log.error({ err }, 'Wrapped editorial failed; saving the collection stats');
      }

      for (let i = 0; i < editorialSlides.length; i++) {
        await db.insert(wrappedSlides).values({
          wrappedId,
          orderIndex: i,
          title: editorialSlides[i].title,
          description: editorialSlides[i].description,
          stats: editorialSlides[i].stats,
          type: editorialSlides[i].type,
        });
      }

      await db.update(wrappedTable).set({
        analytics,
        participantSnapshot,
        title,
        status: 'COMPLETED',
        completedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(wrappedTable.id, wrappedId));
      if (job) {
        await db.update(processingJobs).set({ status: 'COMPLETED', completedAt: new Date() }).where(eq(processingJobs.id, job.id));
      }

      try {
        const { emitCollaborationEvent } = await import('./collaboration');
        await emitCollaborationEvent({
          collectionId: relationshipId,
          actorUserId: user.id,
          eventType: 'WRAPPED_CREATED',
          entityType: 'WRAPPED',
          entityId: wrappedId,
        });
      } catch (err) {
        request.log.error({ err }, 'Wrapped was created, but the activity event was not recorded');
      }

      return reply.status(201).send({ wrappedId, jobId: job?.id || null, status: 'COMPLETED', aiMetadata });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      await db.update(wrappedTable).set({ status: 'FAILED', updatedAt: new Date() }).where(eq(wrappedTable.id, wrappedId));
      if (job) {
        await db.update(processingJobs).set({ status: 'FAILED', errorLog: message.substring(0, 500), completedAt: new Date() }).where(eq(processingJobs.id, job.id));
      }
      console.error('[wrapped] generation failed:', err);
      throw new AppError(500, "We couldn't create this Wrapped. Please try again.", 'WRAPPED_GENERATION_FAILED');
    }
  });

type WrappedCardKind = 'conversation' | 'collection' | 'yearly' | 'media';

function namesFromSnapshot(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object') return [];
  const participants = (raw as { participants?: unknown }).participants;
  if (!Array.isArray(participants)) return [];
  const names: string[] = [];
  for (const entry of participants) {
    if (!entry || typeof entry !== 'object') continue;
    const name = (entry as { displayName?: unknown }).displayName;
    if (typeof name !== 'string') continue;
    const trimmed = name.trim();
    if (trimmed) names.push(trimmed);
  }
  return names;
}

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(name);
  }
  return unique;
}

function wrappedCardKind(input: {
  sourceImportId: string | null;
  category: string | null;
  chatType: string | null;
  spanMonths: number;
  imageCount: number;
  mediaCount: number;
}): WrappedCardKind {
  if (!input.sourceImportId) return 'collection';
  if (input.imageCount >= 8 || (input.mediaCount >= 12 && input.imageCount >= 4)) return 'media';
  if (input.category === 'personal' && input.chatType === 'DM' && input.spanMonths >= 10) return 'yearly';
  return 'conversation';
}

function wrappedSubtitle(kind: WrappedCardKind, fileType: string | null, collectionName: string): string {
  switch (kind) {
    case 'yearly':
      return 'Yearly Wrapped';
    case 'collection':
      return collectionName ? `${collectionName} Collection` : 'Collection Wrapped';
    case 'media':
      return 'Photos and messages';
    case 'conversation': {
      const type = (fileType || '').toLowerCase();
      if (type.includes('whatsapp') || type === 'zip' || type === 'txt') return 'WhatsApp conversation';
      return 'Conversation';
    }
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function wrappedStepLabel(status: string): string | null {
  switch (status.trim().toUpperCase()) {
    case 'QUEUED':
    case 'PENDING':
      return 'Preparing your Wrapped';
    case 'PROCESSING':
    case 'ANALYZING':
    case 'GENERATING':
      return 'Reading the conversation';
    default:
      return null;
  }
}

  // ── Wrapped Library: every Wrapped the user owns, with collection context ──
  fastify.get('/api/wrapped', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);

    const query = request.query as { relationshipId?: string };
    if (query.relationshipId) {
      await verifyRelationshipOwnership(user.id, query.relationshipId);
    }

    const wraps = await db.select({
      id: wrappedTable.id,
      relationshipId: wrappedTable.relationshipId,
      sourceImportId: wrappedTable.sourceImportId,
      title: wrappedTable.title,
      status: wrappedTable.status,
      createdAt: wrappedTable.createdAt,
      completedAt: wrappedTable.completedAt,
      updatedAt: wrappedTable.updatedAt,
      messageCount: sql<number>`coalesce((${wrappedTable.analytics}->>'messageCount')::int, 0)`,
      memoryCount: sql<number>`coalesce((${wrappedTable.analytics}->>'memoryCount')::int, 0)`,
      activeDays: sql<number>`coalesce((${wrappedTable.analytics}->>'activeDays')::int, 0)`,
      mediaCount: sql<number>`coalesce((${wrappedTable.analytics}->>'mediaCount')::int, 0)`,
      imageCount: sql<number>`coalesce((${wrappedTable.analytics}->>'imageCount')::int, 0)`,
      participantCount: sql<number>`coalesce((${wrappedTable.analytics}->>'participantCount')::int, 0)`,
      spanMonths: sql<number>`coalesce((${wrappedTable.analytics}->>'spanMonths')::int, 0)`,
      chatType: sql<string | null>`${wrappedTable.analytics}->>'chatType'`,
      firstMessageAt: sql<string | null>`${wrappedTable.analytics}->>'firstMessageAt'`,
      lastMessageAt: sql<string | null>`${wrappedTable.analytics}->>'lastMessageAt'`,
      participantSnapshot: wrappedTable.participantSnapshot,
    }).from(wrappedTable)
      .where(query.relationshipId
        ? and(eq(wrappedTable.userId, user.id), eq(wrappedTable.relationshipId, query.relationshipId))
        : eq(wrappedTable.userId, user.id))
      .orderBy(desc(wrappedTable.createdAt));

    const importIds = Array.from(new Set(wraps.map((w) => w.sourceImportId).filter(Boolean))) as string[];
    const imports = importIds.length > 0
      ? await db.select({
          id: chatImports.id,
          originalFilename: chatImports.originalFilename,
          fileType: chatImports.fileType,
          messageCount: chatImports.messageCount,
          status: chatImports.status,
          completedAt: chatImports.completedAt,
          createdAt: chatImports.createdAt,
        }).from(chatImports).where(inArray(chatImports.id, importIds))
      : [];
    const importMap = new Map(imports.map((i) => [i.id, i]));

    const relationshipIds = Array.from(new Set(wraps.map((wrap) => wrap.relationshipId)));
    const relationRows = relationshipIds.length > 0
      ? await db.select({
          id: relationships.id,
          partnerName: relationships.partnerName,
          coverImageUrl: relationships.coverImageUrl,
          settings: relationships.settings,
        }).from(relationships).where(inArray(relationships.id, relationshipIds))
      : [];
    const relationMap = new Map(relationRows.map((row) => [row.id, row]));

    const liveParticipants = importIds.length > 0
      ? await db.select({
          importId: chatParticipants.importId,
          displayName: chatParticipants.displayName,
        }).from(chatParticipants).where(inArray(chatParticipants.importId, importIds))
      : [];
    const liveNameMap = new Map<string, string[]>();
    for (const row of liveParticipants) {
      const list = liveNameMap.get(row.importId) || [];
      if (row.displayName) list.push(row.displayName);
      liveNameMap.set(row.importId, list);
    }

    const data = wraps.map((wrap) => {
      const imp = wrap.sourceImportId ? importMap.get(wrap.sourceImportId) : undefined;
      const relation = relationMap.get(wrap.relationshipId);
      const settings = (relation?.settings || {}) as { category?: string };
      const collectionName = (relation?.partnerName || '').trim();
      const snapshotNames = namesFromSnapshot(wrap.participantSnapshot);
      const names = uniqueNames(snapshotNames.length > 0 ? snapshotNames : (imp ? liveNameMap.get(imp.id) || [] : []));
      const kind = wrappedCardKind({
        sourceImportId: wrap.sourceImportId || null,
        category: settings.category || null,
        chatType: wrap.chatType || null,
        spanMonths: Number(wrap.spanMonths || 0),
        imageCount: Number(wrap.imageCount || 0),
        mediaCount: Number(wrap.mediaCount || 0),
      });
      const counted = Math.max(names.length, Number(wrap.participantCount || 0));
      return {
        id: wrap.id,
        relationshipId: wrap.relationshipId,
        sourceImportId: wrap.sourceImportId || null,
        title: wrap.title || imp?.originalFilename || 'Our Wrapped',
        status: wrap.status,
        createdAt: wrap.createdAt,
        completedAt: wrap.completedAt,
        updatedAt: wrap.updatedAt,
        messageCount: Number(wrap.messageCount || imp?.messageCount || 0),
        memoryCount: Number(wrap.memoryCount || 0),
        activeDays: Number(wrap.activeDays || 0),
        mediaCount: Number(wrap.mediaCount || 0),
        participants: names.slice(0, 4),
        participantCount: counted,
        kind,
        subtitle: wrappedSubtitle(kind, imp?.fileType || null, collectionName),
        periodStart: wrap.firstMessageAt || null,
        periodEnd: wrap.lastMessageAt || null,
        coverImageUrl: relation?.coverImageUrl || null,
        collectionName: collectionName || null,
        stepLabel: wrappedStepLabel(wrap.status),
        failureReason: null,
        importFilename: imp?.originalFilename || null,
        importStatus: imp?.status || null,
        importDate: imp ? (imp.completedAt || imp.createdAt) : null,
      };
    });

    return reply.send({ data, meta: { total: data.length } });
  });

  // ── Collection picker data: real imports available for Wrapped creation ──
  fastify.get('/api/wrapped/collections', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { relationshipId } = request.query as Record<string, string>;
    if (!relationshipId) throw new AppError(422, 'relationshipId is required', 'VALIDATION_ERROR');
    await verifyRelationshipOwnership(user.id, relationshipId);

    const imports = await listCollectionImports(relationshipId);

    const importIds = imports.map((i) => i.id);

    // Real per-collection message counts and kept-memory counts.
    const messageCounts = importIds.length > 0 ? await db
      .select({ importId: chatMessages.importId, count: sql<number>`count(*)` })
      .from(chatMessages)
      .where(inArray(chatMessages.importId, importIds))
      .groupBy(chatMessages.importId) : [];
    const keptCounts = importIds.length > 0 ? await db
      .select({ importId: memories.sourceImportId, count: sql<number>`count(*)` })
      .from(memories)
      .where(and(inArray(memories.sourceImportId, importIds), eq(memories.source, 'AI'), notDeletedMemorySql))
      .groupBy(memories.sourceImportId) : [];
    const participantRows = importIds.length > 0 ? await db
      .select()
      .from(chatParticipants)
      .where(inArray(chatParticipants.importId, importIds)) : [];

    const messageCountMap = new Map(messageCounts.map((r) => [r.importId, Number(r.count)]));
    const keptMap = new Map(keptCounts.map((r) => [r.importId, Number(r.count)]));
    const participantsMap = new Map<string, string[]>();
    for (const p of participantRows as any[]) {
      const list = participantsMap.get(p.importId) || [];
      if (list.length < 3) list.push(p.displayName);
      participantsMap.set(p.importId, list);
    }

    const data = imports.map((imp) => ({
      id: imp.id,
      sourceImportId: imp.id,
      status: imp.status,
      filename: imp.originalFilename,
      fileType: imp.fileType,
      importDate: imp.completedAt || imp.createdAt,
      messageCount: messageCountMap.get(imp.id) ?? 0,
      keptMemoryCount: keptMap.get(imp.id) ?? 0,
      participants: participantsMap.get(imp.id) || [],
      errorCode: imp.errorCode || null,
    }));

    return reply.send({ data, meta: { total: data.length } });
  });

  fastify.get('/api/wrapped/:id', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const wrap = await db.select().from(wrappedTable).where(eq(wrappedTable.id, id)).limit(1);
    if (wrap.length === 0) throw new AppError(404, 'Wrapped not found', 'NOT_FOUND');

    if (wrap[0].userId !== user.id) {
      throw new AppError(403, 'You do not have access to this wrapped', 'FORBIDDEN');
    }

    const slides = await db.select().from(wrappedSlides).where(eq(wrappedSlides.wrappedId, id)).orderBy(wrappedSlides.orderIndex);
    return reply.send({ ...wrap[0], slides });
  });

  // ── Delete: only the owner's Wrapped; never touches the source import ──
  fastify.delete('/api/wrapped/:id', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const wrap = await db.select().from(wrappedTable).where(eq(wrappedTable.id, id)).limit(1);
    if (wrap.length === 0) throw new AppError(404, 'Wrapped not found', 'NOT_FOUND');
    if (wrap[0].userId !== user.id) {
      throw new AppError(403, 'You do not have access to this wrapped', 'FORBIDDEN');
    }

    // wrapped_slides cascade via FK. The source import, chat messages and
    // memories are intentionally left untouched.
    await db.delete(wrappedTable).where(eq(wrappedTable.id, id));
    return reply.send({ success: true });
  });

  fastify.patch('/api/wrapped/:id', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };
    const body = request.body as { title?: unknown };
    if (typeof body?.title !== 'string') throw new AppError(422, 'A title is required.', 'VALIDATION_ERROR');
    const title = body.title.trim().replace(/\s+/g, ' ');
    if (!title || title.length > 80) throw new AppError(422, 'Use a title under 80 characters.', 'VALIDATION_ERROR');

    const wrap = await db.select({ id: wrappedTable.id, userId: wrappedTable.userId }).from(wrappedTable).where(eq(wrappedTable.id, id)).limit(1);
    if (wrap.length === 0) throw new AppError(404, 'Wrapped not found', 'NOT_FOUND');
    if (wrap[0].userId !== user.id) throw new AppError(403, 'You do not have access to this wrapped', 'FORBIDDEN');

    await db.update(wrappedTable).set({ title, updatedAt: new Date() }).where(eq(wrappedTable.id, id));
    return reply.send({ id, title });
  });

  // ── Download: PNG poster rendered from the persisted collection analytics ──
  fastify.get('/api/wrapped/:id/download', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const wrap = await db.select().from(wrappedTable).where(eq(wrappedTable.id, id)).limit(1);
    if (wrap.length === 0) throw new AppError(404, 'Wrapped not found', 'NOT_FOUND');
    if (wrap[0].userId !== user.id) {
      throw new AppError(403, 'You do not have access to this wrapped', 'FORBIDDEN');
    }
    if (wrap[0].status !== 'COMPLETED') {
      throw new AppError(409, 'This Wrapped is not ready for download yet.', 'WRAPPED_NOT_READY');
    }

    const analytics = (wrap[0].analytics || {}) as CollectionAnalytics;
    const snapshot = (wrap[0].participantSnapshot || {}) as ParticipantSnapshot;
    const participants = (snapshot.participants || []).map((p) => p.displayName);
    const title = wrap[0].title || 'Our Wrapped';

    const svg = buildWrappedPosterSvg(analytics, title, participants);
    const png = await sharp(Buffer.from(svg)).png().toBuffer();

    return reply
      .type('image/png')
      .header('Content-Disposition', `attachment; filename="memoryos-wrapped-${id}.png"`)
      .send(png);
  });

  fastify.get('/api/wrapped/:id/slides', async (request: AuthenticatedRequest, reply: any) => {
    if (!request.clerkUserId) throw new AppError(401, 'Unauthorized', 'AUTH_REQUIRED');
    const user = await getUser(request);
    const { id } = request.params as { id: string };

    const wrap = await db.select().from(wrappedTable).where(eq(wrappedTable.id, id)).limit(1);
    if (wrap.length === 0) throw new AppError(404, 'Wrapped not found', 'NOT_FOUND');

    if (wrap[0].userId !== user.id) {
      throw new AppError(403, 'You do not have access to this wrapped', 'FORBIDDEN');
    }

    const slides = await db.select().from(wrappedSlides).where(eq(wrappedSlides.wrappedId, id)).orderBy(wrappedSlides.orderIndex);
    return reply.send({ data: slides, meta: { total: slides.length } });
  });
}

