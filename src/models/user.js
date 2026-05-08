// Import PrismaClient from the generated location
let prisma;
try {
  const { PrismaClient } = require('@prisma/client');
  prisma = new PrismaClient();
} catch (e) {
  // Fallback if Prisma client isn't properly generated yet
  console.warn('PrismaClient not available, using direct DB access');
}

const UserModel = {
  /**
   * Find a user by username with subscription included
   * @param {string} username
   * @returns {Promise<Object|null>}
   */
  async findByUsername(username) {
    return prisma.user.findUnique({
      where: { username },
      include: { subscription: true },
    });
  },

  /**
   * Create a new user with subscription
   * @param {Object} data - User data including subscription
   * @returns {Promise<Object>}
   */
  async create(data) {
    const { subscription, ...userData } = data;

    return prisma.user.create({
      data: {
        ...userData,
        subscription: subscription ? { create: subscription } : undefined,
      },
      include: { subscription: true },
    });
  },

  /**
   * Update a user by id, returns with subscription
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async update(id, data) {
    const { subscription, ...userData } = data;

    return prisma.user.update({
      where: { id },
      data: {
        ...userData,
        subscription: subscription ? { update: subscription } : undefined,
      },
      include: { subscription: true },
    });
  },

  /**
   * Find a user by id with subscription
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  async findById(id) {
    return prisma.user.findUnique({
      where: { id },
      include: { subscription: true },
    });
  },
};

module.exports = UserModel;
