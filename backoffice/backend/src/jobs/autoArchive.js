const { prisma } = require('../config/prisma');
const { acquireLock, releaseLock } = require('../utils/jobLock');
const logger = require('../utils/logger');

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ARCHIVE_THRESHOLD_DAYS = 7;

/**
 * Auto-archive EXPIRED/SUSPENDED subscriptions older than 7 days
 * Batch operation for cleanup
 */
async function run() {
  const jobName = 'autoArchive';
  const startTime = Date.now();

  try {
    // Acquire lock to prevent concurrent execution
    const lockAcquired = await acquireLock(jobName);
    if (!lockAcquired) {
      logger.debug(`Job ${jobName} already running, skipping this execution`);
      return;
    }

    try {
      // Query EXPIRED/SUSPENDED subscriptions older than 7 days
      const now = new Date();
      const archiveThresholdTime = new Date(now.getTime() - ARCHIVE_THRESHOLD_DAYS * MS_PER_DAY);

      const result = await prisma.subscription.updateMany({
        where: {
          status: {
            in: ['EXPIRED', 'SUSPENDED'],
          },
          updatedAt: {
            lte: archiveThresholdTime,
          },
        },
        data: {
          status: 'ARCHIVED',
        },
      });

      logger.info(`Auto-archive completed: ${result.count} archived`, {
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
