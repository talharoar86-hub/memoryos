import { stripWhatsAppControls } from './decode';

export { decodeWhatsAppBuffer, stripWhatsAppControls, type DecodeResult } from './decode';
export {
  extractWhatsAppZip,
  isSupportedWhatsAppMediaPath,
  noteZipActual,
  noteZipEntry,
  safeZipBasename,
  ZIP_LIMITS,
  ZipLimitError,
  type ZipBudget,
  type ZipExtractResult,
  type ZipExtractDiagnostics,
  type ZipLimits,
  type ZipMediaEntry,
} from './zip';

export type MessageType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT' | 'STICKER' | 'SYSTEM' | 'UNKNOWN';

export interface ChatParticipant {
  id: string;
  displayName: string;
  normalizedName: string;
  messageCount: number;
  firstMessageAt: Date | null;
  lastMessageAt: Date | null;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  messageText: string | null;
  sentAt: Date;
  messageType: MessageType;
  mediaReference: string | null;
  replyReference: string | null;
  metadata: Record<string, any>;
}

export interface ParsedChat {
  participants: ChatParticipant[];
  messages: ChatMessage[];
  messageCount: number;
  participantCount: number;
  firstMessageAt: Date | null;
  lastMessageAt: Date | null;
  parseWarnings: string[];
}

export interface ParsedMessage {
  timestamp: Date;
  speaker: string;
  text: string;
}

export interface LegacyParsedChat {
  messages: ParsedMessage[];
  analytics: {
    messageCount: Record<string, number>;
    emojiCount: Record<string, number>;
    activeHours: Record<number, number>;
    streakDays: number;
  };
}

const TIME_PART = String.raw`(\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u00A0\u202F]*[aApP][mM])?)`;
const DATE_PART = String.raw`(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})`;

const ANDROID_LINE = new RegExp(
  `^${DATE_PART},\\s*${TIME_PART}\\s+[-\\u2013\\u2014]\\s+(.*)$`,
);
const IOS_LINE = new RegExp(
  `^\\[${DATE_PART},?\\s*${TIME_PART}\\]\\s+(.*)$`,
);

const WHATSAPP_PATTERNS = [
  new RegExp(`^${DATE_PART},?\\s+${TIME_PART}\\s+-\\s+([^:]+):\\s+(.*)$`),
  new RegExp(`^\\[${DATE_PART},?\\s+${TIME_PART}\\]\\s+([^:]+):\\s+(.*)$`),
];

const SYSTEM_MESSAGE_REGEX = /^(Messages and calls are end-to-end encrypted|created group|added|left|changed|removed|Security code changed|Group settings changed|.+? was added|.+? left|.+? removed|.+? changed)/i;

const ATTACHED_FILENAME =
  /(?:<attached:\s*([^>]+)>|((?:IMG|VID|AUD|PTT|STK|DOC|FILE)-[\w-]+\.(?:jpg|jpeg|png|gif|webp|mp4|mov|3gp|opus|ogg|m4a|mp3|pdf|docx?|xlsx|pptx)))/i;

function parseDateTime(dateStr: string, timeStr: string): Date {
  const dateParts = dateStr.split(/[\/.\-]/);
  let day = parseInt(dateParts[0], 10);
  let month = parseInt(dateParts[1], 10) - 1;
  let year = parseInt(dateParts[2], 10);
  if (year < 100) year += 2000;

  const normalizedTime = timeStr.replace(/[\u00A0\u202F]/g, ' ');
  const isPM = normalizedTime.toLowerCase().includes('pm');
  const isAM = normalizedTime.toLowerCase().includes('am');
  const cleanTime = normalizedTime.replace(/[aApP][mM]/, '').trim();
  const timeParts = cleanTime.split(':');
  let hours = parseInt(timeParts[0], 10);
  const minutes = parseInt(timeParts[1], 10);
  const seconds = timeParts[2] ? parseInt(timeParts[2], 10) : 0;

  if (isPM && hours < 12) hours += 12;
  if (isAM && hours === 12) hours = 0;

  let date = new Date(year, month, day, hours, minutes, seconds);
  if (isNaN(date.getTime())) {
    date = new Date(year, day, month, hours, minutes, seconds);
  }

  return isNaN(date.getTime()) ? new Date() : date;
}

