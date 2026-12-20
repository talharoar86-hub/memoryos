import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export async function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const requestId = request.id;
  request.log.error({ err: error, requestId }, 'Request failed');

  const isAppError = error instanceof AppError || (error as any).name === 'AppError' || (typeof (error as any).statusCode === 'number' && (error as any).statusCode < 500);

  if (isAppError) {
    const statusCode = (error as any).statusCode || 400;
    const details = (error as AppError).details;
    return reply.status(statusCode).send({
      ...(details ?? {}),
      error: {
        code: (error as any).code || 'BAD_REQUEST',
        message: error.message,
        requestId,
      },
    });
  }

  const isDevelopment = process.env.NODE_ENV !== 'production';
  const databaseCode = (error as FastifyError & { code?: string }).code;
  const rawMessage = error.message || '';
  const isDatabaseConnectivity =
    databaseCode === 'CONNECT_TIMEOUT' ||
    databaseCode === 'CONNECTION_ENDED' ||
    databaseCode === 'CONNECTION_DESTROYED' ||
    /CONNECT_TIMEOUT|connection to database not available|ECONNREFUSED|ENOTFOUND/i.test(rawMessage);

  if (isDatabaseConnectivity) {
    return reply.status(503).send({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'The database is taking too long to respond. Please try again in a moment.',
        requestId,
      },
    });
  }

  return reply.status(500).send({
    error: {
      code: databaseCode || 'INTERNAL_ERROR',
      message: isDevelopment ? error.message : 'An unexpected error occurred.',
      requestId,
    },
  });
}
