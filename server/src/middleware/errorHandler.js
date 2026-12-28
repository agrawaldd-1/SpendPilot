import { sendError } from '../utils/apiResponse.js';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: 'ROUTE_NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details || undefined,
    });
  }

  // Mongoose duplicate key
  if (err?.code === 11000) {
    return sendError(res, {
      statusCode: 409,
      message: 'A record with this unique identifier already exists',
      code: 'DUPLICATE_RECORD',
    });
  }

  // Mongoose validation error
  if (err?.name === 'ValidationError') {
    return sendError(res, {
      statusCode: 400,
      message: 'Database validation failed',
      code: 'VALIDATION_ERROR',
    });
  }

  // JSON syntax error from express.json
  if (err?.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      message: 'Malformed JSON request body',
      code: 'INVALID_JSON',
    });
  }

  console.error('Unhandled error:', err?.message || err);
  return sendError(res, {
    statusCode: 500,
    message: 'An unexpected internal error occurred',
    code: 'INTERNAL_ERROR',
  });
}
