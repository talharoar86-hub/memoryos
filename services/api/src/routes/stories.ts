import { FastifyInstance } from 'fastify';
import { storyRoutes } from '../services/story';
import { storyEditorRoutes } from '../services/storyEditor';

export async function registerStoryRoutes(fastify: FastifyInstance) {
  storyRoutes(fastify);
  await storyEditorRoutes(fastify);
}
