const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();

const bruteForce = require('../middleware/bruteForce');
const UserModel = require('../models/user');
const SubscriptionModel = require('../models/subscription');
const SubscriptionService = require('../services/subscription');
const JwtService = require('../services/jwt');
const CacheService = require('../services/cache');
const logger = require('../utils/logger');
const { ApiError, Errors } = require('../utils/errors');

/**
 * Helper function to get client IP address
 * @param {Object} req - Express request object
 * @returns {string} Client IP address
 */
function getClientIP(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

/**
 * POST /auth/login
 * Login endpoint with username and password
 * Body: { username, password, device_id, platform }
 */
router.post('/login', bruteForce.prevent, async (req, res, next) => {
  try {
    const { username, password, device_id, platform } = req.body;
    const clientIP = getClientIP(req);

    // Validate required fields
    if (!username || !password) {
      logger.warn(`Login attempt with missing credentials from IP: ${clientIP}`);
      return next(Errors.INVALID_CREDENTIALS);
    }

    // Find user by username
    const user = await UserModel.findByUsername(username);
    if (!user) {
      logger.warn(`Login attempt for non-existent user: ${username} from IP: ${clientIP}`);
      return next(Errors.INVALID_CREDENTIALS);
    }

    // Compare password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      logger.warn(`Failed login attempt for user: ${username} from IP: ${clientIP}`);
      return next(Errors.INVALID_CREDENTIALS);
    }

    // Find subscription for user
    let subscription = user.subscription;
    if (!subscription) {
      subscription = await SubscriptionModel.findByUserId(user.id);
    }

    if (!subscription) {
      logger.error(`No subscription found for user: ${user.id}`);
      return next(new ApiError(403, 'NO_SUBSCRIPTION', 'No active subscription found'));
    }

    // Validate subscription
    try {
      SubscriptionService.validateSubscription(subscription);
    } catch (error) {
      logger.warn(`Login rejected due to invalid subscription for user: ${user.id}`);
      return next(error);
    }

    // Generate tokens
    const { accessToken, refreshToken, expiresAt } = JwtService.generateTokens(
      user.id,
      subscription.durationDays
    );

    // Store session in cache
    const loginTime = new Date();
    const sessionData = {
      userId: user.id,
      username: user.username,
      deviceId: device_id || null,
      platform: platform || 'web',
      loginTime: loginTime.toISOString(),
      ip: clientIP,
    };

    // Calculate TTL based on subscription duration
    const ttl = subscription.durationDays * 24 * 60 * 60;
    await CacheService.storeSession(user.id, sessionData, ttl);

    // Log successful login
    logger.info(`Successful login for user: ${user.username} (${user.id}) from IP: ${clientIP} on platform: ${platform || 'web'}`);

    // Return response
    return res.status(200).json({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: expiresAt.toISOString(),
      duration_days: subscription.durationDays,
      platform: platform || 'web',
    });
  } catch (error) {
    logger.error(`Login endpoint error: ${error.message}`);
    return next(error);
  }
});

/**
 * POST /auth/refresh
 * Refresh access token using refresh token
 * Body: { refresh_token }
 */
