const redisClient = require('../config/redis');
const logger = require('../utils/logger');

const CacheService = {
  /**
   * Add a token to the blacklist with expiration
   * @param {string} token - Token to blacklist
   * @param {Date} expiresAt - Expiration date of the token
   * @returns {Promise<void>}
   */
  async addToBlacklist(token, expiresAt) {
    try {
      // Calculate TTL in seconds
      const now = Date.now();
      const expiresAtMs = expiresAt.getTime ? expiresAt.getTime() : expiresAt;
      const ttl = Math.ceil((expiresAtMs - now) / 1000);

      // Only add to blacklist if TTL is positive
      if (ttl > 0) {
        await redisClient.setEx(`blacklist:${token}`, ttl, 'true');
        logger.info(`Token added to blacklist with TTL: ${ttl}s`);
      }
    } catch (error) {
      logger.error(`Failed to add token to blacklist: ${error.message}`);
      throw error;
    }
  },

  /**
   * Check if a token is blacklisted
   * @param {string} token - Token to check
   * @returns {Promise<boolean>}
   */
  async isBlacklisted(token) {
    try {
      const result = await redisClient.get(`blacklist:${token}`);
      return result !== null;
    } catch (error) {
      logger.error(`Failed to check blacklist status: ${error.message}`);
      throw error;
    }
  },

  /**
   * Cache channels for a vendor
   * @param {string} vendorId - Vendor ID
   * @param {Array} channels - Channels data to cache
   * @returns {Promise<void>}
   */
  async cacheChannels(vendorId, channels) {
    try {
      const ttl = 3600; // 1 hour
      await redisClient.setEx(`channels:${vendorId}`, ttl, JSON.stringify(channels));
      logger.info(`Channels cached for vendor ${vendorId} with TTL: ${ttl}s`);
    } catch (error) {
      logger.error(`Failed to cache channels for vendor ${vendorId}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Get cached channels for a vendor
   * @param {string} vendorId - Vendor ID
   * @returns {Promise<Array|null>}
   */
  async getChannelsCache(vendorId) {
    try {
      const cached = await redisClient.get(`channels:${vendorId}`);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      logger.error(`Failed to get channels cache for vendor ${vendorId}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Store session data in Redis
   * @param {string} userId - User ID
   * @param {Object} sessionData - Session data to store
   * @param {number} ttl - Time to live in seconds (default: 86400 = 24 hours)
   * @returns {Promise<void>}
   */
  async storeSession(userId, sessionData, ttl = 86400) {
    try {
      await redisClient.setEx(`session:${userId}`, ttl, JSON.stringify(sessionData));
      logger.info(`Session stored for user ${userId} with TTL: ${ttl}s`);
    } catch (error) {
      logger.error(`Failed to store session for user ${userId}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Retrieve session data from Redis
   * @param {string} userId - User ID
   * @returns {Promise<Object|null>}
   */
  async getSession(userId) {
    try {
      const cached = await redisClient.get(`session:${userId}`);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      logger.error(`Failed to get session for user ${userId}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Delete session data from Redis
   * @param {string} userId - User ID
   * @returns {Promise<void>}
   */
  async deleteSession(userId) {
    try {
      await redisClient.del(`session:${userId}`);
      logger.info(`Session deleted for user ${userId}`);
    } catch (error) {
      logger.error(`Failed to delete session for user ${userId}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Cleanup task - logs info about automatic expiration via TTL
   * Redis automatically removes expired keys, no manual cleanup needed
   * @returns {Promise<void>}
   */
  async cleanup() {
    logger.info('Redis cleanup task executed (automatic expiration via TTL)');
  },
};

module.exports = CacheService;
