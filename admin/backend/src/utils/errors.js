class ApiError extends Error {
  constructor(statusCode, message, details = {}) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

const Errors = {
  UNAUTHORIZED: (msg = 'Unauthorized') => new ApiError(401, msg),
  FORBIDDEN: (msg = 'Forbidden') => new ApiError(403, msg),
  NOT_FOUND: (msg = 'Not found') => new ApiError(404, msg),
  BAD_REQUEST: (msg = 'Bad request', details = {}) => new ApiError(400, msg, details),
  CONFLICT: (msg = 'Conflict') => new ApiError(409, msg),
  INTERNAL_ERROR: (msg = 'Internal server error') => new ApiError(500, msg),
  RATE_LIMITED: (msg = 'Too many requests') => new ApiError(429, msg)
};

module.exports = { ApiError, Errors };
