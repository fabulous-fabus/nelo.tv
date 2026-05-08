// Import centralized PrismaClient instance
const prisma = require('../config/prisma');

const SubscriptionModel = {
  /**
   * Find subscription by userId
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  async findByUserId(userId) {
    return prisma.subscription.findUnique({
      where: { userId },
    });
  },

  /**
   * Create a new subscription
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async create(data) {
    return prisma.subscription.create({
      data,
    });
  },

  /**
   * Update a subscription by id
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async update(id, data) {
    return prisma.subscription.update({
      where: { id },
      data,
    });
  },

  /**
   * Find subscriptions by expiration date range with isActive=true
   * @param {Date} startDate
   * @param {Date} endDate
   * @returns {Promise<Array>}
   */
  async findByExpirationRange(startDate, endDate) {
    return prisma.subscription.findMany({
      where: {
        expirationDate: {
          gte: startDate,
          lte: endDate,
        },
        isActive: true,
      },
    });
  },
};

module.exports = SubscriptionModel;
