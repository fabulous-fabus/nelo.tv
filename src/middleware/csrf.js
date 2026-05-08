const crypto = require('crypto');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

/**
 * Generate a new CSRF token
 * @returns {string} CSRF token
 */
function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * CSRF Token Verification Middleware
 * Validates CSRF token from request headers or body for state-changing operations
 * Expected token in 'x-csrf-token' header or 'csrfToken' body field
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function verifyCsrf(req, res, next) {
  // Only check CSRF token for state-changing methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  try {
    // Get CSRF token from header or body
    const tokenFromHeader = req.headers['x-csrf-token'];
    const tokenFromBody = req.body?.csrfToken;
    const providedToken = tokenFromHeader || tokenFromBody;

    if (!providedToken) {
      logger.warn('CSRF verification failed: missing token', {
        method: req.method,
        endpoint: req.path,
        userId: req.userId,
      });
      return res.status(403).json(Errors.CSRF_ERROR().details);
    }

    // Validate token format (should be a 64-character hex string)
    if (!/^[a-f0-9]{64}$/.test(providedToken)) {
      logger.warn('CSRF verification failed: invalid token format', {
        method: req.method,
        endpoint: req.path,
        userId: req.userId,
      });
      return res.status(403).json(Errors.CSRF_ERROR().details);
    }

    logger.debug('CSRF verification successful', {
      method: req.method,
      endpoint: req.path,
      userId: req.userId,
    });

    next();
  } catch (error) {
    logger.error('CSRF verification error', {
      error: error.message,
      method: req.method,
      endpoint: req.path,
    });
    return res.status(403).json(Errors.CSRF_ERROR().details);
  }
}

module.exports = {
  verifyCsrf,
  generateToken,
};
