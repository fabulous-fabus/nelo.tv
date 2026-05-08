const { prisma, withVendorContext } = require('../config/prisma');
const bridgeClient = require('./bridgeClient');
const logger = require('../utils/logger');
const { Errors } = require('../utils/errors');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Create new subscription with Bridge user
 */
const create = async (vendorId, clientId, data) => {
  try {
    return await withVendorContext(vendorId, async (tx) => {
      // Validate client exists and belongs to vendor
      const client = await tx.client.findUnique({
        where: { id: clientId },
      });

      if (!client || client.vendorId !== vendorId) {
        throw Errors.NOT_FOUND({ reason: 'Client not found' });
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
      const subscription = await tx.subscription.create({
        data: {
          vendorId,
          clientId,
          bridgeUserId: bridgeResult.bridgeUserId,
          xtreamUsername: data.xtreamUsername,
          xtreamPassword: data.xtreamPassword,
          durationDays: data.durationDays,
          startDate: new Date(),
          expirationDate: new Date(Date.now() + data.durationDays * MS_PER_DAY),
          status: 'ACTIVE',
          bridgeToken: bridgeResult.bridgeToken,
          priceAmount: data.priceAmount || 0,
          currency: data.currency || 'EUR',
        },
        include: { client: true },
      });

      // Create Payment record
      await tx.payment.create({
        data: {
          vendorId,
          subscriptionId: subscription.id,
          amount: data.priceAmount || 0,
          currency: data.currency || 'EUR',
          status: 'UNPAID',
          method: data.paymentMethod,
          notes: data.paymentNotes,
        },
      });

      logger.info('Subscription created', {
        vendorId,
        subscriptionId: subscription.id,
        clientId,
      });

      return subscription;
    });
  } catch (error) {
    logger.error('Failed to create subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Renew subscription
 */
const renew = async (subscriptionId, vendorId) => {
  try {
    return await withVendorContext(vendorId, async (tx) => {
      const subscription = await tx.subscription.findUnique({
        where: { id: subscriptionId },
      });

      if (!subscription || subscription.vendorId !== vendorId) {
        throw Errors.NOT_FOUND();
      }

      const newExpirationDate = new Date(Date.now() + subscription.durationDays * MS_PER_DAY);

      // Update Bridge subscription
      await bridgeClient.renewBridgeUser(subscription.bridgeUserId, newExpirationDate);

      // Update local subscription
      const updated = await tx.subscription.update({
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
    });
  } catch (error) {
    logger.error('Failed to renew subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Suspend subscription
 */
const suspend = async (subscriptionId, vendorId) => {
  try {
    return await withVendorContext(vendorId, async (tx) => {
      const subscription = await tx.subscription.findUnique({
        where: { id: subscriptionId },
      });

      if (!subscription || subscription.vendorId !== vendorId) {
        throw Errors.NOT_FOUND();
      }

      // Update Bridge
      await bridgeClient.suspendBridgeUser(subscription.bridgeUserId);

      // Update local
      const updated = await tx.subscription.update({
        where: { id: subscriptionId },
        data: { status: 'SUSPENDED' },
      });

      logger.info('Subscription suspended', { vendorId, subscriptionId });
      return updated;
    });
  } catch (error) {
    logger.error('Failed to suspend subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Revoke subscription (mark archived + blacklist token)
 */
const revoke = async (subscriptionId, vendorId) => {
  try {
    return await withVendorContext(vendorId, async (tx) => {
      const subscription = await tx.subscription.findUnique({
        where: { id: subscriptionId },
      });

      if (!subscription || subscription.vendorId !== vendorId) {
        throw Errors.NOT_FOUND();
      }

      // Revoke Bridge token
      if (subscription.bridgeToken) {
        await bridgeClient.revokeBridgeUser(subscription.bridgeToken, subscription.expirationDate);
      }

      // Update local
      const updated = await tx.subscription.update({
        where: { id: subscriptionId },
        data: { status: 'ARCHIVED' },
      });

      logger.info('Subscription revoked', { vendorId, subscriptionId });
      return updated;
    });
  } catch (error) {
    logger.error('Failed to revoke subscription', { error: error.message, vendorId });
    throw error;
  }
};

/**
 * Modify subscription fields
 */
const modify = async (subscriptionId, vendorId, data) => {
  try {
    return await withVendorContext(vendorId, async (tx) => {
      const subscription = await tx.subscription.findUnique({
        where: { id: subscriptionId },
      });

      if (!subscription || subscription.vendorId !== vendorId) {
        throw Errors.NOT_FOUND();
      }

      const updated = await tx.subscription.update({
        where: { id: subscriptionId },
        data: {
          ...(data.priceAmount !== undefined && { priceAmount: data.priceAmount }),
          ...(data.currency && { currency: data.currency }),
          ...(data.durationDays !== undefined && { durationDays: data.durationDays }),
        },
      });

      logger.info('Subscription modified', { vendorId, subscriptionId });
      return updated;
    });
  } catch (error) {
    logger.error('Failed to modify subscription', { error: error.message, vendorId });
    throw error;
  }
};

module.exports = { create, renew, suspend, revoke, modify };
