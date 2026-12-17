const env = require('../config/env');
const AppError = require('../utils/AppError');

// Runs when no route matched
const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

// Express recognises an error handler by its 4 parameters (err, req, res, next).
// Every thrown error and every next(err) ends up here.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message;
  let errors;
  let code = err.code && typeof err.code === 'string' ? err.code : undefined;

  if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors.map((e) => e.message).join('. ');
    code = 'VALIDATION_ERROR';
  } else if (err.name === 'CastError') {
    // e.g. an invalid ObjectId
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    code = 'INVALID_ID';
  } else if (err.code === 11000) {
    // duplicate value on a unique index
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    message = `A record with this ${field} already exists`;
    code = 'DUPLICATE';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body too large';
  } else if (!err.isOperational) {
    // a real bug: log it fully, but don't leak details to the client
    console.error('💥 Unexpected error:', err);
    statusCode = 500;
    message = env.isProd ? 'Something went wrong on our side' : err.message;
    code = 'INTERNAL_ERROR';
  }

  const body = { success: false, message };
  if (code) body.code = code;
  if (errors) body.errors = errors;
  if (!env.isProd && statusCode === 500) body.stack = err.stack;

  res.status(statusCode).json(body);
};

module.exports = { notFound, errorHandler };
