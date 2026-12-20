import { FastifyInstance } from 'fastify';
import { importRoutes } from '../services/import';

export async function registerImportRoutes(fastify: FastifyInstance) {
  importRoutes(fastify);
}
