import { describe, expect, it } from 'vitest';
import { createStorageProvider, LocalStorageProvider } from '@memoryos/storage';
import os from 'os';
import path from 'path';
import fs from 'fs';

describe('storage factory', () => {
  it('defaults to local storage and round-trips by object key', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memos-storage-'));
    const provider = createStorageProvider({ provider: 'local', localBasePath: dir });
    expect(provider).toBeInstanceOf(LocalStorageProvider);
    const key = 'imports/abc/photo.jpg';
    await provider.upload({ filename: 'photo.jpg', mimeType: 'image/jpeg', size: 4, buffer: Buffer.from('jpeg') }, key);
    expect(await provider.exists(key)).toBe(true);
    const got = await provider.retrieve(key);
    expect(got?.toString()).toBe('jpeg');
  });
});
