/**
 * The ONE place that turns errors into HTTP responses. Every error response looks like:
 *   { "error": { "code": "OTP_INVALID", "message": "...", "details": ..., "requestId": "..." } }
 *
 * Express 5 sends errors thrown in async handlers here automatically —
 * no try/catch or asyncHandler wrapper needed in controllers.
 */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { type ApiErrorBody, ErrorCode } from '@autoride/types';
import { ZodError } from 'zod';
import { AppError } from '../errors';

interface Normalized {
  status: number;
  code: ErrorCode;
  message: string;
  details?: unknown;
}

function normalize(err: unknown): Normalized {
  if (err instanceof AppError) {
    return { status: err.status, code: err.code, message: err.message, details: err.details };
  }
  if (err instanceof ZodError) {
    return {
      status: 400,
      code: ErrorCode.VALIDATION_FAILED,
      message: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    };
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return { status: 409, code: ErrorCode.CONFLICT, message: 'Already exists' };
    if (err.code === 'P2025') return { status: 404, code: ErrorCode.NOT_FOUND, message: 'Not found' };
  }
  // Malformed JSON body (thrown by express.json()) and other http-errors
  const httpErr = err as { status?: number; type?: string };
  if (httpErr.type === 'entity.parse.failed') {
    return { status: 400, code: ErrorCode.VALIDATION_FAILED, message: 'Request body is not valid JSON' };
  }
  if (httpErr.type === 'entity.too.large') {
    return { status: 413, code: ErrorCode.VALIDATION_FAILED, message: 'Request body too large' };
  }
  return { status: 500, code: ErrorCode.INTERNAL_ERROR, message: 'Internal server error' };
}

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const { status, code, message, details } = normalize(err);
  if (status >= 500) {
    req.log.error({ err }, 'unhandled error');
  }
  if (status === 429 && details && typeof details === 'object' && 'retryAfterSeconds' in details) {
    res.setHeader('Retry-After', String((details as { retryAfterSeconds: number }).retryAfterSeconds));
  }
  const body: ApiErrorBody = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      requestId: String(req.id),
    },
  };
  res.status(status).json(body);
};

export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiErrorBody = {
    error: { code: ErrorCode.NOT_FOUND, message: `Route ${req.method} ${req.path} not found`, requestId: String(req.id) },
  };
  res.status(404).json(body);
};
