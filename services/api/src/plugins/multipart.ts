import fp from 'fastify-plugin';
import fastifyMultipart from '@fastify/multipart';
import type { FastifyInstance } from 'fastify';

export const multipartPlugin = fp(async function (fastify: FastifyInstance) {
  await fastify.register(fastifyMultipart, {
    limits: {
      fileSize: 50 * 1024 * 1024,
    },
  });
});
