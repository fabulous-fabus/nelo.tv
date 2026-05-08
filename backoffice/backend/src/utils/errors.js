class ApiError extends Error {
  constructor(statusCode, message, details = {}) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'ApiError';
  }
}

const Errors = {
  UNAUTHORIZED: (details) => new ApiError(401, 'Unauthorized', details),
  FORBIDDEN: (details) => new ApiError(403, 'Forbidden', details),
  NOT_FOUND: (details) => new ApiError(404, 'Not Found', details),
  BAD_REQUEST: (details) => new ApiError(400, 'Bad Request', details),
  CONFLICT: (details) => new ApiError(409, 'Conflict', details),
  INTERNAL_ERROR: (details) => new ApiError(500, 'Internal Server Error', details),
  UNPROCESSABLE_ENTITY: (details) => new ApiError(422, 'Unprocessable Entity', details),
  RATE_LIMITED: (details) => new ApiError(429, 'Too Many Requests', details),
};

module.exports = { ApiError, Errors };
