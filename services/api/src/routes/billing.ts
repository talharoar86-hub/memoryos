import { FastifyInstance } from 'fastify';

export async function billingRoutes(fastify: FastifyInstance) {
  fastify.get('/api/billing/plans', async (_request, reply) => {
    return reply.send([]);
  });

  fastify.get('/api/billing/subscription', async (_request, reply) => {
    return reply.send({ plan: 'FREE', status: 'ACTIVE' });
  });
}
