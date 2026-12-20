import { afterEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import fastify from 'fastify';
import { assetRoutes } from '../src/routes/assets';
import { errorHandler } from '../src/middleware/errorHandler';
import { resolveAvatarFilePath, resolveAvatarStorageKey } from '../src/services/avatarPath';

const marker = 'outside-marker';
const avatarBody = 'avatar-ok';

describe('avatar path containment', () => {
  const tempDirs: string[] = [];
  const outsideFiles: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
    for (const file of outsideFiles.splice(0)) {
      if (fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
  });

  function fixture() {
    const mediaRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-avatars-'));
    tempDirs.push(mediaRoot);
    const avatarFile = path.join(mediaRoot, 'avatars', 'user', 'ok.jpg');
    fs.mkdirSync(path.dirname(avatarFile), { recursive: true });
    fs.writeFileSync(avatarFile, avatarBody);
    const outsideFile = path.join(os.tmpdir(), `mos-avatar-outside-${Date.now()}-${Math.random().toString(16).slice(2)}.txt`);
    fs.writeFileSync(outsideFile, marker);
    outsideFiles.push(outsideFile);
    return { mediaRoot, avatarFile, outsideFile };
  }

  it('resolves a normal avatar key and rejects traversal and absolute keys', () => {
    const { mediaRoot, avatarFile, outsideFile } = fixture();
    expect(resolveAvatarStorageKey('user/ok.jpg')).toBe('avatars/user/ok.jpg');
    expect(resolveAvatarStorageKey('avatars/user/ok.jpg')).toBe('avatars/user/ok.jpg');
    expect(resolveAvatarFilePath(mediaRoot, 'user/ok.jpg')).toBe(path.resolve(avatarFile));
    expect(fs.readFileSync(avatarFile, 'utf8')).toBe(avatarBody);

    const rejected = [
      '../outside.txt',
      '..\\outside.txt',
      '%2e%2e%2foutside.txt',
      '%252e%252e%252foutside.txt',
      'avatars/../../outside.txt',
      '/tmp/outside.txt',
      'C:/Windows/outside.txt',
      'C:\\Windows\\outside.txt',
      outsideFile,
    ];
    for (const key of rejected) {
      expect(() => resolveAvatarStorageKey(key), key).toThrow(/Invalid avatar path/);
      expect(() => resolveAvatarFilePath(mediaRoot, key), key).toThrow(/Invalid avatar path/);
    }
    expect(fs.readFileSync(outsideFile, 'utf8')).toBe(marker);
  });

  it('serves a real avatar and rejects traversal on the route', async () => {
    const { mediaRoot, outsideFile } = fixture();
    const app = fastify({ logger: false });
    app.setErrorHandler(errorHandler);
    await app.register(assetRoutes, { mediaRoot });

    const ok = await app.inject({ method: 'GET', url: '/api/avatars/user/ok.jpg' });
    expect(ok.statusCode).toBe(200);
    expect(ok.body).toBe(avatarBody);
    expect(ok.headers['content-type']).toContain('image/jpeg');

    const attacks = [
      '/api/avatars/%2e%2e%2foutside-marker.txt',
      '/api/avatars/%252e%252e%252foutside-marker.txt',
      '/api/avatars/user%2F..%2F..%2Foutside-marker.txt',
      `/api/avatars/${encodeURIComponent(outsideFile)}`,
      '/api/avatars/%2Ftmp%2Foutside-marker.txt',
      '/api/avatars/C%3A%2FWindows%2Foutside-marker.txt',
    ];
    for (const url of attacks) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode, url).toBe(400);
      expect(response.body, url).not.toContain(marker);
    }

    const stillThere = await app.inject({ method: 'GET', url: '/api/avatars/avatars%2Fuser%2Fok.jpg' });
    expect(stillThere.statusCode).toBe(200);
    expect(stillThere.body).toBe(avatarBody);
    expect(fs.readFileSync(outsideFile, 'utf8')).toBe(marker);

    await app.close();
  });
});
