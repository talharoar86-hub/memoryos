import { FastifyInstance } from 'fastify';
import { memoryCandidateRoutes } from '../services/memoryCandidates';

export async function memoryCandidateRoute(fastify: FastifyInstance) {
  memoryCandidateRoutes(fastify);
}
