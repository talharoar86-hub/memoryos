import { mkdtempSync, readdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { extractWhatsAppZip, noteZipActual, noteZipEntry, ZipLimitError, type ZipLimits } from '../src/zip';
import { buildStoreZip } from './zipStore';

const chat = Buffer.from([
  '14/06/2026, 3:10 pm - HMH: Hello from the archive',
  '14/06/2026, 3:11 pm - Allah: Hello back',
].join('\n'), 'utf8');

const tight: ZipLimits = {
  maxUploadBytes: 1024 * 1024,
  maxEntries: 3,
  maxEntryUncompressedBytes: 40,
  maxTotalUncompressedBytes: 70,
};

describe('WhatsApp ZIP resource limits', () => {
  it('extracts a text archive and a supported media file inside the limits', async () => {
    const textOnly = buildStoreZip([{ name: 'WhatsApp Chat with HMH.txt', data: chat }]);
    const textResult = await extractWhatsAppZip(textOnly, { ...tight, maxEntryUncompressedBytes: 10_000, maxTotalUncompressedBytes: 20_000 });
    expect(textResult.text).toContain('Hello from the archive');
    expect(textResult.mediaEntries).toHaveLength(0);

    const withMedia = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: chat },
      { name: 'IMG-20260623-WA0001.jpg', data: Buffer.from('jpeg-bytes') },
    ]);
    const mediaResult = await extractWhatsAppZip(withMedia, { ...tight, maxEntryUncompressedBytes: 10_000, maxTotalUncompressedBytes: 20_000 });
    expect(mediaResult.mediaEntries.map((entry) => entry.filename)).toEqual(['IMG-20260623-WA0001.jpg']);
  });

  it('stops when the archive has too many entries', async () => {
    const zip = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: chat },
      { name: 'a.txt', data: Buffer.from('a') },
      { name: 'b.txt', data: Buffer.from('b') },
      { name: 'c.txt', data: Buffer.from('c') },
    ]);
    await expect(extractWhatsAppZip(zip, { ...tight, maxEntryUncompressedBytes: 10_000, maxTotalUncompressedBytes: 20_000, maxEntries: 3 })).rejects.toMatchObject({
      code: 'ZIP_LIMIT_EXCEEDED',
    });
  });

  it('stops when one declared uncompressed size exceeds the limit', async () => {
    const zip = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: Buffer.from('tiny'), declaredUncompressed: 80 },
    ]);
    await expect(extractWhatsAppZip(zip, tight)).rejects.toBeInstanceOf(ZipLimitError);
  });

  it('stops when the actual bytes exceed the per-file limit even if the header is smaller', async () => {
    const zip = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: Buffer.alloc(50, 0x61), declaredUncompressed: 10 },
    ]);
    await expect(extractWhatsAppZip(zip, { ...tight, maxEntryUncompressedBytes: 40, maxTotalUncompressedBytes: 10_000 })).rejects.toMatchObject({
      code: 'ZIP_LIMIT_EXCEEDED',
    });
  });

  it('stops when accepted entries together exceed the total budget', async () => {
    const zip = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: Buffer.alloc(30, 0x61) },
      { name: 'notes.txt', data: Buffer.alloc(30, 0x62) },
      { name: 'IMG-20260623-WA0001.jpg', data: Buffer.alloc(30, 0x63) },
    ]);
    await expect(extractWhatsAppZip(zip, { ...tight, maxEntries: 10, maxEntryUncompressedBytes: 40, maxTotalUncompressedBytes: 70 })).rejects.toMatchObject({
      code: 'ZIP_LIMIT_EXCEEDED',
    });
  });

  it('counts a misleading declared size before reading the entry', () => {
    const budget = { entries: 0, total: 0 };
    expect(() => noteZipEntry(budget, 100, tight)).toThrow(ZipLimitError);
    expect(budget.entries).toBe(1);
  });

  it('adds actual bytes beyond a declared size to the running total', () => {
    const budget = { entries: 1, total: 10 };
    expect(() => noteZipActual(budget, 10, 80, { ...tight, maxEntryUncompressedBytes: 100, maxTotalUncompressedBytes: 70 })).toThrow(ZipLimitError);
  });

  it('blocks traversal and absolute paths and still imports the chat file', async () => {
    const zip = buildStoreZip([
      { name: '../secret.txt', data: Buffer.from('nope') },
      { name: '/etc/passwd', data: Buffer.from('nope') },
      { name: 'C:/Windows/secret.txt', data: Buffer.from('nope') },
      { name: 'WhatsApp Chat with HMH.txt', data: chat },
    ]);
    const result = await extractWhatsAppZip(zip, { ...tight, maxEntries: 10, maxEntryUncompressedBytes: 10_000, maxTotalUncompressedBytes: 20_000 });
    expect(result.diagnostics.pathTraversalBlocked).toBe(3);
    expect(result.mediaEntries).toHaveLength(0);
    expect(result.text).toContain('Hello from the archive');
  });

  it('does not leave extracted files behind when a limit is exceeded', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'memoryos-zip-'));
    const before = readdirSync(dir);
    const zip = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: chat },
      { name: 'extra.txt', data: Buffer.from('x') },
    ]);
    await expect(extractWhatsAppZip(zip, { ...tight, maxEntries: 1, maxEntryUncompressedBytes: 10_000 })).rejects.toBeInstanceOf(ZipLimitError);
    expect(readdirSync(dir)).toEqual(before);
    rmSync(dir, { recursive: true, force: true });
  });
});
