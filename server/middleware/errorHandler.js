/**
 * Handles unmatched API routes with a structured 404 JSON response.
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    errors: ['The requested endpoint does not exist'],
  });
};

/**
 * Centralized Express error-handling middleware translating Mongoose,
 * CastError, and operational errors into structured JSON payloads.
 */
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = [];

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => e.message);
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    errors = [message];
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate resource conflict';
    errors = Object.keys(err.keyValue || {}).map((k) => `${k} already exists`);
  } else if (Array.isArray(err.errors)) {
    errors = err.errors;
  } else if (err.message) {
    errors = [err.message];
  }

  if (statusCode >= 500) {
    console.error(`[CloudPulse Error] ${req.method} ${req.originalUrl}:`, err);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
};

export { notFoundHandler, errorHandler };
