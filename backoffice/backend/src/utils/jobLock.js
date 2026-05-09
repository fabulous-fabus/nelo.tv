const { client } = require('../config/redis');
const logger = require('./logger');

const LOCK_TTL = 600; // seconds - job must complete within 10 minutes

/**
 * Acquire distributed lock using Redis SET NX EX
 * @param {string} jobName - Name of the job
 * @returns {Promise<boolean>} true if lock acquired, false if already held
 */
async function acquireLock(jobName) {
  try {
    const lockKey = `bo:job:${jobName}:lock`;
    const lockValue = `${Date.now()}`;

    // SET NX EX - only set if not exists, with expiration
    const result = await client.set(lockKey, lockValue, {
      NX: true,
      EX: LOCK_TTL,
    });

    if (result) {
      logger.debug(`Lock acquired for job: ${jobName}`);
      return true;
    }

    logger.debug(`Lock already held for job: ${jobName}`);
    return false;
  } catch (error) {
    logger.error(`Failed to acquire lock for job ${jobName}`, {
      error: error.message,
    });
    // Non-blocking error: don't throw, return false
    return false;
  }
}

/**
 * Release distributed lock
 * @param {string} jobName - Name of the job
 * @returns {Promise<void>}
 */
async function releaseLock(jobName) {
  try {
    const lockKey = `bo:job:${jobName}:lock`;
    await client.del(lockKey);
    logger.debug(`Lock released for job: ${jobName}`);
  } catch (error) {
    logger.error(`Failed to release lock for job ${jobName}`, {
      error: error.message,
    });
    // Non-blocking error: don't throw
  }
}

module.exports = {
  acquireLock,
  releaseLock,
};