function detectMessageType(text: string, mediaFilename: string | null): MessageType {
  if (!text && !mediaFilename) return 'UNKNOWN';
  if (SYSTEM_MESSAGE_REGEX.test(text)) return 'SYSTEM';
  if (mediaFilename) {
    const upper = mediaFilename.toUpperCase();
    if (upper.startsWith('IMG-') || /\.(jpe?g|png|gif|webp|bmp)$/i.test(mediaFilename)) return 'IMAGE';
    if (upper.startsWith('VID-') || /\.(mp4|mov|avi|mkv|3gp)$/i.test(mediaFilename)) return 'VIDEO';
    if (upper.startsWith('AUD-') || upper.startsWith('PTT-') || /\.(opus|ogg|m4a|mp3|wav|aac)$/i.test(mediaFilename)) return 'AUDIO';
    if (upper.startsWith('STK-')) return 'STICKER';
    if (upper.startsWith('DOC-') || upper.startsWith('FILE-')) return 'DOCUMENT';
  }
  if (/<Media omitted>|image omitted|video omitted|audio omitted|document omitted|sticker omitted|GIF omitted/i.test(text)) {
    if (/image/i.test(text)) return 'IMAGE';
    if (/video/i.test(text)) return 'VIDEO';
    if (/audio/i.test(text)) return 'AUDIO';
    if (/document/i.test(text)) return 'DOCUMENT';
    if (/sticker/i.test(text) || /gif/i.test(text)) return 'STICKER';
    return 'UNKNOWN';
  }
  if (/\(file attached\)/i.test(text) && mediaFilename) {
    return detectMessageType('', mediaFilename);
  }
  return 'TEXT';
}

export function extractMediaReference(text: string): string | null {
  if (!text) return null;
  const attached = text.match(ATTACHED_FILENAME);
  if (attached) {
    const name = (attached[1] || attached[2] || '').trim();
    return name || null;
  }
  const omitted = text.match(/(image|video|audio|document|sticker|gif)\s*omitted/i);
  if (omitted) return omitted[0].toLowerCase();
  if (/<Media omitted>/i.test(text)) return '<media omitted>';
  return null;
}

function extractReplyReference(text: string): string | null {
  if (!text.includes(' replied to ') || !text.includes('"')) {
    return null;
  }
  const match = text.match(/"([^"]+)"/);
  if (match) {
    return match[1];
  }
  return null;
}

function normalizeParticipantName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function looksLikeMessageStart(line: string): { dateStr: string; timeStr: string; rest: string } | null {
  const android = line.match(ANDROID_LINE);
  if (android) {
    return { dateStr: android[1], timeStr: android[2], rest: android[3] };
  }
  const ios = line.match(IOS_LINE);
  if (ios) {
    return { dateStr: ios[1], timeStr: ios[2], rest: ios[3] };
  }
  return null;
}

function splitSenderAndText(rest: string): { sender: string; text: string; system: boolean } {
  const colon = rest.match(/^([^:]+):\s?(.*)$/);
  if (!colon) {
    return { sender: '', text: rest, system: true };
  }
  return { sender: colon[1].trim(), text: colon[2], system: false };
}

export function parseWhatsAppChat(rawText: string): LegacyParsedChat {
  const lines = stripWhatsAppControls(rawText).split(/\r?\n/);
  const messages: ParsedMessage[] = [];

  for (const line of lines) {
    let matched = false;
    for (const pattern of WHATSAPP_PATTERNS) {
      const match = line.match(pattern);
      if (match) {
        const [_, dateStr, timeStr, speaker, text] = match;
        const parsedDate = parseDateTime(dateStr, timeStr);
        messages.push({
          timestamp: parsedDate,
          speaker: speaker.trim(),
          text: text.trim(),
        });
        matched = true;
        break;
      }
    }

    if (!matched && messages.length > 0 && line.trim().length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (!looksLikeMessageStart(line.trim())) {
        lastMsg.text += '\n' + line.trim();
      }
    }
  }

  return {
    messages,
    analytics: calculateAnalytics(messages),
  };
}

