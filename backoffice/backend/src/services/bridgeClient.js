const bridgePrisma = require('../config/bridgePrisma');
const { client: redis } = require('../config/redis');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const { Errors } = require('../utils/errors');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const BRIDGE_JWT_SECRET = process.env.BRIDGE_JWT_SECRET;
if (!BRIDGE_JWT_SECRET) {
  throw new Error('BRIDGE_JWT_SECRET not configured');
}

/**
 * Create a new bridge user with subscription
 * Writes to Bridge database, issues Bridge JWT
 * @param {Object} params - { xtreamUrl, xtreamUsername, xtreamPassword, durationDays, vendorId, clientId }
 * @returns {Object} { bridgeUserId, bridgeToken, bridgeTokenExpiresAt }
 */
const createBridgeUser = async ({ xtreamUrl, xtreamUsername, xtreamPassword, durationDays, vendorId, clientId }) => {
  try {
    const startDate = new Date();
    const expirationDate = new Date(startDate);
    expirationDate.setDate(expirationDate.getDate() + durationDays);

    // Create User in Bridge schema
    const bridgeUser = await bridgePrisma.user.create({
      data: {
        username: xtreamUsername,
        passwordHash: xtreamPassword, // In real impl, hash this
        xtreamUrl,
        xtreamUsername,
        xtreamPassword,
        platform: 'web', // Default platform
        deviceId: `${vendorId}-${clientId}`,
      },
    });

    // Create Subscription in Bridge schema
    const subscription = await bridgePrisma.subscription.create({
      data: {
        userId: bridgeUser.id,
        vendorId,
        durationDays,
        startDate,
        expirationDate,
        isActive: true,
        renewalAttempts: 0,
      },
    });

    // Generate Bridge JWT token
    const bridgeToken = jwt.sign(
      {
        userId: bridgeUser.id,
        type: 'access',
        vendorId,
      },
      BRIDGE_JWT_SECRET,
      { expiresIn: `${durationDays * 24}h` }
    );

    const tokenExpiresAt = new Date(Date.now() + durationDays * MS_PER_DAY);

    logger.info('Bridge user created', {
      bridgeUserId: bridgeUser.id,
      vendorId,
      clientId,
      expirationDate,
    });

    return {
      bridgeUserId: bridgeUser.id,
      bridgeToken,
      bridgeTokenExpiresAt: tokenExpiresAt,
    };
  } catch (error) {
    logger.error('Failed to create bridge user', {
      error: error.message,
      vendorId,
    });
    throw Errors.INTERNAL_ERROR({ reason: 'Failed to provision service' });
  }
};

/**
 * Revoke a bridge user subscription
 * Blacklist token in Redis + mark subscription inactive
 * Target: < 100ms total
 * @param {string} bridgeToken - JWT token to revoke
 * @param {Date} bridgeTokenExpiresAt - Token expiration time
 * @returns {Promise<void>}
 */
const revokeBridgeUser = async (bridgeToken, bridgeTokenExpiresAt) => {
  try {
    const ttl = Math.ceil((bridgeTokenExpiresAt - Date.now()) / 1000);

    if (ttl > 0) {
      // Add to Redis blacklist
      await redis.setEx(`blacklist:${bridgeToken}`, ttl, 'true');
    }

    // Mark subscription inactive in Bridge DB
    const decoded = jwt.decode(bridgeToken);
    if (decoded && decoded.userId) {
      await bridgePrisma.subscription.updateMany({
        where: { userId: decoded.userId },
        data: { isActive: false },
      });
    }

    logger.info('Bridge user revoked', { userId: decoded?.userId });
  } catch (error) {
    logger.error('Failed to revoke bridge user', { error: error.message });
    throw error;
  }
};

/**
 * Suspend a bridge user (mark inactive without blacklist)
 * @param {string} bridgeUserId - Bridge user ID
 * @returns {Promise<void>}
 */
const suspendBridgeUser = async (bridgeUserId) => {
  try {
    await bridgePrisma.subscription.updateMany({
      where: { userId: bridgeUserId },
      data: { isActive: false },
    });

    logger.info('Bridge user suspended', { userId: bridgeUserId });
  } catch (error) {
    logger.error('Failed to suspend bridge user', { error: error.message });
    throw error;
  }
};

/**
 * Renew a bridge user subscription
 * Update expiration date + reactivate
 * @param {string} bridgeUserId - Bridge user ID
 * @param {Date} newExpirationDate - New expiration date
 * @returns {Promise<void>}
 */
const renewBridgeUser = async (bridgeUserId, newExpirationDate) => {
  try {
    await bridgePrisma.subscription.updateMany({
      where: { userId: bridgeUserId },
      data: {
        expirationDate: newExpirationDate,
        isActive: true,
        renewalAttempts: 0,
      },
    });

    logger.info('Bridge user renewed', {
      userId: bridgeUserId,
      newExpirationDate,
    });
  } catch (error) {
    logger.error('Failed to renew bridge user', { error: error.message });
    throw error;
  }
};

module.exports = {
  createBridgeUser,
  revokeBridgeUser,
  suspendBridgeUser,
  renewBridgeUser,
};
