const { ApiError } = require('../utils/errors');
const logger = require('../utils/logger');

/**
 * Centralized Error Handler Middleware
 * Catches all errors from upstream middleware and route handlers.
 * Handles ApiError instances with custom status codes and error codes,
 * and converts all other errors to 500 INTERNAL_ERROR responses.
 * Never exposes stack traces to the client.
 *
 * @param {Error} err - The error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function (required for Express to recognize error handler)
 */
function errorHandler(err, req, res, next) {
  const clientIp = req.ip || req.connection.remoteAddress;

  // Handle ApiError instances with custom codes and status codes
  if (err instanceof ApiError) {
    logger.warn('API Error', {
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
      ip: clientIp,
      endpoint: req.path,
      method: req.method,
    });

    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
    });
  }

  // Handle all other errors as 500 INTERNAL_ERROR
  logger.error('Unhandled Error', {
    code: 'INTERNAL_ERROR',
    message: err.message,
    stack: err.stack,
    ip: clientIp,
    endpoint: req.path,
    method: req.method,
  });

  res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Internal server error',
  });
}

module.exports = errorHandler;
