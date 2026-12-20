import { beforeEach, describe, expect, it, vi } from 'vitest';
import fastify from 'fastify';
import { AppError } from '../src/middleware/errorHandler';
import { errorHandler } from '../src/middleware/errorHandler';
import type { AuthenticatedRequest } from '../src/auth/middleware';

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(async (_type: string, _payload: unknown, jobId?: string) => jobId ?? 'job-generated'),
  upload: vi.fn(async () => ({ key: 'k', filename: 'chat.txt', mimeType: 'text/plain', size: 2, provider: 'local' })),
  assertCollectionAccess: vi.fn(),
  selectLimit: vi.fn(async () => [] as Array<{ id: string }>),
  insertValues: vi.fn(async () => undefined),
}));

vi.mock('../src/lib/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: mocks.selectLimit,
          orderBy: async () => [],
        }),
      }),
    }),
    insert: () => ({ values: mocks.insertValues }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
    delete: () => ({ where: async () => undefined }),
  },
}));

vi.mock('../src/services/collaboration', () => ({
  assertCollectionAccess: mocks.assertCollectionAccess,
}));

vi.mock('@memoryos/storage', () => ({
  createStorageProvider: () => ({
    upload: mocks.upload,
    retrieve: async () => null,
    put: mocks.upload,
    delete: async () => undefined,
    exists: async () => false,
    getPublicUrl: () => null,
    getSignedUrl: async () => null,
  }),
}));

vi.mock('@memoryos/job-queue', () => ({
  LocalJobQueue: class LocalJobQueue {
    setStatusCallback() {}
    registerProcessor() {}
    enqueue = mocks.enqueue;
    async recover() {}
    async start() {}
    async stop() {}
  },
}));

import { importRoutes } from '../src/services/import';

describe('POST /api/imports collection authorization', () => {
  let bufferReads = 0;
  let collectionId = 'collection-1';

  beforeEach(() => {
    bufferReads = 0;
    collectionId = 'collection-1';
    mocks.enqueue.mockClear();
    mocks.upload.mockClear();
    mocks.assertCollectionAccess.mockReset();
    mocks.selectLimit.mockReset();
    mocks.insertValues.mockClear();
    mocks.selectLimit.mockResolvedValue([]);
  });

  async function buildApp() {
    const app = fastify({ logger: false });
    app.setErrorHandler(errorHandler);
    app.addHook('onRequest', async (request) => {
      const authed = request as AuthenticatedRequest;
      authed.clerkUserId = 'clerk-member';
      authed.memoryOsUser = { id: 'member-user' } as AuthenticatedRequest['memoryOsUser'];
      (request as AuthenticatedRequest & { file: () => Promise<unknown> }).file = async () => ({
        filename: 'chat.txt',
        mimetype: 'text/plain',
        fields: { relationshipId: { value: collectionId } },
        toBuffer: async () => {
          bufferReads += 1;
          return Buffer.from('hi');
        },
      });
    });
    await app.register(importRoutes);
    return app;
  }

  it('lets an active collection member create an import', async () => {
    mocks.assertCollectionAccess.mockResolvedValue({
      rel: { id: 'collection-1' },
      member: { userId: 'member-user', role: 'MEMBER', status: 'ACTIVE' },
      members: [],
    });
    const app = await buildApp();
    const response = await app.inject({ method: 'POST', url: '/api/imports' });

    expect(response.statusCode).toBe(201);
    const body = response.json() as { importId: string; jobId: string; status: string };
    expect(body.status).toBe('QUEUED');
    expect(body.importId).toBeTruthy();
    expect(mocks.assertCollectionAccess).toHaveBeenCalledWith('member-user', 'collection-1');
    expect(mocks.insertValues).toHaveBeenCalledTimes(2);
    expect(mocks.upload).toHaveBeenCalledTimes(1);
    expect(mocks.enqueue).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('returns the existing import for an authorized duplicate upload', async () => {
    mocks.assertCollectionAccess.mockResolvedValue({
      rel: { id: 'collection-1' },
      member: { userId: 'member-user', role: 'MEMBER', status: 'ACTIVE' },
      members: [],
    });
    mocks.selectLimit.mockResolvedValue([{ id: 'existing-import' }]);
    const app = await buildApp();
    const response = await app.inject({ method: 'POST', url: '/api/imports' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ importId: 'existing-import', duplicate: true, status: 'QUEUED' });
    expect(mocks.insertValues).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.enqueue).not.toHaveBeenCalled();
    await app.close();
  });

  it('rejects an unauthorized user before any import, job, or file is stored', async () => {
    mocks.assertCollectionAccess.mockRejectedValue(
      new AppError(403, 'You do not have access to this collection', 'FORBIDDEN'),
    );
    const app = await buildApp();
    const response = await app.inject({ method: 'POST', url: '/api/imports' });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
    expect(bufferReads).toBe(0);
    expect(mocks.insertValues).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.enqueue).not.toHaveBeenCalled();
    await app.close();
  });

  it('rejects a nonexistent collection before any import, job, or file is stored', async () => {
    collectionId = 'missing-collection';
    mocks.assertCollectionAccess.mockRejectedValue(new AppError(404, 'Collection not found', 'NOT_FOUND'));
    const app = await buildApp();
    const response = await app.inject({ method: 'POST', url: '/api/imports' });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('NOT_FOUND');
    expect(mocks.assertCollectionAccess).toHaveBeenCalledWith('member-user', 'missing-collection');
    expect(bufferReads).toBe(0);
    expect(mocks.insertValues).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.enqueue).not.toHaveBeenCalled();
    await app.close();
  });
});
