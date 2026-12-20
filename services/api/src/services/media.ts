/**
 * Media Extraction & Storage Service
 * Handles extraction of WhatsApp media files from ZIP archives,
 * stores them, and creates chat_media records.
 */
import * as path from 'path';
import { db } from '../lib/db';
import { chatMedia, chatMessages } from '@memoryos/database/src/schema';
import { eq } from 'drizzle-orm';
import { createStorageProvider, type UploadedFile } from '@memoryos/storage';

const MEDIA_STORAGE_DIR = path.join(__dirname, '../../../../temp/storage/media');
const storageProvider = createStorageProvider({
  provider: process.env.STORAGE_PROVIDER,
  localBasePath: MEDIA_STORAGE_DIR,
});

const EXTENSION_MAP: Record<string, { mediaType: string; mimeType: string }> = {
  '.jpg': { mediaType: 'image', mimeType: 'image/jpeg' },
  '.jpeg': { mediaType: 'image', mimeType: 'image/jpeg' },
  '.png': { mediaType: 'image', mimeType: 'image/png' },
  '.gif': { mediaType: 'image', mimeType: 'image/gif' },
  '.webp': { mediaType: 'image', mimeType: 'image/webp' },
  '.bmp': { mediaType: 'image', mimeType: 'image/bmp' },
  '.mp4': { mediaType: 'video', mimeType: 'video/mp4' },
  '.mov': { mediaType: 'video', mimeType: 'video/quicktime' },
  '.avi': { mediaType: 'video', mimeType: 'video/x-msvideo' },
  '.mkv': { mediaType: 'video', mimeType: 'video/x-matroska' },
  '.3gp': { mediaType: 'video', mimeType: 'video/3gpp' },
  '.mp3': { mediaType: 'audio', mimeType: 'audio/mpeg' },
  '.ogg': { mediaType: 'audio', mimeType: 'audio/ogg' },
  '.wav': { mediaType: 'audio', mimeType: 'audio/wav' },
  '.m4a': { mediaType: 'audio', mimeType: 'audio/mp4' },
  '.opus': { mediaType: 'audio', mimeType: 'audio/opus' },
  '.aac': { mediaType: 'audio', mimeType: 'audio/aac' },
  '.pdf': { mediaType: 'document', mimeType: 'application/pdf' },
  '.doc': { mediaType: 'document', mimeType: 'application/msword' },
  '.docx': { mediaType: 'document', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  '.xlsx': { mediaType: 'document', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  '.pptx': { mediaType: 'document', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  '.txt': { mediaType: 'document', mimeType: 'text/plain' },
};

export interface MediaExtractionEntry {
  filename: string;
  buffer: Buffer;
  size: number;
}

export interface ExtractedMediaResult {
  stored: number;
  failed: number;
  records: Array<{
    id: string;
    originalFilename: string;
    mediaType: string;
    storageReference: string | null;
  }>;
}

export function getMediaTypeFromFilename(filename: string): { mediaType: string; mimeType: string } {
  const ext = path.extname(filename).toLowerCase();
  return EXTENSION_MAP[ext] || { mediaType: 'other', mimeType: 'application/octet-stream' };
}

export function isWhatsAppMediaFile(filename: string): boolean {
  const basename = path.basename(filename).toLowerCase();
  if (/^(img|vid|aud|ptt|pst|stk|doc|file)-/i.test(basename)) return true;
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.txt') return false;
  return !!EXTENSION_MAP[ext];
}

export function filenameFromMediaReference(mediaReference: string | null | undefined): string | null {
  if (!mediaReference) return null;
  if (/omitted/i.test(mediaReference)) return null;
  const base = path.basename(mediaReference.trim());
  return base || null;
}

export function associateChatMediaToMessages(
  media: Array<{ id: string; originalFilename: string; messageId: string | null }>,
  messages: Array<{ id: string; mediaReference: string | null }>,
): Array<{ mediaId: string; messageId: string }> {
  const unusedByFilename = new Map<string, string[]>();
  for (const msg of messages) {
    const filename = filenameFromMediaReference(msg.mediaReference);
    if (!filename) continue;
    const list = unusedByFilename.get(filename) || [];
    list.push(msg.id);
    unusedByFilename.set(filename, list);
    unusedByFilename.set(filename.toLowerCase(), list);
  }

  const links: Array<{ mediaId: string; messageId: string }> = [];
  const usedMessages = new Set<string>();
  for (const row of media) {
    if (row.messageId) continue;
    const base = path.basename(row.originalFilename);
    const candidates = unusedByFilename.get(base) || unusedByFilename.get(base.toLowerCase()) || [];
    const messageId = candidates.find((id) => !usedMessages.has(id));
    if (!messageId) continue;
    usedMessages.add(messageId);
    links.push({ mediaId: row.id, messageId });
  }
  return links;
}

async function storeMediaFile(
  importId: string,
  entry: MediaExtractionEntry
): Promise<{ id: string; originalFilename: string; mediaType: string; storageReference: string | null } | null> {
  try {
    const { mediaType, mimeType } = getMediaTypeFromFilename(entry.filename);
    const storageKey = `imports/${importId}/${entry.filename}`;
    const uploadedFile: UploadedFile = {
      filename: entry.filename,
      buffer: entry.buffer,
      size: entry.size,
      mimeType,
    };
    const storageObj = await storageProvider.upload(uploadedFile, storageKey);
    const record = await db.insert(chatMedia).values({
      importId,
      originalFilename: entry.filename,
      mediaType,
      mimeType,
      storageReference: storageObj.key,
      sizeBytes: entry.size,
      processingStatus: 'PROCESSED',
    }).returning();
    if (record.length > 0) {
      return {
        id: record[0].id,
        originalFilename: record[0].originalFilename,
        mediaType: record[0].mediaType,
        storageReference: record[0].storageReference,
      };
    }
    return null;
  } catch (err) {
    console.error(`[media] Failed to store ${entry.filename}:`, (err as Error).message);
    return null;
  }
}

export async function extractAndStoreMedia(
  importId: string,
  mediaEntries: MediaExtractionEntry[]
): Promise<ExtractedMediaResult> {
  const result: ExtractedMediaResult = { stored: 0, failed: 0, records: [] };
  for (const entry of mediaEntries) {
    const stored = await storeMediaFile(importId, entry);
    if (stored) {
      result.stored++;
      result.records.push(stored);
    } else {
      result.failed++;
    }
  }
  return result;
}

export async function getChatMediaForImport(importId: string) {
  return db.select().from(chatMedia).where(eq(chatMedia.importId, importId));
}

export async function getChatMediaByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const results: Array<any> = [];
  for (const id of ids) {
    const found = await db.select().from(chatMedia).where(eq(chatMedia.id, id));
    if (found.length > 0) results.push(found[0]);
  }
  return results;
}

export async function linkChatMediaToMessages(importId: string): Promise<{ linked: number; unmatched: number }> {
  const [mediaRows, messageRows] = await Promise.all([
    db.select().from(chatMedia).where(eq(chatMedia.importId, importId)),
    db.select({
      id: chatMessages.id,
      mediaReference: chatMessages.mediaReference,
    }).from(chatMessages).where(eq(chatMessages.importId, importId)),
  ]);
  const links = associateChatMediaToMessages(mediaRows, messageRows);
  for (const link of links) {
    await db.update(chatMedia).set({ messageId: link.messageId }).where(eq(chatMedia.id, link.mediaId));
  }
  const unmatched = mediaRows.filter((row) => !row.messageId && !links.some((l) => l.mediaId === row.id)).length;
  return { linked: links.length, unmatched };
}
