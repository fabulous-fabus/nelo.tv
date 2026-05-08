const JwtService = require('../services/jwt');
const CacheService = require('../services/cache');
const { ApiError, Errors } = require('../utils/errors');
const logger = require('../utils/logger');

/**
 * JWT Token Verification Middleware
 * Extracts Bearer token from Authorization header, validates signature,
 * checks blacklist, and sets req.userId and req.token on success.
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @throws {ApiError} MISSING_TOKEN, TOKEN_BLACKLISTED, or INVALID_TOKEN
 */
async function verifyToken(req, res, next) {
  try {
    // Extract client IP for logging
    const clientIp = req.ip || req.connection.remoteAddress;

    // Get Authorization header
    const authHeader = req.headers.authorization;

    // Check if Authorization header is present
    if (!authHeader) {
      logger.warn('Token verification failed: missing authorization header', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json({
        code: Errors.MISSING_TOKEN.code,
        message: Errors.MISSING_TOKEN.message,
      });
    }

    // Extract Bearer token from "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      logger.warn('Token verification failed: invalid authorization header format', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json({
        code: Errors.MISSING_TOKEN.code,
        message: Errors.MISSING_TOKEN.message,
      });
    }

    const token = parts[1];

    // Check if token is blacklisted
    const isBlacklisted = await CacheService.isBlacklisted(token);
    if (isBlacklisted) {
      logger.warn('Token verification failed: token blacklisted', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json({
        code: Errors.TOKEN_BLACKLISTED.code,
        message: Errors.TOKEN_BLACKLISTED.message,
      });
    }

    // Verify token signature and expiration
    const decoded = JwtService.verifyToken(token);
    if (!decoded) {
      logger.warn('Token verification failed: invalid or expired token', {
        ip: clientIp,
        endpoint: req.path,
      });
      return res.status(401).json({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
    }

    // Set userId and token on request object for downstream handlers
    req.userId = decoded.userId;
    req.token = token;

    // Log successful verification
    logger.info('Token verified successfully', {
      userId: decoded.userId,
      ip: clientIp,
      endpoint: req.path,
    });

    next();
  } catch (error) {
    logger.error('Token verification error', {
      error: error.message,
      ip: req.ip || req.connection.remoteAddress,
    });
    return res.status(401).json({
      code: Errors.INVALID_TOKEN.code,
      message: Errors.INVALID_TOKEN.message,
    });
  }
}

module.exports = verifyToken;
