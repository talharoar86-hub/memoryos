import { FastifyInstance } from 'fastify';
import { wrappedRoutes } from '../services/wrapped';

export async function registerWrappedRoutes(fastify: FastifyInstance) {
  wrappedRoutes(fastify);
}
