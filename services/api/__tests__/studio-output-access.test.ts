import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fastify from 'fastify';
import { errorHandler } from '../src/middleware/errorHandler';
import type { AuthenticatedRequest } from '../src/auth/middleware';
import { isPublicStudioAssetPath, resolveStudioOutputPath, studioOutputDecision } from '../src/services/studioAccess';

const mocks = vi.hoisted(() => ({
  results: [] as unknown[][],
}));

vi.mock('../src/lib/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => {
          const rows = mocks.results.shift() ?? [];
          const pending = Promise.resolve(rows);
          return Object.assign(pending, {
            limit: async () => rows,
            orderBy: async () => rows,
          });
        },
      }),
    }),
  },
}));

import { studioRoutes } from '../src/routes/studio';

const storageRoot = mkdtempSync(path.join(tmpdir(), 'memoryos-studio-'));

describe('studio output access', () => {
  afterAll(() => {
    rmSync(storageRoot, { recursive: true, force: true });
  });

  beforeEach(() => {
    mocks.results = [];
  });

  it('decides ownership before a file is served', () => {
    expect(studioOutputDecision(null, 'owner')).toBe('missing');
    expect(studioOutputDecision({ userId: 'owner' }, 'other')).toBe('forbidden');
    expect(studioOutputDecision({ userId: 'owner' }, 'owner')).toBe('ok');
    expect(isPublicStudioAssetPath('/api/studio/templates')).toBe(true);
    expect(isPublicStudioAssetPath('/api/studio/templates/story')).toBe(true);
    expect(isPublicStudioAssetPath('/api/studio/output/owner/file.png')).toBe(false);
    expect(resolveStudioOutputPath(storageRoot, '../outside.png')).toBeNull();
    expect(resolveStudioOutputPath(storageRoot, '/etc/passwd')).toBeNull();
    expect(resolveStudioOutputPath(storageRoot, 'C:/secret.png')).toBeNull();
  });

  async function buildApp(clerkUserId = 'clerk-owner') {
    const app = fastify({ logger: false });
    app.setErrorHandler(errorHandler);
    app.addHook('onRequest', async (request) => {
      (request as AuthenticatedRequest).clerkUserId = clerkUserId;
    });
    await app.register(studioRoutes, { storageRoot });
    return app;
  }

  it('serves an owner their generated file', async () => {
    writeFileSync(path.join(storageRoot, 'card.png'), 'png-bytes');
    mocks.results = [[{ id: 'owner' }], [{ userId: 'owner' }]];
    const app = await buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/studio/output/card.png' });
    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('png-bytes');
    expect(response.body).not.toContain(storageRoot);
    await app.close();
  });

  it('rejects another user and a missing creation', async () => {
    writeFileSync(path.join(storageRoot, 'card.png'), 'png-bytes');
    mocks.results = [[{ id: 'other' }], [{ userId: 'owner' }]];
    const forbidden = await buildApp('clerk-other');
    const denied = await forbidden.inject({ method: 'GET', url: '/api/studio/output/card.png' });
    expect(denied.statusCode).toBe(403);
    expect(denied.body).not.toContain(storageRoot);
    await forbidden.close();

    mocks.results = [[{ id: 'owner' }], [], []];
    const missing = await buildApp();
    const notFound = await missing.inject({ method: 'GET', url: '/api/studio/output/card.png' });
    expect(notFound.statusCode).toBe(404);
    await missing.close();
  });

  it('returns 404 when the creation exists but the file does not', async () => {
    mocks.results = [[{ id: 'owner' }], [{ userId: 'owner' }]];
    const app = await buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/studio/output/missing.png' });
    expect(response.statusCode).toBe(404);
    expect(response.body).not.toContain(storageRoot);
    await app.close();
  });

  it('rejects traversal and absolute paths', async () => {
    const app = await buildApp();
    const traversal = await app.inject({ method: 'GET', url: '/api/studio/output/%252e%252e%252fsecret.png' });
    const absolute = await app.inject({ method: 'GET', url: '/api/studio/output/C%253A%252Fsecret.png' });
    expect(traversal.statusCode).toBe(400);
    expect(absolute.statusCode).toBe(400);
    expect(traversal.body).not.toContain(storageRoot);
    expect(mocks.results).toEqual([]);
    await app.close();
  });

  it('serves the public template catalog without a creation record', async () => {
    mocks.results = [[]];
    const app = await buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/studio/templates' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ data: [] });
    await app.close();
  });
});
