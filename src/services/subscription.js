const prisma = require('../config/prisma');
const bridgeClient = require('./bridgeClient');
const logger = require('../utils/logger');
const { ApiError } = require('../utils/errors');

/**
 * Subscription Service - CRUD and business logic
 */

/**
 * Create new subscription with Bridge user
 * @param {string} vendorId - Vendor ID
 * @param {string} clientId - Client ID
 * @param {Object} data - Subscription data
 * @returns {Promise<Object>} Created subscription
 */
const create = async (vendorId, clientId, data) => {
  try {
    // Validate client exists and belongs to vendor
    const client = await prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client || client.vendorId !== vendorId) {
      throw new ApiError(404, 'NOT_FOUND', 'Client not found');
    }

    // Create Bridge user
    const bridgeResult = await bridgeClient.createBridgeUser({
      xtreamUrl: data.xtreamUrl,
      xtreamUsername: data.xtreamUsername,
      xtreamPassword: data.xtreamPassword,
      durationDays: data.durationDays,
      vendorId,
      clientId,
    });

    // Create Subscription record
    const subscription = await prisma.subscription.create({
      data: {
        vendorId,
        clientId,
        bridgeUserId: bridgeResult.bridgeUserId,
        xtreamUsername: data.xtreamUsername,
        xtreamPassword: data.xtreamPassword,
        durationDays: data.durationDays,
        startDate: new Date(),
        expirationDate: new Date(Date.now() + data.durationDays * 24 * 60 * 60 * 1000),
        status: 'ACTIVE',
        bridgeToken: bridgeResult.bridgeToken,
        priceAmount: data.priceAmount || 0,
        currency: data.currency || 'EUR',
      },
      include: { client: true },
    });

    // Create Payment record if amount provided
    if (data.priceAmount) {
      await prisma.payment.create({
        data: {
          vendorId,
          subscriptionId: subscription.id,
          amount: data.priceAmount,
          currency: data.currency || 'EUR',
          status: 'UNPAID',
          method: data.paymentMethod || 'INVOICE',
          notes: data.paymentNotes,
        },
      });
    }

    logger.info('Subscription created', {
      vendorId,
      subscriptionId: subscription.id,
      clientId,
    });

    return subscription;
  } catch (error) {
    logger.error('Failed to create subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Renew subscription
 * @param {string} subscriptionId - Subscription ID
 * @param {string} vendorId - Vendor ID
 * @returns {Promise<Object>} Updated subscription
 */
const renew = async (subscriptionId, vendorId) => {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
    });

    if (!subscription || subscription.vendorId !== vendorId) {
      throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    }

    const newExpirationDate = new Date(Date.now() + subscription.durationDays * 24 * 60 * 60 * 1000);

    // Update Bridge subscription
    await bridgeClient.renewBridgeUser(subscription.bridgeUserId, newExpirationDate);

    // Update local subscription
    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        expirationDate: newExpirationDate,
        status: 'ACTIVE',
        startDate: new Date(),
      },
    });

    logger.info('Subscription renewed', {
      vendorId,
      subscriptionId,
      newExpirationDate,
    });

    return updated;
  } catch (error) {
    logger.error('Failed to renew subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Suspend subscription
 * @param {string} subscriptionId - Subscription ID
 * @param {string} vendorId - Vendor ID
 * @returns {Promise<Object>} Updated subscription
 */
const suspend = async (subscriptionId, vendorId) => {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
    });

    if (!subscription || subscription.vendorId !== vendorId) {
      throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    }

    // Update Bridge
    await bridgeClient.suspendBridgeUser(subscription.bridgeUserId);

    // Update local
    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'SUSPENDED' },
    });

    logger.info('Subscription suspended', { vendorId, subscriptionId });
    return updated;
  } catch (error) {
    logger.error('Failed to suspend subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Revoke subscription (mark archived + blacklist token)
 * @param {string} subscriptionId - Subscription ID
 * @param {string} vendorId - Vendor ID
 * @returns {Promise<Object>} Updated subscription
 */
const revoke = async (subscriptionId, vendorId) => {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
    });

    if (!subscription || subscription.vendorId !== vendorId) {
      throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    }

    // Revoke Bridge token
    if (subscription.bridgeToken) {
      await bridgeClient.revokeBridgeUser(subscription.bridgeToken, subscription.expirationDate);
    }

    // Update local
    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'ARCHIVED' },
    });

    logger.info('Subscription revoked', { vendorId, subscriptionId });
    return updated;
  } catch (error) {
    logger.error('Failed to revoke subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Modify subscription fields
 * @param {string} subscriptionId - Subscription ID
 * @param {string} vendorId - Vendor ID
 * @param {Object} data - Fields to update
 * @returns {Promise<Object>} Updated subscription
 */
const modify = async (subscriptionId, vendorId, data) => {
  try {
    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
    });

    if (!subscription || subscription.vendorId !== vendorId) {
      throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    }

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        ...(data.priceAmount !== undefined && { priceAmount: data.priceAmount }),
        ...(data.currency && { currency: data.currency }),
        ...(data.durationDays !== undefined && { durationDays: data.durationDays }),
      },
    });

    logger.info('Subscription modified', { vendorId, subscriptionId });
    return updated;
  } catch (error) {
    logger.error('Failed to modify subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Get expiration alert information for a subscription
 * @param {Object} subscription - Subscription object
 * @returns {Object|null} { alert: true, daysLeft } if alert needed, null otherwise
 */
function getExpirationAlert(subscription) {
  // Return null if subscription is not active
  if (subscription.status !== 'ACTIVE') {
    return null;
  }

  // Calculate days until expiration
  const now = Date.now();
  const expirationDate = subscription.expirationDate.getTime ?
    subscription.expirationDate.getTime() :
    subscription.expirationDate;
  const daysUntilExpiration = Math.ceil((expirationDate - now) / (1000 * 60 * 60 * 24));

  // Define alert thresholds based on subscription duration
  const subscriptionDays = subscription.durationDays || 30;
  let threshold = null;

  if (subscriptionDays <= 30) {
    threshold = 3;
  } else if (subscriptionDays <= 90) {
    threshold = 7;
  } else if (subscriptionDays <= 180) {
    threshold = 7;
  } else if (subscriptionDays === 365) {
    threshold = 14;
  }

  // Return alert if within threshold
  if (threshold !== null && daysUntilExpiration <= threshold && daysUntilExpiration > 0) {
    return {
      alert: true,
      daysLeft: daysUntilExpiration,
    };
  }

  return null;
}

/**
 * Get expiration warning message
 * @param {number} daysLeft - Days until expiration
 * @param {number} durationDays - Subscription duration in days
 * @param {string} language - Language code ('fr' for French, 'en' for English)
 * @returns {string} Appropriate message
 */
function getExpirationMessage(daysLeft, durationDays, language = 'fr') {
  // For 365-day subscriptions with 7 or fewer days left, show "Final reminder"
  if (durationDays === 365 && daysLeft <= 7) {
    if (language === 'fr') {
      return `Dernier rappel: Votre abonnement expire dans ${daysLeft} jour(s)`;
    } else {
      return `Final reminder: Your subscription expires in ${daysLeft} day(s)`;
    }
  }

  // Standard expiration message
  if (language === 'fr') {
    return `Votre abonnement expire dans ${daysLeft} jour(s)`;
  } else {
    return `Your subscription expires in ${daysLeft} day(s)`;
  }
}

/**
 * Validate subscription status
 * @param {Object} subscription - Subscription object
 * @throws {ApiError} SUBSCRIPTION_SUSPENDED or SUBSCRIPTION_EXPIRED
 */
function validateSubscription(subscription) {
  // Check if subscription is suspended
  if (subscription.status === 'SUSPENDED') {
    throw new ApiError(403, 'SUBSCRIPTION_SUSPENDED', 'Subscription is suspended');
  }

  // Check if subscription is archived
  if (subscription.status === 'ARCHIVED') {
    throw new ApiError(403, 'SUBSCRIPTION_ARCHIVED', 'Subscription has been revoked');
  }

  // Check if subscription is expired
  const now = Date.now();
  const expirationDate = subscription.expirationDate.getTime ?
    subscription.expirationDate.getTime() :
    subscription.expirationDate;

  if (now > expirationDate) {
    throw new ApiError(401, 'SUBSCRIPTION_EXPIRED', 'Subscription has expired');
  }
}

module.exports = {
  create,
  renew,
  suspend,
  revoke,
  modify,
  getExpirationAlert,
  getExpirationMessage,
  validateSubscription,
};
