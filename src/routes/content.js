const express = require('express');
const verifyToken = require('../middleware/verifyToken');
const UserModel = require('../models/user');
const SubscriptionModel = require('../models/subscription');
const CacheService = require('../services/cache');
const CryptoService = require('../services/crypto');
const XtreamService = require('../services/xtream');
const HmacService = require('../services/hmac');
const SubscriptionService = require('../services/subscription');
const logger = require('../utils/logger');
const { Errors } = require('../utils/errors');

const router = express.Router();

/**
 * GET /api/health
 * Health check endpoint - no authentication required
 * Returns: { status: 'ok', timestamp: ISO timestamp, version: '1.0.0' }
 */
router.get('/health', (req, res) => {
  try {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date(),
      version: '1.0.0',
    });
  } catch (error) {
    logger.error('Health check error', {
      error: error.message,
      ip: req.ip || req.connection.remoteAddress,
    });
    res.status(500).json({
      code: Errors.INTERNAL_ERROR.code,
      message: Errors.INTERNAL_ERROR.message,
    });
  }
});

/**
 * GET /api/channels
 * Fetch channels for the authenticated user
 * Uses cache with 1-hour TTL, falls back to Xtream API
 * Protected: requires Authorization header
 */
router.get('/channels', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const clientIp = req.ip || req.connection.remoteAddress;

    // Get user with subscription
    const user = await UserModel.findById(userId);
    if (!user) {
      logger.warn('Channels request failed: user not found', {
        userId,
        ip: clientIp,
      });
      return res.status(404).json({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    // Check cache first
    const cachedChannels = await CacheService.getChannelsCache(user.id);
    if (cachedChannels) {
      logger.info('Channels served from cache', {
        userId,
        ip: clientIp,
        channelCount: cachedChannels.length,
      });
      return res.status(200).json(cachedChannels);
    }

    // Decrypt Xtream URL
    const xtreamUrl = CryptoService.decryptFromString(user.xtreamUrl);
    const xtreamUsername = user.xtreamUsername;
    const xtreamPassword = user.xtreamPassword;

    // Fetch channels from Xtream
    const channels = await XtreamService.getChannels(xtreamUrl, xtreamUsername, xtreamPassword);

    // Cache the channels
    await CacheService.cacheChannels(user.id, channels);

    logger.info('Channels fetched from Xtream', {
      userId,
      ip: clientIp,
      channelCount: channels.length,
    });

    res.status(200).json(channels);
  } catch (error) {
    logger.error('Channels request error', {
      userId: req.userId,
      error: error.message,
      ip: req.ip || req.connection.remoteAddress,
    });
    res.status(500).json({
      code: Errors.INTERNAL_ERROR.code,
      message: Errors.INTERNAL_ERROR.message,
    });
  }
});

/**
 * GET /api/stream/:channel_id
 * Get a signed stream URL for a specific channel
 * Generates HMAC-signed URL valid for 4 hours (14400 seconds)
 * Protected: requires Authorization header
 */
router.get('/stream/:channel_id', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const channelId = req.params.channel_id;
    const clientIp = req.ip || req.connection.remoteAddress;

    // Validate channel ID
    if (!channelId) {
      return res.status(400).json({
        code: 'INVALID_CHANNEL',
        message: 'Channel ID is required',
      });
    }

    // Get user with subscription
    const user = await UserModel.findById(userId);
    if (!user) {
      logger.warn('Stream request failed: user not found', {
        userId,
        ip: clientIp,
      });
      return res.status(404).json({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    // Decrypt Xtream URL
    const xtreamUrl = CryptoService.decryptFromString(user.xtreamUrl);
    const xtreamUsername = user.xtreamUsername;
    const xtreamPassword = user.xtreamPassword;

    // Get stream URL from Xtream
    const streamUrl = XtreamService.getStreamUrl(xtreamUrl, xtreamUsername, xtreamPassword, channelId);

    // Generate signed URL (valid for 4 hours = 14400 seconds)
    const expiresIn = 14400;
    const proxyBaseUrl = process.env.PROXY_BASE_URL || 'http://localhost:3000/proxy/stream';
    const signedUrl = HmacService.generateSignedUrl(proxyBaseUrl, channelId, userId, expiresIn);

    logger.info('Stream URL requested', {
      userId,
      channelId,
      ip: clientIp,
    });

    res.status(200).json({
      stream_url: signedUrl,
      expires_in: expiresIn,
    });
  } catch (error) {
    logger.error('Stream request error', {
      userId: req.userId,
      channelId: req.params.channel_id,
      error: error.message,
      ip: req.ip || req.connection.remoteAddress,
    });
    res.status(500).json({
      code: Errors.INTERNAL_ERROR.code,
      message: Errors.INTERNAL_ERROR.message,
    });
  }
});

/**
 * GET /api/user_info
 * Get user subscription and account information
 * Protected: requires Authorization header
 */
router.get('/user_info', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const clientIp = req.ip || req.connection.remoteAddress;

    // Get user with subscription
    const user = await UserModel.findById(userId);
    if (!user) {
      logger.warn('User info request failed: user not found', {
        userId,
        ip: clientIp,
      });
      return res.status(404).json({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    // Get subscription
    const subscription = await SubscriptionModel.findByUserId(userId);
    if (!subscription) {
      logger.warn('User info request failed: subscription not found', {
        userId,
        ip: clientIp,
      });
      return res.status(404).json({
        code: 'SUBSCRIPTION_NOT_FOUND',
        message: 'Subscription not found',
      });
    }

    // Calculate days remaining
    const now = Date.now();
    const expirationTime = subscription.expirationDate.getTime ?
      subscription.expirationDate.getTime() :
      subscription.expirationDate;
    const daysLeft = Math.ceil((expirationTime - now) / (1000 * 60 * 60 * 24));

    // Get expiration alert
    const expirationAlert = SubscriptionService.getExpirationAlert(subscription);

    // Get alert message if alert exists
    let alertMessage = null;
    if (expirationAlert) {
      alertMessage = SubscriptionService.getExpirationMessage(
        expirationAlert.daysLeft,
        subscription.durationDays || 30,
        'fr'
      );
    }

    logger.info('User info retrieved', {
      userId,
      subscriptionActive: subscription.isActive,
      daysLeft,
      ip: clientIp,
    });

    res.status(200).json({
      status: subscription.isActive ? 'active' : 'inactive',
      expiration_date: subscription.expirationDate,
      days_remaining: daysLeft,
      subscription_days: subscription.durationDays || 30,
      active_connections: 1,
      alert: expirationAlert ? true : false,
      alert_message: alertMessage,
    });
  } catch (error) {
    logger.error('User info request error', {
      userId: req.userId,
      error: error.message,
      ip: req.ip || req.connection.remoteAddress,
    });
    res.status(500).json({
      code: Errors.INTERNAL_ERROR.code,
      message: Errors.INTERNAL_ERROR.message,
    });
  }
});

module.exports = router;
