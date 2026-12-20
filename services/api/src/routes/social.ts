import { FastifyInstance } from 'fastify';
import { AuthenticatedRequest } from '../auth/middleware';
import { resolveMemoryOsUser } from '../auth/requestUser';
import {
  cancelContributionRequest,
  closePoll,
  completeContributionRequest,
  contributionPromptTemplates,
  createComment,
  createContributionRequest,
  createPoll,
  createStorySuggestion,
  decideStorySuggestion,
  declineContributionRequest,
  deleteComment,
  deletePoll,
  getContributionRequest,
  getPoll,
  getStorySuggestion,
  listComments,
  listStorySuggestions,
  reactionSummary,
  setReaction,
  voteOnPoll,
} from '../services/socialCollaboration';

async function requireUser(request: AuthenticatedRequest) {
  return resolveMemoryOsUser(request);
}

export async function socialRoutes(fastify: FastifyInstance) {
  fastify.get('/api/discussions/:parentType/:parentId/comments', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { parentType, parentId } = request.params as { parentType: string; parentId: string };
    const cursor = (request.query as { cursor?: string }).cursor;
    return reply.send(await listComments(user.id, parentType.toUpperCase(), parentId, cursor));
  });

  fastify.post('/api/discussions/:parentType/:parentId/comments', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { parentType, parentId } = request.params as { parentType: string; parentId: string };
    const body = request.body as { body?: string; parentCommentId?: string | null; clientKey?: string | null; mentionIds?: string[] };
    const saved = await createComment(user.id, {
      parentType: parentType.toUpperCase(),
      parentId,
      body: body.body || '',
      parentCommentId: body.parentCommentId,
      clientKey: body.clientKey,
      mentionIds: body.mentionIds,
    });
    return reply.status(201).send(saved);
  });

  fastify.delete('/api/comments/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    await deleteComment(user.id, id);
    return reply.status(204).send();
  });

  fastify.get('/api/reactions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const query = request.query as { targetType?: string; targetId?: string };
    return reply.send(await reactionSummary(user.id, query.targetType || 'MEMORY', query.targetId || ''));
  });

  fastify.post('/api/reactions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const body = request.body as { targetType?: string; targetId?: string; reaction?: string | null };
    return reply.send(await setReaction(user.id, {
      targetType: body.targetType || 'MEMORY',
      targetId: body.targetId || '',
      reaction: body.reaction ?? null,
    }));
  });

  fastify.get('/api/contribution-prompts', async (_request, reply) => {
    return reply.send({ data: contributionPromptTemplates() });
  });

  fastify.post('/api/collections/:id/requests', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const body = request.body as { recipientId?: string; memoryId?: string | null; prompt?: string; message?: string | null; dueAt?: string | null };
    const saved = await createContributionRequest(user.id, {
      collectionId: id,
      recipientId: body.recipientId || '',
      memoryId: body.memoryId,
      prompt: body.prompt || '',
      message: body.message,
      dueAt: body.dueAt,
    });
    return reply.status(201).send(saved);
  });

  fastify.get('/api/requests/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getContributionRequest(user.id, id));
  });

  fastify.post('/api/requests/:id/decline', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await declineContributionRequest(user.id, id));
  });

  fastify.post('/api/requests/:id/cancel', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await cancelContributionRequest(user.id, id));
  });

  fastify.post('/api/requests/:id/complete', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const contributionId = (request.body as { contributionId?: string })?.contributionId || '';
    return reply.send(await completeContributionRequest(user.id, id, contributionId));
  });

  fastify.get('/api/stories/:storyId/suggestions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { storyId } = request.params as { storyId: string };
    const data = await listStorySuggestions(user.id, storyId);
    return reply.send({ data });
  });

  fastify.post('/api/stories/:storyId/suggestions', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { storyId } = request.params as { storyId: string };
    const body = request.body as { chapterId?: string | null; suggestionType?: string; payload?: Record<string, unknown> };
    const saved = await createStorySuggestion(user.id, {
      storyId,
      chapterId: body.chapterId,
      suggestionType: body.suggestionType || '',
      payload: body.payload || {},
    });
    return reply.status(201).send(saved);
  });

  fastify.get('/api/suggestions/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getStorySuggestion(user.id, id));
  });

  fastify.post('/api/suggestions/:id/decision', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const body = request.body as { decision?: 'accept' | 'reject'; reason?: string | null };
    const decision = body.decision === 'reject' ? 'reject' : 'accept';
    return reply.send(await decideStorySuggestion(user.id, id, decision, body.reason));
  });

  fastify.post('/api/collections/:id/polls', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const body = request.body as { question?: string; options?: string[]; targetType?: string; targetId?: string | null; closesAt?: string | null };
    const saved = await createPoll(user.id, {
      collectionId: id,
      question: body.question || '',
      options: body.options || [],
      targetType: body.targetType,
      targetId: body.targetId,
      closesAt: body.closesAt,
    });
    return reply.status(201).send(saved);
  });

  fastify.get('/api/polls/:id', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await getPoll(user.id, id));
  });

  fastify.post('/api/polls/:id/votes', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    const optionId = (request.body as { optionId?: string })?.optionId || '';
    return reply.send(await voteOnPoll(user.id, id, optionId));
  });

  fastify.post('/api/polls/:id/close', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await closePoll(user.id, id));
  });

  fastify.post('/api/polls/:id/delete', async (request: AuthenticatedRequest, reply) => {
    const user = await requireUser(request);
    const { id } = request.params as { id: string };
    return reply.send(await deletePoll(user.id, id));
  });
}
