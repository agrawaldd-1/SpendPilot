import mongoose from 'mongoose';
import { AppError } from '../utils/errors.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new AppError('Validation failed', 400, 'VALIDATION_ERROR', result.error.flatten().fieldErrors)
      );
    }
    req.validatedBody = result.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new AppError('Invalid query parameters', 400, 'VALIDATION_ERROR', result.error.flatten().fieldErrors)
      );
    }
    req.validatedQuery = result.data;
    return next();
  };
}

export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(`Invalid ${paramName} identifier`, 400, 'INVALID_OBJECT_ID'));
    }
    return next();
  };
}
