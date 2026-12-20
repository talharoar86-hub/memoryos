import { verifyWebhook } from '@clerk/backend/webhooks';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import { db } from '../lib/db';
import { users } from '@memoryos/database/src/schema';
import type { UserJSON, DeletedObjectJSON } from '@clerk/backend';

export async function clerkWebhookRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/api/webhooks/clerk',
    { config: { json: false } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;

      if (!webhookSecret) {
        fastify.log.warn('CLERK_WEBHOOK_SECRET is not configured');
        return reply.status(400).send({ error: 'Webhook secret not configured' });
      }

      const headers = Object.fromEntries(
        Object.entries(request.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v || ''])
      );

      const chunks: Buffer[] = [];
      for await (const chunk of request.raw) {
        chunks.push(chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');

      const webhookRequest = new Request(request.url, {
        method: request.method,
        headers: headers as Record<string, string>,
        body: rawBody,
      });

      try {
        const evt = await verifyWebhook(webhookRequest, { signingSecret: webhookSecret });

        const eventType = evt.type;

        fastify.log.info({ eventType }, 'Received Clerk webhook');

        switch (eventType) {
          case 'user.created':
          case 'user.updated': {
            const user = evt.data as UserJSON;
            if (eventType === 'user.created') {
              await db.insert(users).values({
                clerkUserId: user.id,
                email: user.email_addresses[0]?.email_address || '',
                name:
                  [user.first_name, user.last_name].filter(Boolean).join(' ') ||
                  null,
                avatarUrl: user.image_url || null,
                role: 'USER',
              });
            } else {
              await db
                .update(users)
                .set({
                  email: user.email_addresses[0]?.email_address || '',
                  name:
                    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
                    null,
                  avatarUrl: user.image_url || null,
                  updatedAt: new Date(),
                })
                .where(eq(users.clerkUserId, user.id));
            }
            break;
          }

          case 'user.deleted': {
            const deleted = evt.data as DeletedObjectJSON;
            if (!deleted.id) {
              fastify.log.warn('Received user.deleted webhook without id');
              return reply.status(400).send({ error: 'Missing user id' });
            }
            await db.delete(users).where(eq(users.clerkUserId, deleted.id));
            break;
          }

          default:
            fastify.log.info({ eventType }, 'Unhandled Clerk webhook event');
        }

        return reply.status(200).send({ received: true });
      } catch (err) {
        fastify.log.error({ err }, 'Webhook verification failed');
        return reply.status(400).send({ error: 'Webhook verification failed' });
      }
    }
  );
}
