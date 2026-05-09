const { prisma } = require('../config/prisma');
const bridgeClient = require('../services/bridgeClient');
const { acquireLock, releaseLock } = require('../utils/jobLock');
const logger = require('../utils/logger');

/**
 * Auto-suspend ACTIVE subscriptions past expiration
 * Marks subscription as EXPIRED and revokes Bridge token
 */
async function run() {
  const jobName = 'autoSuspend';
  const startTime = Date.now();

  try {
    // Acquire lock to prevent concurrent execution
    const lockAcquired = await acquireLock(jobName);
    if (!lockAcquired) {
      logger.debug(`Job ${jobName} already running, skipping this execution`);
      return;
    }

    let suspended = 0;
    let failed = 0;

    try {
      // Query ACTIVE subscriptions past expiration
      const now = new Date();

      const subscriptions = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          expirationDate: {
            lte: now,
          },
        },
      });

      logger.info(`Found ${subscriptions.length} subscriptions to auto-suspend`);

      // Process each subscription
      for (const subscription of subscriptions) {
        try {
          // Revoke Bridge token if available
          if (subscription.bridgeToken) {
            try {
              await bridgeClient.revokeBridgeUser(subscription.bridgeToken, subscription.expirationDate);
            } catch (error) {
              logger.warn(`Failed to revoke Bridge token for subscription ${subscription.id}`, {
                error: error.message,
              });
              // Continue with status update even if token revocation fails
            }
          }

          // Update subscription status to EXPIRED
          await prisma.subscription.update({
            where: { id: subscription.id },
            data: {
              status: 'EXPIRED',
            },
          });

          suspended++;
          logger.info(`Subscription expired and suspended`, {
            subscriptionId: subscription.id,
            vendorId: subscription.vendorId,
          });
        } catch (error) {
          failed++;
          logger.error(`Error suspending subscription ${subscription.id}`, {
            error: error.message,
          });
          // Continue with next subscription
        }
      }

      logger.info(`Auto-suspend completed: ${suspended} suspended, ${failed} failed`, {
        duration: Date.now() - startTime,
      });
    } finally {
      // Always release lock
      await releaseLock(jobName);
    }
  } catch (error) {
    logger.error(`Job ${jobName} failed`, {
      error: error.message,
      stack: error.stack,
    });
  }
}

module.exports = { run };
