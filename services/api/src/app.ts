import fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { env } from './config/env';
import { multipartPlugin } from './plugins/multipart';
import { helmetPlugin } from './plugins/helmet';
import { errorHandler } from './middleware/errorHandler';
import { authRoutes } from './routes/auth';
import { userRoutes } from './routes/users';
import { relationshipRoutes } from './routes/relationships';
import { registerImportRoutes } from './routes/imports';
import { startWorker } from './services/import';
import { purgeExpiredPolls } from './services/socialCollaboration';
import { memoryCandidateRoute } from './routes/memory-candidates';
import { memoryRoutes } from './routes/memories';
import { registerStoryRoutes } from './routes/stories';
import { registerWrappedRoutes } from './routes/wrapped';
import { studioRoutes } from './routes/studio';
import { assetRoutes } from './routes/assets';
import { mediaRoutes } from './routes/media';
import { billingRoutes } from './routes/billing';
import { healthRoutes } from './routes/health';
import { collaborationRoutes } from './routes/collaboration';
import { socialRoutes } from './routes/social';
import { memoryDetailRoutes } from './routes/memoryDetail';
import { clerkWebhookRoutes } from './webhooks/clerk';
import fastifyCors from '@fastify/cors';

import { authMiddleware } from './auth/middleware';

const PUBLIC_ROUTES = ['/api/health', '/api/billing/plans', '/api/assets', '/api/studio/templates', '/api/webhooks/clerk'];

function isPublicRoute(url: string, method?: string): boolean {
  const path = url.split('?')[0];
  if (method === 'GET' && path.startsWith('/api/invites/') && !path.endsWith('/accept')) {
    return true;
  }
  if (method === 'GET' && path.startsWith('/api/collection-cover/')) {
    return true;
  }
  if (method === 'GET' && path.startsWith('/api/avatars/')) {
    return true;
  }
  if (method === 'GET' && /^\/api\/shares\/[^/]+$/.test(path)) {
    return true;
  }
  if (method === 'GET' && /^\/api\/shares\/[^/]+\/hero$/.test(path)) {
    return true;
  }
  return PUBLIC_ROUTES.some(route => path === route || path.startsWith(`${route}/`));
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = fastify({
    logger: {
      level: env.nodeEnv === 'production' ? 'info' : 'debug',
    },
  });

  const origins = Array.from(new Set([
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://127.0.0.1:3001',
    process.env.NEXT_PUBLIC_APP_URL,
  ].filter(Boolean) as string[]));
  await app.register(fastifyCors, {
    origin: origins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(multipartPlugin);
  await app.register(helmetPlugin);

  app.setErrorHandler(errorHandler);

  app.addHook('onRequest', async (request, reply) => {
    if (request.method === 'OPTIONS' || isPublicRoute(request.url, request.method)) {
      return;
    }
    await authMiddleware(request, reply);
  });

  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(userRoutes);
  await app.register(clerkWebhookRoutes);
  await app.register(relationshipRoutes);
  await app.register(registerImportRoutes);
  await app.register(memoryCandidateRoute);
  await app.register(memoryRoutes);
  await app.register(memoryDetailRoutes);
  await app.register(registerStoryRoutes);
  await app.register(registerWrappedRoutes);
  await app.register(studioRoutes);
  await app.register(assetRoutes);
  await app.register(mediaRoutes);
  await app.register(billingRoutes);
  await app.register(collaborationRoutes);
  await app.register(socialRoutes);

  app.log.info('Starting import worker...');
  try {
    await startWorker();
  } catch (err) {
    app.log.error({ err: (err as Error).message }, 'Worker startup failed');
  }

  const POLL_PURGE_INTERVAL_MS = 30 * 60 * 1000;
  const runPollPurge = async () => {
    try {
      const result = await purgeExpiredPolls();
      if (result.deleted > 0) {
        app.log.info({ deleted: result.deleted }, 'Purged expired polls');
      }
    } catch (err) {
      app.log.error({ err: (err as Error).message }, 'Poll purge failed');
    }
  };
  void runPollPurge();
  const pollPurgeTimer = setInterval(() => void runPollPurge(), POLL_PURGE_INTERVAL_MS);
  app.addHook('onClose', async () => {
    clearInterval(pollPurgeTimer);
  });

  return app;
}