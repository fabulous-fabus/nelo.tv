const verifyToken = require('./verifyToken');
const JwtService = require('../services/jwt');
const CacheService = require('../services/cache');
const { Errors } = require('../utils/errors');

// Mock dependencies
jest.mock('../services/jwt');
jest.mock('../services/cache');
jest.mock('../utils/logger', () => ({
  warn: jest.fn(),
  info: jest.fn(),
  error: jest.fn(),
}));

describe('verifyToken Middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      headers: {},
      ip: '127.0.0.1',
      path: '/protected-route',
      connection: { remoteAddress: '127.0.0.1' },
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('Missing Token', () => {
    test('should return 401 when Authorization header is missing', async () => {
      req.headers = {};

      await verifyToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.MISSING_TOKEN.code,
        message: Errors.MISSING_TOKEN.message,
      });
      expect(next).not.toHaveBeenCalled();
    });

    test('should return 401 when Authorization header format is invalid', async () => {
      req.headers.authorization = 'InvalidFormat token';

      await verifyToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.MISSING_TOKEN.code,
        message: Errors.MISSING_TOKEN.message,
      });
      expect(next).not.toHaveBeenCalled();
    });

    test('should return 401 when no token follows Bearer', async () => {
      req.headers.authorization = 'Bearer';

      await verifyToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.MISSING_TOKEN.code,
        message: Errors.MISSING_TOKEN.message,
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('Blacklisted Token', () => {
    test('should return 401 when token is blacklisted', async () => {
      const token = 'valid.jwt.token';
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(true);

      await verifyToken(req, res, next);

      expect(CacheService.isBlacklisted).toHaveBeenCalledWith(token);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.TOKEN_BLACKLISTED.code,
        message: Errors.TOKEN_BLACKLISTED.message,
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('Invalid Token', () => {
    test('should return 401 when token signature is invalid', async () => {
      const token = 'invalid.jwt.token';
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(false);
      JwtService.verifyToken.mockReturnValue(null);

      await verifyToken(req, res, next);

      expect(JwtService.verifyToken).toHaveBeenCalledWith(token);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
      expect(next).not.toHaveBeenCalled();
    });

    test('should return 401 when token is expired', async () => {
      const token = 'expired.jwt.token';
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(false);
      JwtService.verifyToken.mockReturnValue(null);

      await verifyToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('Valid Token', () => {
    test('should call next() and set userId and token on request', async () => {
      const token = 'valid.jwt.token';
      const decodedPayload = {
        userId: 'user-123',
        type: 'access',
      };
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(false);
      JwtService.verifyToken.mockReturnValue(decodedPayload);

      await verifyToken(req, res, next);

      expect(req.userId).toBe('user-123');
      expect(req.token).toBe(token);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    test('should extract userId from decoded token', async () => {
      const token = 'valid.jwt.token';
      const userId = 'user-456';
      const decodedPayload = {
        userId,
        type: 'access',
      };
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(false);
      JwtService.verifyToken.mockReturnValue(decodedPayload);

      await verifyToken(req, res, next);

      expect(req.userId).toBe(userId);
      expect(next).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    test('should catch and handle errors from CacheService', async () => {
      const token = 'valid.jwt.token';
      req.headers.authorization = `Bearer ${token}`;
      const error = new Error('Redis connection failed');
      CacheService.isBlacklisted.mockRejectedValue(error);

      await verifyToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
    });

    test('should catch and handle unexpected errors', async () => {
      const token = 'valid.jwt.token';
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockRejectedValue(new Error('Unexpected error'));

      await verifyToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
    });
  });

  describe('IP Logging', () => {
    test('should use req.ip for logging when available', async () => {
      const token = 'valid.jwt.token';
      req.ip = '192.168.1.100';
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(false);
      JwtService.verifyToken.mockReturnValue({ userId: 'user-123' });

      await verifyToken(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    test('should fallback to connection.remoteAddress when req.ip is unavailable', async () => {
      const token = 'valid.jwt.token';
      req.ip = undefined;
      req.connection.remoteAddress = '10.0.0.1';
      req.headers.authorization = `Bearer ${token}`;
      CacheService.isBlacklisted.mockResolvedValue(false);
      JwtService.verifyToken.mockReturnValue({ userId: 'user-123' });

      await verifyToken(req, res, next);

      expect(next).toHaveBeenCalled();
    });
  });
});
