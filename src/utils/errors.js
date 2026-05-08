/**
 * ApiError class - Custom error class for API exceptions
 */
class ApiError extends Error {
  constructor(statusCode, code, message, details = {}) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.message = message;
    this.details = { code, message, ...details };
    this.name = 'ApiError';

    // Capture stack trace for debugging
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Predefined errors for common API scenarios
 */
const Errors = {
  INVALID_CREDENTIALS: new ApiError(
    401,
    'INVALID_CREDENTIALS',
    'Invalid username or password'
  ),

  SUBSCRIPTION_EXPIRED: new ApiError(
    401,
    'SUBSCRIPTION_EXPIRED',
    'Subscription has expired'
  ),

  SUBSCRIPTION_SUSPENDED: new ApiError(
    403,
    'SUBSCRIPTION_SUSPENDED',
    'Subscription is suspended'
  ),

  INVALID_TOKEN: new ApiError(
    401,
    'INVALID_TOKEN',
    'Invalid or expired token'
  ),

  TOKEN_BLACKLISTED: new ApiError(
    401,
    'TOKEN_BLACKLISTED',
    'Token has been revoked'
  ),

  MISSING_TOKEN: new ApiError(
    401,
    'MISSING_TOKEN',
    'Authorization token is missing'
  ),

  RATE_LIMIT_EXCEEDED: new ApiError(
    429,
    'RATE_LIMIT_EXCEEDED',
    'Too many requests'
  ),

  INTERNAL_ERROR: new ApiError(
    500,
    'INTERNAL_ERROR',
    'Internal server error'
  ),

  // Factory functions for dynamic errors
  BAD_REQUEST: (details = {}) => new ApiError(
    400,
    'BAD_REQUEST',
    'Bad request',
    details
  ),

  NOT_FOUND: (details = {}) => new ApiError(
    404,
    'NOT_FOUND',
    'Resource not found',
    details
  ),

  CSRF_ERROR: (details = {}) => new ApiError(
    403,
    'CSRF_ERROR',
    'CSRF token validation failed',
    details
  ),
};

module.exports = {
  ApiError,
  Errors,
};
