const { prisma, withVendorContext } = require('../config/prisma');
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
      // Query EXPIRED/SUSPENDED subscriptions older than 7 days (global query, no vendor context)
      const now = new Date();
      const archiveThresholdTime = new Date(now.getTime() - ARCHIVE_THRESHOLD_DAYS * MS_PER_DAY);

      const subscriptionsToArchive = await prisma.subscription.findMany({
        where: {
          status: {
            in: ['EXPIRED', 'SUSPENDED'],
          },
          updatedAt: {
            lte: archiveThresholdTime,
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
      for (const sub of subscriptionsToArchive) {
        const vendorId = sub.client.vendor.id;
        if (!byVendor[vendorId]) {
          byVendor[vendorId] = [];
        }
        byVendor[vendorId].push(sub);
      }

      let totalArchived = 0;

      // Process each vendor's subscriptions within vendor context
      for (const [vendorId, vendorSubs] of Object.entries(byVendor)) {
        await withVendorContext(vendorId, async (tx) => {
          const subIds = vendorSubs.map((sub) => sub.id);
          const result = await tx.subscription.updateMany({
            where: {
              id: { in: subIds },
            },
            data: {
              status: 'ARCHIVED',
            },
          });
          totalArchived += result.count;
          logger.info(`Archived ${result.count} subscriptions for vendor ${vendorId}`);
        });
      }

      logger.info(`Auto-archive completed: ${totalArchived} archived`, {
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
