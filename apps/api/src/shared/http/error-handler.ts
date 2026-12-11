import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors/http.js';
import { ZodError } from 'zod';

export function setupErrorHandler(app: any) {
  app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof AppError) {
      reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }

    if (error instanceof ZodError || error.validation) {
      reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
        },
      });
      return;
    }

    if (error.statusCode === 401) {
      reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Unauthorized.',
        },
      });
      return;
    }

    request.log.error({ errorType: error.name, requestId: request.id }, 'Unhandled request error');
    reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    });
  });
}
