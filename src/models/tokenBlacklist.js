// Import centralized PrismaClient instance
const prisma = require('../config/prisma');

const TokenBlacklistModel = {
  /**
   * Add a token to the blacklist
   * @param {string} userId
   * @param {string} token
   * @param {Date} expiresAt
   * @returns {Promise<Object>}
   */
  async add(userId, token, expiresAt) {
    return prisma.tokenBlacklist.create({
      data: {
        userId,
        token,
        expiresAt,
      },
    });
  },

  /**
   * Check if a token is blacklisted
   * @param {string} token
   * @returns {Promise<Object|null>}
   */
  async findByToken(token) {
    return prisma.tokenBlacklist.findFirst({
      where: { token },
    });
  },

  /**
   * Remove all expired tokens
   * @returns {Promise<Object>}
   */
  async cleanExpired() {
    return prisma.tokenBlacklist.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });
  },
};

module.exports = TokenBlacklistModel;
