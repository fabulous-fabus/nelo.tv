const { prisma } = require('../config/prisma');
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
      // Query ACTIVE subscriptions within 14 days of expiration
      const now = new Date();
      const futureDate = new Date(now.getTime() + ALERT_THRESHOLD_D14 * MS_PER_DAY);

      const result = await prisma.subscription.updateMany({
        where: {
          status: 'ACTIVE',
          expirationDate: {
            lte: futureDate,
            gt: now,
          },
        },
        data: {
          status: 'EXPIRING_SOON',
        },
      });

      logger.info(`Status sync completed: ${result.count} updated to EXPIRING_SOON`, {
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
