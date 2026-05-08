const JwtService = require('../services/jwt');
const CacheService = require('../services/cache');
const { ApiError, Errors } = require('../utils/errors');
const logger = require('../utils/logger');

/**
 * JWT Token Verification Middleware
 * Extracts Bearer token from Authorization header, validates signature,
 * checks blacklist, and sets req.userId and req.vendorId on success.
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @throws {ApiError} MISSING_TOKEN, TOKEN_BLACKLISTED, or INVALID_TOKEN
 */
async function verifyAuth(req, res, next) {
  try {
    // Extract client IP for logging
    const clientIp = req.ip || req.connection.remoteAddress;

    // Get Authorization header
    const authHeader = req.headers.authorization;

    // Check if Authorization header is present
    if (!authHeader) {
      logger.warn('Auth verification failed: missing authorization header', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json(Errors.MISSING_TOKEN.details);
    }

    // Extract Bearer token from "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      logger.warn('Auth verification failed: invalid authorization header format', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json(Errors.MISSING_TOKEN.details);
    }

    const token = parts[1];

    // Verify token signature
    const decoded = JwtService.verify(token);
    if (!decoded) {
      logger.warn('Auth verification failed: invalid token signature', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json(Errors.INVALID_TOKEN.details);
    }

    // Check if token is blacklisted
    const isBlacklisted = await CacheService.get(`blacklist:${token}`);
    if (isBlacklisted) {
      logger.warn('Auth verification failed: token blacklisted', {
        ip: clientIp,
        userId: decoded.userId,
        endpoint: req.path,
      });
      return res.status(401).json(Errors.TOKEN_BLACKLISTED.details);
    }

    // Set user and vendor context on request
    req.userId = decoded.userId;
    req.vendorId = decoded.vendorId;
    req.token = token;

    logger.debug('Auth verification successful', {
      userId: decoded.userId,
      vendorId: decoded.vendorId,
      endpoint: req.path,
    });

    next();
  } catch (error) {
    logger.error('Auth verification error', {
      error: error.message,
      endpoint: req.path,
    });
    return res.status(401).json(Errors.INVALID_TOKEN.details);
  }
}

module.exports = verifyAuth;
