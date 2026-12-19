import { AppError } from './errorHandler.js';

export function validateRequest(schema, source = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Request validation failed.', 400, details));
    }

    req[source] = parsed.data;
    return next();
  };
}
