const cron = require('node-cron');
const logger = require('../utils/logger');

const expirationAlerts = require('./expirationAlerts');
const autoSuspend = require('./autoSuspend');
const autoArchive = require('./autoArchive');
const statusSync = require('./statusSync');

/**
 * Initialize and register all cron jobs
 * Called from src/index.js after server starts
 */
async function initJobs() {
  try {
    logger.info('Initializing cron jobs...');

    // Job 1: Expiration alerts - Daily at 08:00 UTC
    // Sends D-14, D-7, D-3 alerts to clients with expiring subscriptions
    cron.schedule('0 8 * * *', async () => {
      logger.info('Running expiration alerts job');
      try {
        await expirationAlerts.run();
      } catch (error) {
        logger.error('Expiration alerts job failed', {
          error: error.message,
          stack: error.stack,
        });
      }
    });

    // Job 2: Auto-suspend - Daily at 00:05 UTC
    // Marks ACTIVE subscriptions as EXPIRED and revokes Bridge tokens
    cron.schedule('5 0 * * *', async () => {
      logger.info('Running auto-suspend job');
      try {
        await autoSuspend.run();
      } catch (error) {
        logger.error('Auto-suspend job failed', {
          error: error.message,
          stack: error.stack,
        });
      }
    });

    // Job 3: Auto-archive - Daily at 00:10 UTC
    // Archives EXPIRED/SUSPENDED subscriptions older than 7 days
    cron.schedule('10 0 * * *', async () => {
      logger.info('Running auto-archive job');
      try {
        await autoArchive.run();
      } catch (error) {
        logger.error('Auto-archive job failed', {
          error: error.message,
          stack: error.stack,
        });
      }
    });

    // Job 4: Status sync - Every 15 minutes
    // Updates ACTIVE subscriptions to EXPIRING_SOON if within 14-day threshold
    cron.schedule('*/15 * * * *', async () => {
      logger.info('Running status sync job');
      try {
        await statusSync.run();
      } catch (error) {
        logger.error('Status sync job failed', {
          error: error.message,
          stack: error.stack,
        });
      }
    });

    logger.info('Cron jobs initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize cron jobs', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}

module.exports = { initJobs };
