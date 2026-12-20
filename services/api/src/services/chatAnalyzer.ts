/**
 * Chat Analytics Computation
 * Computes real analytics from chat messages for use in AI prompts.
 */
import { db } from '../lib/db';
import { chatMessages, chatMedia } from '@memoryos/database/src/schema';
import { eq } from 'drizzle-orm';

export interface ChatAnalytics {
  messageCount: number;
  activeDays: number;
  longestConversation: number;
  topEmoji: string | null;
  topMonth: string | null;
  favoriteHour: string | null;
  mediaCount: number;
  photoCount: number;
  videoCount: number;
  audioCount: number;
  documentCount: number;
  participantCount: number;
  messagesPerDay: number;
  busiestDay: string | null;
  busiestHour: number | null;
  longestStreak: number;
  firstMessageAt: Date | null;
  lastMessageAt: Date | null;
}

const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F9FF}]/gu;

export async function computeChatAnalytics(importId: string): Promise<ChatAnalytics> {
  const messages = await db.select().from(chatMessages).where(eq(chatMessages.importId, importId));
  const mediaRecords = await db.select().from(chatMedia).where(eq(chatMedia.importId, importId));

  if (messages.length === 0) {
    return {
      messageCount: 0, activeDays: 0, longestConversation: 0, topEmoji: null,
      topMonth: null, favoriteHour: null, mediaCount: 0, photoCount: 0,
      videoCount: 0, audioCount: 0, documentCount: 0, participantCount: 0,
      messagesPerDay: 0, busiestDay: null, busiestHour: null, longestStreak: 0,
      firstMessageAt: null, lastMessageAt: null,
    };
  }

  const datesSet = new Set<string>();
  const hourCounts: Record<number, number> = {};
  const dayCounts: Record<string, number> = {};
  const monthCounts: Record<string, number> = {};
  const emojiCounts: Record<string, number> = {};
  let firstMessageAt: Date | null = null;
  let lastMessageAt: Date | null = null;

  for (const msg of messages) {
    const sentAt = new Date(msg.sentAt);
    if (!firstMessageAt || sentAt < firstMessageAt) firstMessageAt = sentAt;
    if (!lastMessageAt || sentAt > lastMessageAt) lastMessageAt = sentAt;

    const dateStr = sentAt.toISOString().split('T')[0];
    datesSet.add(dateStr);
    dayCounts[dateStr] = (dayCounts[dateStr] || 0) + 1;

    const hour = sentAt.getHours();
    hourCounts[hour] = (hourCounts[hour] || 0) + 1;

    const month = sentAt.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
    monthCounts[month] = (monthCounts[month] || 0) + 1;

    const text = msg.messageText || '';
    const emojis = text.match(EMOJI_REGEX);
    if (emojis) {
      for (const emoji of emojis) {
        emojiCounts[emoji] = (emojiCounts[emoji] || 0) + 1;
      }
    }
  }

  const activeDays = datesSet.size;
  const messageCount = messages.length;
  const participantCount = new Set(messages.map(m => m.senderName).filter(Boolean)).size;
  const messagesPerDay = Math.round(messageCount / Math.max(activeDays, 1));
  const topEmoji = Object.entries(emojiCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || null;
  const topMonth = Object.entries(monthCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || null;
  const favHourNum = Object.entries(hourCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || null;
  const favoriteHour = favHourNum !== null ? `${favHourNum}:00` : null;
  const busiestDay = Object.entries(dayCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || null;
  const busiestHour = favHourNum !== null ? parseInt(favHourNum) : null;

  // Longest conversation (messages within 30-min gaps)
  const sortedMessages = [...messages].sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());
  let longestConversation = 0;
  let currentConversation = 1;
  let lastTime = sortedMessages.length > 0 ? new Date(sortedMessages[0].sentAt).getTime() : 0;
  const THIRTY_MIN = 30 * 60 * 1000;

  for (let i = 1; i < sortedMessages.length; i++) {
    const currTime = new Date(sortedMessages[i].sentAt).getTime();
    if (currTime - lastTime <= THIRTY_MIN) {
      currentConversation++;
    } else {
      longestConversation = Math.max(longestConversation, currentConversation);
      currentConversation = 1;
    }
    lastTime = currTime;
  }
  longestConversation = Math.max(longestConversation, currentConversation);

  // Longest streak (consecutive days)
  const sortedDates = [...datesSet].sort();
  let longestStreak = sortedDates.length > 0 ? 1 : 0;
  let currentStreak = 1;
  const ONE_DAY = 24 * 60 * 60 * 1000;
  for (let i = 1; i < sortedDates.length; i++) {
    const diff = new Date(sortedDates[i]).getTime() - new Date(sortedDates[i - 1]).getTime();
    if (diff <= ONE_DAY + 1000) {
      if (diff > 0) currentStreak++;
    } else {
      longestStreak = Math.max(longestStreak, currentStreak);
      currentStreak = 1;
    }
  }
  longestStreak = Math.max(longestStreak, currentStreak);

  const photoCount = mediaRecords.filter(m => m.mediaType === 'image').length;
  const videoCount = mediaRecords.filter(m => m.mediaType === 'video').length;
  const audioCount = mediaRecords.filter(m => m.mediaType === 'audio').length;
  const documentCount = mediaRecords.filter(m => m.mediaType === 'document').length;

  return {
    messageCount, activeDays, longestConversation, topEmoji, topMonth, favoriteHour,
    mediaCount: mediaRecords.length, photoCount, videoCount, audioCount, documentCount,
    participantCount, messagesPerDay, busiestDay, busiestHour, longestStreak,
    firstMessageAt, lastMessageAt,
  };
}
