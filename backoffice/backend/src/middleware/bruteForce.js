const { prisma } = require('../config/prisma');
const { client: redisClient } = require('../config/redis');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const ATTEMPT_WINDOW = 15 * 60; // 15 minutes
const MAX_ATTEMPTS = parseInt(process.env.BRUTE_FORCE_MAX_ATTEMPTS || '5');
const BLOCK_DURATION = 15 * 60; // 15 minutes

const bruteForceGuard = async (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  const key = `bo:login:attempts:${ip}`;

  try {
    // Check IP block table
    const ipBlock = await prisma.ipBlock.findUnique({ where: { ip } });
    if (ipBlock && ipBlock.blockedAt && ipBlock.unblockAt > new Date()) {
      logger.warn('Brute force blocked IP', { ip });
      return res.status(429).json(Errors.RATE_LIMITED({ ip }).details);
    }

    // Check Redis attempts
    const attempts = parseInt(await redisClient.get(key)) || 0;
    if (attempts >= MAX_ATTEMPTS) {
      // Block in database
      await prisma.ipBlock.upsert({
        where: { ip },
        create: { ip, attempts, blockedAt: new Date(), unblockAt: new Date(Date.now() + BLOCK_DURATION * 1000) },
        update: { attempts: attempts + 1, blockedAt: new Date(), unblockAt: new Date(Date.now() + BLOCK_DURATION * 1000) },
      });
      logger.warn('Brute force IP blocked', { ip, attempts });
      return res.status(429).json(Errors.RATE_LIMITED({ ip }).details);
    }

    // Store attempt counter
    await redisClient.setEx(key, ATTEMPT_WINDOW, attempts + 1);
    req.ip = ip;
    next();
  } catch (error) {
    logger.error('Brute force middleware error', { error: error.message });
    next();
  }
};

const resetAttempts = async (ip) => {
  try {
    await redisClient.del(`bo:login:attempts:${ip}`);
  } catch (error) {
    logger.error('Failed to reset brute force attempts', { ip, error: error.message });
  }
};

module.exports = { bruteForceGuard, resetAttempts };
