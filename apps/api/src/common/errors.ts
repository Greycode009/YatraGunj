/**
 * Errors thrown by services. The error middleware (common/middleware/error-handler.ts)
 * turns them into:  { "error": { "code", "message", "details?", "requestId" } }
 *
 * Throw these from services instead of calling res.status() — services
 * should not know about HTTP requests at all.
 */
import { ErrorCode } from '@autoride/types';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(what: string) {
    super(ErrorCode.NOT_FOUND, `${what} not found`, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code: ErrorCode = ErrorCode.CONFLICT, details?: unknown) {
    super(code, message, 409, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(code: ErrorCode = ErrorCode.UNAUTHORIZED, message = 'Unauthorized') {
    super(code, message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(code: ErrorCode = ErrorCode.FORBIDDEN, message = 'Forbidden') {
    super(code, message, 403);
  }
}

export class RateLimitedError extends AppError {
  constructor(code: ErrorCode, message: string, retryAfterSeconds: number) {
    super(code, message, 429, { retryAfterSeconds });
  }
}
