import fastifyCors from '@fastify/cors';
import type { FastifyInstance } from 'fastify';

export async function corsPlugin(fastify: FastifyInstance) {
  await fastify.register(fastifyCors, {
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://127.0.0.1:3001',
      process.env.NEXT_PUBLIC_APP_URL,
    ].filter(Boolean) as string[],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
}