export function parseWhatsAppChatV2(rawText: string, filename: string): ParsedChat {
  const lines = stripWhatsAppControls(rawText).split(/\r?\n/);
  const messages: ChatMessage[] = [];
  const participantsMap = new Map<string, ChatParticipant>();
  const parseWarnings: string[] = [];
  let messageIdCounter = 0;
  let droppedLines = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.replace(/\u00A0/g, ' ').trimEnd();
    if (!line.trim()) continue;

    const header = looksLikeMessageStart(line.trim());
    if (!header) {
      if (messages.length > 0) {
        const last = messages[messages.length - 1];
        last.messageText = `${last.messageText || ''}\n${line.trim()}`.replace(/^\n/, '');
        if (last.metadata && typeof last.metadata === 'object') {
          last.metadata.rawLine = `${last.metadata.rawLine || ''}\n${line}`;
        }
      } else {
        droppedLines += 1;
      }
      continue;
    }

    const { sender, text, system } = splitSenderAndText(header.rest);
    const sentAt = parseDateTime(header.dateStr, header.timeStr);
    const mediaReference = extractMediaReference(text);
    const filenameRef = mediaReference && !/omitted/i.test(mediaReference) ? mediaReference : null;
    const messageType = system || (!sender && SYSTEM_MESSAGE_REGEX.test(text))
      ? 'SYSTEM'
      : detectMessageType(text, filenameRef);
    const replyReference = extractReplyReference(text);
    const senderName = system ? '' : sender;

    if (senderName && messageType !== 'SYSTEM') {
      const participantKey = normalizeParticipantName(senderName);
      let participant = participantsMap.get(participantKey);
      if (!participant) {
        participant = {
          id: `participant-${participantsMap.size}`,
          displayName: senderName,
          normalizedName: participantKey,
          messageCount: 0,
          firstMessageAt: null,
          lastMessageAt: null,
        };
        participantsMap.set(participantKey, participant);
      }
      participant.messageCount++;
      if (!participant.firstMessageAt || sentAt < participant.firstMessageAt) {
        participant.firstMessageAt = sentAt;
      }
      if (!participant.lastMessageAt || sentAt > participant.lastMessageAt) {
        participant.lastMessageAt = sentAt;
      }
    }

    messages.push({
      id: `msg-${messageIdCounter++}`,
      senderName: senderName || 'System',
      messageText: text,
      sentAt,
      messageType,
      mediaReference,
      replyReference,
      metadata: {
        rawLine: line,
        filename,
        associationStatus: filenameRef ? 'filename' : mediaReference ? 'omitted_unassociated' : 'none',
      },
    });
  }

  if (droppedLines > 0) {
    parseWarnings.push(`unparsed_leading_lines=${droppedLines}`);
  }

  const participants = Array.from(participantsMap.values());
  const firstMessageAt = messages.length > 0 ? messages[0].sentAt : null;
  const lastMessageAt = messages.length > 0 ? messages[messages.length - 1].sentAt : null;

  return {
    participants,
    messages,
    messageCount: messages.length,
    participantCount: participants.length,
    firstMessageAt,
    lastMessageAt,
    parseWarnings,
  };
}

export function calculateAnalytics(messages: ParsedMessage[]) {
  const messageCount: Record<string, number> = {};
  const emojiCount: Record<string, number> = {};
  const activeHours: Record<number, number> = {};
  const datesSet = new Set<string>();

  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F9FF}]/gu;

  for (const msg of messages) {
    messageCount[msg.speaker] = (messageCount[msg.speaker] || 0) + 1;

    const emojis = msg.text.match(emojiRegex);
    if (emojis) {
      for (const emoji of emojis) {
        emojiCount[emoji] = (emojiCount[emoji] || 0) + 1;
      }
    }

    const hour = msg.timestamp.getHours();
    activeHours[hour] = (activeHours[hour] || 0) + 1;

    const dateStr = msg.timestamp.toISOString().split('T')[0];
    datesSet.add(dateStr);
  }

  return {
    messageCount,
    emojiCount,
    activeHours,
    streakDays: calculateStreak(Array.from(datesSet)),
  };
}

function calculateStreak(dates: string[]): number {
  if (dates.length === 0) return 0;

  const sortedDates = dates.map(d => new Date(d).getTime()).sort((a, b) => a - b);
  let maxStreak = 1;
  let currentStreak = 1;
  const oneDayMs = 24 * 60 * 60 * 1000;

  for (let i = 1; i < sortedDates.length; i++) {
    const diff = sortedDates[i] - sortedDates[i - 1];
    if (diff <= oneDayMs + 1000) {
      if (diff > 0) {
        currentStreak++;
      }
    } else {
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
      }
      currentStreak = 1;
    }
  }

  return Math.max(maxStreak, currentStreak);
}
