import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LocalStorageProvider } from '../src/local';
import { resolveContainedPath } from '../src/containment';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEST_STORAGE_DIR = path.join(__dirname, '../../../../temp/test-storage');

describe('LocalStorageProvider', () => {
  let provider: LocalStorageProvider;

  beforeEach(() => {
    if (!fs.existsSync(TEST_STORAGE_DIR)) {
      fs.mkdirSync(TEST_STORAGE_DIR, { recursive: true });
    }
    provider = new LocalStorageProvider(TEST_STORAGE_DIR);
  });

  it('should upload and retrieve a file', async () => {
    const buffer = Buffer.from('test content');
    const result = await provider.upload({
      filename: 'test.txt',
      mimeType: 'text/plain',
      size: buffer.length,
      buffer,
    }, 'test/key.txt');

    expect(result.key).toBe('test/key.txt');
    expect(result.filename).toBe('test.txt');
    expect(result.size).toBe(buffer.length);

    const retrieved = await provider.retrieve('test/key.txt');
    expect(retrieved).toEqual(buffer);
  });

  it('should return null for missing file', async () => {
    const result = await provider.retrieve('nonexistent.txt');
    expect(result).toBeNull();
  });

  it('should delete a file', async () => {
    const buffer = Buffer.from('delete me');
    await provider.upload({
      filename: 'delete.txt',
      mimeType: 'text/plain',
      size: buffer.length,
      buffer,
    }, 'delete.txt');

    await provider.delete('delete.txt');
    const result = await provider.retrieve('delete.txt');
    expect(result).toBeNull();
  });

  it('should check file existence', async () => {
    const buffer = Buffer.from('exists');
    await provider.upload({
      filename: 'exists.txt',
      mimeType: 'text/plain',
      size: buffer.length,
      buffer,
    }, 'exists.txt');

    expect(await provider.exists('exists.txt')).toBe(true);
    expect(await provider.exists('nonexistent.txt')).toBe(false);
  });
});

describe('LocalStorageProvider path containment', () => {
  let root: string;
  let outsideFile: string;
  let provider: LocalStorageProvider;
  const marker = 'outside-marker';

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-storage-'));
    outsideFile = path.join(os.tmpdir(), `mos-outside-${Date.now()}-${Math.random().toString(16).slice(2)}.txt`);
    fs.writeFileSync(outsideFile, marker);
    provider = new LocalStorageProvider(root);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
    if (fs.existsSync(outsideFile)) fs.rmSync(outsideFile, { force: true });
  });

  it('stores and reads a nested key inside the root', async () => {
    const body = Buffer.from('avatar-ok');
    await provider.upload({
      filename: 'ok.jpg',
      mimeType: 'image/jpeg',
      size: body.length,
      buffer: body,
    }, 'avatars/user/ok.jpg');

    const retrieved = await provider.retrieve('avatars/user/ok.jpg');
    expect(retrieved?.toString()).toBe('avatar-ok');
    expect(resolveContainedPath(root, 'avatars/user/ok.jpg')).toBe(path.resolve(root, 'avatars/user/ok.jpg'));
  });

  it('does not read or delete a path outside the root', async () => {
    const relativeEscape = path.relative(root, outsideFile);
    expect(relativeEscape.split(/[/\\]/)).toContain('..');

    expect(await provider.retrieve(relativeEscape)).toBeNull();
    expect(await provider.retrieve(outsideFile)).toBeNull();
    expect(await provider.retrieve('..\\..\\..\\outside-marker.txt')).toBeNull();
    expect(await provider.retrieve('%2e%2e/%2e%2e/outside-marker.txt')).toBeNull();
    expect(await provider.exists(relativeEscape)).toBe(false);

    await provider.delete(relativeEscape);
    await provider.delete(outsideFile);
    expect(fs.readFileSync(outsideFile, 'utf8')).toBe(marker);
  });

  it('does not write outside the root', async () => {
    const relativeEscape = path.relative(root, outsideFile);
    const body = Buffer.from('should-not-land');
    await expect(provider.upload({
      filename: 'escape.txt',
      mimeType: 'text/plain',
      size: body.length,
      buffer: body,
    }, relativeEscape)).rejects.toThrow('Invalid storage key');
    expect(fs.readFileSync(outsideFile, 'utf8')).toBe(marker);
  });
});
