const { prisma, withVendorContext } = require('../config/prisma');
const { acquireLock, releaseLock } = require('../utils/jobLock');
const logger = require('../utils/logger');

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ALERT_THRESHOLD_D14 = 14; // days

/**
 * Status sync: Update ACTIVE subscriptions to EXPIRING_SOON if within 14-day threshold
 * Runs every 15 minutes
 */
async function run() {
  const jobName = 'statusSync';
  const startTime = Date.now();

  try {
    // Acquire lock to prevent concurrent execution
    const lockAcquired = await acquireLock(jobName);
    if (!lockAcquired) {
      logger.debug(`Job ${jobName} already running, skipping this execution`);
      return;
    }

    try {
      // Query ACTIVE subscriptions within 14 days of expiration (global query, no vendor context)
      const now = new Date();
      const futureDate = new Date(now.getTime() + ALERT_THRESHOLD_D14 * MS_PER_DAY);

      const subscriptionsToSync = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          expirationDate: {
            lte: futureDate,
            gt: now,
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

      // Group subscriptions by vendorId for isolated processing
      const byVendor = {};
      for (const sub of subscriptionsToSync) {
        const vendorId = sub.client.vendor.id;
        if (!byVendor[vendorId]) {
          byVendor[vendorId] = [];
        }
        byVendor[vendorId].push(sub);
      }

      let totalUpdated = 0;

      // Process each vendor's subscriptions within vendor context
      for (const [vendorId, vendorSubs] of Object.entries(byVendor)) {
        await withVendorContext(vendorId, async (tx) => {
          const subIds = vendorSubs.map((sub) => sub.id);
          const result = await tx.subscription.updateMany({
            where: {
              id: { in: subIds },
            },
            data: {
              status: 'EXPIRING_SOON',
            },
          });
          totalUpdated += result.count;
          logger.info(`Updated ${result.count} subscriptions to EXPIRING_SOON for vendor ${vendorId}`);
        });
      }

      logger.info(`Status sync completed: ${totalUpdated} updated to EXPIRING_SOON`, {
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
