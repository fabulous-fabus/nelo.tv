const { prisma, withVendorContext } = require('../config/prisma');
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
      // Query ACTIVE subscriptions past expiration (global query, no vendor context)
      const now = new Date();

      const subscriptions = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          expirationDate: {
            lte: now,
          },
        },
        include: {
          client: {
            include: {
              vendor: true,
            },
          },
        },
      });

      logger.info(`Found ${subscriptions.length} subscriptions to auto-suspend`);

      // Group subscriptions by vendorId for isolated processing
      const byVendor = {};
      for (const sub of subscriptions) {
        const vendorId = sub.client.vendor.id;
        if (!byVendor[vendorId]) {
          byVendor[vendorId] = [];
        }
        byVendor[vendorId].push(sub);
      }

      // Process each vendor's subscriptions within vendor context
      for (const [vendorId, vendorSubs] of Object.entries(byVendor)) {
        await withVendorContext(vendorId, async (tx) => {
          const revokedIds = [];

          // First pass: revoke Bridge tokens
          for (const subscription of vendorSubs) {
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
              revokedIds.push(subscription.id);
            } catch (error) {
              failed++;
              logger.error(`Error processing subscription ${subscription.id}`, {
                error: error.message,
              });
            }
          }

          // Batch update all revoked subscriptions
          if (revokedIds.length > 0) {
            const result = await tx.subscription.updateMany({
              where: { id: { in: revokedIds } },
              data: {
                status: 'EXPIRED',
              },
            });
            suspended += result.count;
            logger.info(`Batch suspended ${result.count} subscriptions for vendor ${vendorId}`);
          }
        });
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
