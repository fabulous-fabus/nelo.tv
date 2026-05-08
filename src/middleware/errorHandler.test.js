const errorHandler = require('./errorHandler');
const { ApiError } = require('../utils/errors');

// Mock logger
jest.mock('../utils/logger', () => ({
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('errorHandler Middleware', () => {
  let err, req, res, next;

  beforeEach(() => {
    req = {
      ip: '127.0.0.1',
      path: '/test-endpoint',
      method: 'GET',
      connection: { remoteAddress: '127.0.0.1' },
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  describe('ApiError Handling', () => {
    test('should return status code and error details from ApiError', () => {
      err = new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password',
      });
    });

    test('should handle 403 Forbidden ApiError', () => {
      err = new ApiError(403, 'FORBIDDEN', 'Access denied');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        code: 'FORBIDDEN',
        message: 'Access denied',
      });
    });

    test('should handle 429 Rate Limit ApiError', () => {
      err = new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'Too many requests');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(429);
      expect(res.json).toHaveBeenCalledWith({
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests',
      });
    });

    test('should handle multiple different ApiError instances', () => {
      const errors = [
        new ApiError(400, 'BAD_REQUEST', 'Invalid input'),
        new ApiError(401, 'UNAUTHORIZED', 'Unauthorized access'),
        new ApiError(500, 'INTERNAL_ERROR', 'Server error'),
      ];

      errors.forEach((apiError) => {
        res.status.mockClear();
        res.json.mockClear();

        errorHandler(apiError, req, res, next);

        expect(res.status).toHaveBeenCalledWith(apiError.statusCode);
        expect(res.json).toHaveBeenCalledWith({
          code: apiError.code,
          message: apiError.message,
        });
      });
    });
  });

  describe('Generic Error Handling', () => {
    test('should return 500 for generic Error', () => {
      err = new Error('Something went wrong');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    });

    test('should return 500 for any non-ApiError', () => {
      err = new TypeError('Cannot read property of undefined');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    });

    test('should never expose stack trace to client', () => {
      err = new Error('Database connection failed');
      err.stack = 'Error: Database connection failed\n    at ...'; // Simplified stack

      errorHandler(err, req, res, next);

      const responseBody = res.json.mock.calls[0][0];
      expect(responseBody).not.toHaveProperty('stack');
      expect(JSON.stringify(responseBody)).not.toContain('at ');
    });

    test('should not expose error details in response', () => {
      err = new Error('Secret database error');

      errorHandler(err, req, res, next);

      const responseBody = res.json.mock.calls[0][0];
      expect(responseBody.message).not.toContain('Secret');
      expect(responseBody.message).toBe('Internal server error');
    });
  });

  describe('Logging', () => {
    test('should log ApiError with warning level', () => {
      const logger = require('../utils/logger');
      logger.warn.mockClear();
      err = new ApiError(401, 'INVALID_TOKEN', 'Invalid token');

      errorHandler(err, req, res, next);

      expect(logger.warn).toHaveBeenCalled();
      expect(logger.warn.mock.calls[0][0]).toBe('API Error');
    });

    test('should log generic error with error level', () => {
      const logger = require('../utils/logger');
      logger.error.mockClear();
      err = new Error('Unexpected error');

      errorHandler(err, req, res, next);

      expect(logger.error).toHaveBeenCalled();
      expect(logger.error.mock.calls[0][0]).toBe('Unhandled Error');
    });

    test('should include request context in logs', () => {
      const logger = require('../utils/logger');
      logger.warn.mockClear();
      req.method = 'POST';
      req.path = '/api/login';
      err = new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');

      errorHandler(err, req, res, next);

      const logCall = logger.warn.mock.calls[0][1];
      expect(logCall).toHaveProperty('method', 'POST');
      expect(logCall).toHaveProperty('endpoint', '/api/login');
    });

    test('should include error code in logs for ApiError', () => {
      const logger = require('../utils/logger');
      logger.warn.mockClear();
      err = new ApiError(401, 'INVALID_TOKEN', 'Invalid token');

      errorHandler(err, req, res, next);

      const logCall = logger.warn.mock.calls[0][1];
      expect(logCall.code).toBe('INVALID_TOKEN');
    });

    test('should include stack trace in logs for generic errors', () => {
      const logger = require('../utils/logger');
      logger.error.mockClear();
      err = new Error('Database connection failed');

      errorHandler(err, req, res, next);

      const logCall = logger.error.mock.calls[0][1];
      expect(logCall).toHaveProperty('stack');
      expect(logCall.stack).toMatch(/Database connection failed/);
    });
  });

  describe('IP Logging', () => {
    test('should use req.ip for logging when available', () => {
      const logger = require('../utils/logger');
      logger.warn.mockClear();
      req.ip = '192.168.1.100';
      err = new ApiError(401, 'INVALID_TOKEN', 'Invalid token');

      errorHandler(err, req, res, next);

      const logCall = logger.warn.mock.calls[0][1];
      expect(logCall.ip).toBe('192.168.1.100');
    });

    test('should fallback to connection.remoteAddress when req.ip is unavailable', () => {
      const logger = require('../utils/logger');
      logger.warn.mockClear();
      req.ip = null;
      req.connection.remoteAddress = '10.0.0.1';
      err = new ApiError(401, 'INVALID_TOKEN', 'Invalid token');

      errorHandler(err, req, res, next);

      const logCall = logger.warn.mock.calls[0][1];
      expect(logCall.ip).toBe('10.0.0.1');
    });
  });

  describe('Edge Cases', () => {
    test('should handle error without message property', () => {
      err = { name: 'CustomError' }; // Object without message

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    });

    test('should handle error with undefined message', () => {
      err = new Error();
      err.message = undefined;

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    });

    test('should handle ApiError with custom status code', () => {
      err = new ApiError(418, 'TEAPOT', "I'm a teapot");

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(418);
      expect(res.json).toHaveBeenCalledWith({
        code: 'TEAPOT',
        message: "I'm a teapot",
      });
    });
  });
});