router.post('/refresh', async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    const clientIP = getClientIP(req);

    if (!refresh_token) {
      logger.warn(`Refresh attempt without token from IP: ${clientIP}`);
      return next(Errors.MISSING_TOKEN);
    }

    // Verify token
    const decoded = JwtService.verifyToken(refresh_token);
    if (!decoded) {
      logger.warn(`Refresh attempt with invalid token from IP: ${clientIP}`);
      return next(Errors.INVALID_TOKEN);
    }

    // Check token type
    if (decoded.type !== 'refresh') {
      logger.warn(`Refresh attempt with non-refresh token from IP: ${clientIP}`);
      return next(new ApiError(401, 'INVALID_TOKEN_TYPE', 'Token is not a refresh token'));
    }

    // Check if token is blacklisted
    const isBlacklisted = await CacheService.isBlacklisted(refresh_token);
    if (isBlacklisted) {
      logger.warn(`Refresh attempt with blacklisted token for user: ${decoded.userId} from IP: ${clientIP}`);
      return next(Errors.TOKEN_BLACKLISTED);
    }

    // Get user subscription
    const subscription = await SubscriptionModel.findByUserId(decoded.userId);
    if (!subscription) {
      logger.error(`No subscription found for user during refresh: ${decoded.userId}`);
      return next(new ApiError(403, 'NO_SUBSCRIPTION', 'No active subscription found'));
    }

    // Validate subscription
    try {
      SubscriptionService.validateSubscription(subscription);
    } catch (error) {
      logger.warn(`Token refresh rejected due to invalid subscription for user: ${decoded.userId}`);
      return next(error);
    }

    // Attempt auto-renewal
    const wasRenewed = await SubscriptionService.attemptAutoRenewal(subscription);
    if (wasRenewed) {
      logger.info(`Auto-renewal successful during token refresh for user: ${decoded.userId}`);
    }

    // Generate new tokens
    const { accessToken, refreshToken, expiresAt } = JwtService.generateTokens(
      decoded.userId,
      subscription.durationDays
    );

    // Decode original refresh token to get expiration time
    const oldTokenDecoded = JwtService.decodeToken(refresh_token);
    const oldTokenExpiration = oldTokenDecoded ? new Date(oldTokenDecoded.exp * 1000) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // Blacklist old refresh token
    await CacheService.addToBlacklist(refresh_token, oldTokenExpiration);

    // Log token refresh
    logger.info(`Token refreshed for user: ${decoded.userId} from IP: ${clientIP}`);

    // Return response
    return res.status(200).json({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: expiresAt.toISOString(),
    });
  } catch (error) {
    logger.error(`Refresh endpoint error: ${error.message}`);
    return next(error);
  }
});

/**
 * POST /auth/logout
 * Logout endpoint - blacklists token and deletes session
 * Requires Authorization header with Bearer token
 */
router.post('/logout', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const clientIP = getClientIP(req);

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn(`Logout attempt without valid Authorization header from IP: ${clientIP}`);
      return next(Errors.MISSING_TOKEN);
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token
    const decoded = JwtService.verifyToken(token);
    if (!decoded) {
      logger.warn(`Logout attempt with invalid token from IP: ${clientIP}`);
      return next(Errors.INVALID_TOKEN);
    }

    // Decode token to get expiration time
    const decodedFull = JwtService.decodeToken(token);
    const tokenExpiration = decodedFull ? new Date(decodedFull.exp * 1000) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // Blacklist token
    await CacheService.addToBlacklist(token, tokenExpiration);

    // Delete session
    await CacheService.deleteSession(decoded.userId);

    // Log logout
    logger.info(`User logged out: ${decoded.userId} from IP: ${clientIP}`);

    // Return success response
    return res.status(200).json({
      code: 'SUCCESS',
      message: 'Logged out successfully',
    });
  } catch (error) {
    logger.error(`Logout endpoint error: ${error.message}`);
    return next(error);
  }
});

/**
 * GET /auth/token/check
 * Validate access token and return subscription status.
 * Called by iOS/tvOS/Android at app startup to skip login if token still valid.
 */
router.get('/token/check', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(Errors.MISSING_TOKEN);
    }
    const token = authHeader.substring(7);

    // Check blacklist first
    const isBlacklisted = await CacheService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      return next(Errors.TOKEN_REVOKED || new ApiError(401, 'TOKEN_REVOKED', 'Token has been revoked'));
    }

    const decoded = JwtService.verifyToken(token);
    if (!decoded) {
      return next(Errors.INVALID_TOKEN);
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || !user.subscription) {
      return next(Errors.INVALID_TOKEN);
    }

    const sub = user.subscription;
    const now = new Date();
    const expiresAt = new Date(sub.expirationDate);
    const msLeft = expiresAt - now;
    const daysRemaining = Math.max(0, Math.floor(msLeft / (1000 * 60 * 60 * 24)));

    return res.status(200).json({
      valid: sub.isActive && msLeft > 0,
      days_remaining: daysRemaining,
      expires_at: expiresAt.toISOString(),
      duration_days: sub.durationDays,
    });
  } catch (error) {
    logger.error(`Token check error: ${error.message}`);
    return next(error);
  }
});

module.exports = router;
