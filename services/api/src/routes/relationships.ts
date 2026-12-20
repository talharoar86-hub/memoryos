import { FastifyInstance } from 'fastify';
import { getRelationshipsForUser, getRelationshipById, createRelationshipForUser } from '../services/relationship';
import { COLLECTION_CATEGORY_IDS, type CollectionCategoryId } from '../services/collaborationRules';
import { defaultCollectionSettings } from '@memoryos/database/src/schema';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../auth/middleware';
import { findMemoryOsUser, resolveMemoryOsUser } from '../auth/requestUser';

export async function relationshipRoutes(fastify: FastifyInstance) {
  fastify.get('/api/relationships', async (request: AuthenticatedRequest, reply) => {
    const user = await findMemoryOsUser(request);
    if (!user) {
      return reply.send({ data: [], meta: { total: 0 } });
    }

    const userRelationships = await getRelationshipsForUser(user.id);
    return reply.send({ data: userRelationships, meta: { total: userRelationships.length } });
  });

  fastify.post('/api/relationships', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);

    const body = request.body as {
      user2Id?: string;
      status?: string;
      partnerName?: string;
      name?: string;
      anniversaryDate?: string;
      category?: string;
      categoryLabel?: string;
    };
    const collectionName = (body.name || body.partnerName || '').trim() || null;
    const category = (COLLECTION_CATEGORY_IDS as readonly string[]).includes(body.category || '')
      ? body.category as CollectionCategoryId
      : null;
    if (body.category && !category) {
      throw new AppError(400, 'Choose a collection category', 'VALIDATION_ERROR');
    }
    const categoryLabel = (body.categoryLabel || '').trim().slice(0, 24);
    if (category === 'custom' && !categoryLabel) {
      throw new AppError(400, 'Name your custom category', 'VALIDATION_ERROR');
    }
    const relationship = await createRelationshipForUser({
      user1Id: user.id,
      user2Id: body.user2Id || null,
      status: body.status || 'PENDING',
      partnerName: collectionName,
      anniversaryDate: body.anniversaryDate ? new Date(body.anniversaryDate) : null,
      settings: category
        ? {
            ...defaultCollectionSettings,
            category,
            categoryLabel: category === 'custom' ? categoryLabel : '',
          }
        : undefined,
    });

    return reply.status(201).send(relationship);
  });

  fastify.get('/api/relationships/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await resolveMemoryOsUser(request);
    const { id } = request.params as { id: string };

    const relationship = await getRelationshipById(id, user.id);
    if (!relationship) {
      throw new AppError(404, 'Relationship not found', 'NOT_FOUND');
    }

    return reply.send(relationship);
  });
}
