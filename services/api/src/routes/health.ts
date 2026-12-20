import { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { db } from '../lib/db';

export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (_request, reply) => {
    return reply.send({ service: 'MemoryOS API', status: 'ok', health: '/api/health' });
  });

  fastify.get('/api/health', async (_request, reply) => {
    try {
      await db.execute(sql`select 1`);
      await db.execute(sql`
        select id, clerk_user_id, email, name, avatar_url, role, created_at, updated_at
        from users
        limit 1
      `);
      return reply.send({ status: 'ok', database: 'connected', schema: 'ready', timestamp: new Date().toISOString() });
    } catch (error) {
      const err = error as Error & { code?: string };
      return reply.status(503).send({
        status: 'error',
        database: 'unavailable',
        code: err.code || 'DATABASE_CONNECTION_FAILED',
        message: process.env.NODE_ENV === 'production' ? 'Database unavailable' : err.message,
        timestamp: new Date().toISOString(),
      });
    }
  });
}