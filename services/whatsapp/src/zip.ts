import path from 'path';
import unzipper from 'unzipper';
import { decodeWhatsAppBuffer, type DecodeResult } from './decode';

type ZipDirectory = {
  files: Array<{
    path: string;
    type: string;
    uncompressedSize?: number;
    buffer: () => Promise<Buffer>;
  }>;
};

/**
 * Compressed uploads stay at the existing 50 MB multipart cap.
 * Entry count, per-file uncompressed size, and total uncompressed size are
 * enforced from archive metadata and again from bytes actually read.
 * Skipped and rejected entries still consume the entry and size budget.
 */
export const ZIP_LIMITS = {
  maxUploadBytes: 50 * 1024 * 1024,
  maxEntries: 500,
  maxEntryUncompressedBytes: 15 * 1024 * 1024,
  maxTotalUncompressedBytes: 80 * 1024 * 1024,
};

export type ZipLimits = typeof ZIP_LIMITS;

export class ZipLimitError extends Error {
  readonly code = 'ZIP_LIMIT_EXCEEDED';

  constructor(message: string) {
    super(message);
    this.name = 'ZipLimitError';
  }
}

export interface ZipBudget {
  entries: number;
  total: number;
}

export function noteZipEntry(budget: ZipBudget, declaredBytes: number, limits: ZipLimits = ZIP_LIMITS): void {
  budget.entries += 1;
  if (budget.entries > limits.maxEntries) {
    throw new ZipLimitError('This archive has too many files to import.');
  }
  const declared = Number.isFinite(declaredBytes) && declaredBytes > 0 ? declaredBytes : 0;
  if (declared > limits.maxEntryUncompressedBytes) {
    throw new ZipLimitError('A file in this archive is larger than the import limit.');
  }
  budget.total += declared;
  if (budget.total > limits.maxTotalUncompressedBytes) {
    throw new ZipLimitError('This archive expands to more data than MemoryOS can import.');
  }
}

export function noteZipActual(budget: ZipBudget, declaredBytes: number, actualBytes: number, limits: ZipLimits = ZIP_LIMITS): void {
  const declared = Number.isFinite(declaredBytes) && declaredBytes > 0 ? declaredBytes : 0;
  const actual = Number.isFinite(actualBytes) && actualBytes > 0 ? actualBytes : 0;
  if (actual > limits.maxEntryUncompressedBytes) {
    throw new ZipLimitError('A file in this archive is larger than the import limit.');
  }
  const extra = Math.max(0, actual - declared);
  budget.total += extra;
  if (budget.total > limits.maxTotalUncompressedBytes) {
    throw new ZipLimitError('This archive expands to more data than MemoryOS can import.');
  }
}

async function openZipBuffer(buffer: Buffer): Promise<ZipDirectory> {
  const open = (unzipper as unknown as { Open?: { buffer: (b: Buffer) => Promise<ZipDirectory> } }).Open;
  if (!open?.buffer) {
    throw new Error('ZIP_OPEN_UNAVAILABLE');
  }
  return open.buffer(buffer);
}

export interface ZipMediaEntry {
  filename: string;
  buffer: Buffer;
  size: number;
}

export interface ZipExtractDiagnostics {
  filesDiscovered: number;
  filesSupported: number;
  filesSkipped: number;
  filesStored: number;
  pathTraversalBlocked: number;
  chatTxtCandidates: number;
  skippedReasons: Record<string, number>;
}

export interface ZipExtractResult {
  text: string;
  filename: string;
  decode: DecodeResult;
  mediaEntries: ZipMediaEntry[];
  mediaFileCount: number;
  diagnostics: ZipExtractDiagnostics;
}

const MEDIA_PREFIX = /^(img|vid|aud|ptt|pst|stk|doc|file)-/i;

const MEDIA_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp',
  '.mp4', '.mov', '.avi', '.mkv', '.3gp',
  '.mp3', '.ogg', '.wav', '.m4a', '.opus', '.aac',
  '.pdf', '.doc', '.docx', '.xlsx', '.pptx',
]);

function bump(map: Record<string, number>, key: string) {
  map[key] = (map[key] || 0) + 1;
}

export function isSupportedWhatsAppMediaPath(filePath: string): boolean {
  const basename = path.basename(filePath).toLowerCase();
  if (MEDIA_PREFIX.test(basename)) return true;
  const ext = path.extname(basename);
  return MEDIA_EXTENSIONS.has(ext);
}

export function safeZipBasename(zipPath: string): string | null {
  const norm = zipPath.replace(/\\/g, '/');
  const parts = norm.split('/');
  if (parts.some((p) => p === '..')) return null;
  if (norm.startsWith('/') || /^[a-zA-Z]:/.test(norm)) return null;
  const base = parts.filter(Boolean).pop() || '';
  if (!base || base === '.' || base === '..') return null;
  return base;
}

function isLikelyWhatsAppChatFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (!lower.endsWith('.txt')) return false;
  const basename = path.basename(lower, '.txt');
  if (basename === 'chat') return true;
  if (basename.startsWith('whatsapp chat with')) return true;
  if (basename.includes('whatsapp')) return true;
  return false;
}

function scoreChatCandidate(filename: string): number {
  const lower = filename.toLowerCase();
  if (!lower.endsWith('.txt')) return -1;
  const basename = path.basename(lower, '.txt');
  if (basename === 'chat') return 100;
  if (basename.startsWith('whatsapp chat with')) return 90;
  if (basename.includes('whatsapp')) return 80;
  if (basename.includes('chat')) return 70;
  if (basename.includes('message')) return 60;
  return 50;
}

function shouldIgnoreZipPath(zipPath: string): boolean {
  const norm = zipPath.replace(/\\/g, '/');
  if (norm.includes('__MACOSX')) return true;
  const base = path.basename(norm);
  if (base.startsWith('._')) return true;
  return false;
}

/**
 * Extract chat TXT + media from a WhatsApp ZIP using the central directory
 * (Open.buffer). Avoids unzipper.Parse() entry races that drop media buffers.
 */
export async function extractWhatsAppZip(buffer: Buffer, limits: ZipLimits = ZIP_LIMITS): Promise<ZipExtractResult> {
  if (buffer.length > limits.maxUploadBytes) {
    throw new ZipLimitError('This archive is larger than the 50 MB upload limit.');
  }
  const budget: ZipBudget = { entries: 0, total: 0 };
  const diagnostics: ZipExtractDiagnostics = {
    filesDiscovered: 0,
    filesSupported: 0,
    filesSkipped: 0,
    filesStored: 0,
    pathTraversalBlocked: 0,
    chatTxtCandidates: 0,
    skippedReasons: {},
  };

  const directory = await openZipBuffer(buffer);
  const files = directory.files || [];

  const txtFiles: Array<{ path: string; file: (typeof files)[number] }> = [];
  const mediaEntries: ZipMediaEntry[] = [];
  let mediaFileCount = 0;

  for (const file of files) {
    const zipPath = String(file.path || '');
    if (file.type === 'Directory') continue;
    diagnostics.filesDiscovered += 1;
    const declared = Number(file.uncompressedSize ?? 0);
    noteZipEntry(budget, declared, limits);

    if (shouldIgnoreZipPath(zipPath)) {
      diagnostics.filesSkipped += 1;
      bump(diagnostics.skippedReasons, 'macos_metadata');
      continue;
    }

    const basename = safeZipBasename(zipPath);
    if (!basename) {
      diagnostics.pathTraversalBlocked += 1;
      diagnostics.filesSkipped += 1;
      bump(diagnostics.skippedReasons, 'path_traversal');
      continue;
    }

    const lower = basename.toLowerCase();
    if (lower.endsWith('.txt')) {
      txtFiles.push({ path: zipPath, file });
      continue;
    }

    mediaFileCount += 1;
    if (!isSupportedWhatsAppMediaPath(basename)) {
      diagnostics.filesSkipped += 1;
      bump(diagnostics.skippedReasons, 'unsupported_type');
      continue;
    }

    diagnostics.filesSupported += 1;
    const entryData: Buffer = await file.buffer();
    noteZipActual(budget, declared, entryData.length, limits);
    mediaEntries.push({
      filename: basename,
      buffer: entryData,
      size: entryData.length,
    });
    diagnostics.filesStored += 1;
  }

  diagnostics.chatTxtCandidates = txtFiles.length;
  const chatCandidates = txtFiles.filter((e) => isLikelyWhatsAppChatFilename(e.path));
  const pool = chatCandidates.length > 0 ? chatCandidates : txtFiles;

  if (pool.length === 0) {
    throw new Error('WHATSAPP_CHAT_FILE_NOT_FOUND');
  }

  pool.sort((a, b) => scoreChatCandidate(b.path) - scoreChatCandidate(a.path));
  const selected = pool[0];
  const chatBuf: Buffer = await selected.file.buffer();
  noteZipActual(budget, Number(selected.file.uncompressedSize ?? 0), chatBuf.length, limits);
  const decode = decodeWhatsAppBuffer(chatBuf);
  const trimmed = decode.text.trim();
  if (!trimmed) {
    throw new Error('WHATSAPP_CHAT_EMPTY');
  }

  return {
    text: trimmed,
    filename: selected.path,
    decode,
    mediaEntries,
    mediaFileCount,
    diagnostics,
  };
}
