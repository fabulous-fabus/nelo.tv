const { client: redis } = require('../config/redis');
const { prisma } = require('../config/prisma');
const logger = require('../utils/logger');

const MAX_ATTEMPTS = parseInt(process.env.BRUTE_FORCE_MAX_ATTEMPTS || '3');
const WINDOW_SECS = 15 * 60;
const BLOCK_SECS = 15 * 60;

async function bruteForceGuard(req, res, next) {
  if (process.env.NODE_ENV === 'test') return next();
  const ip = req.ip || req.connection.remoteAddress;
  const key = `admin:login:attempts:${ip}`;

  try {
    const attempts = await redis.get(key);
    if (attempts && parseInt(attempts) >= MAX_ATTEMPTS) {
      logger.warn('Admin login blocked (brute force)', { ip });
      return res.status(429).json({ code: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' });
    }
  } catch (err) {
    logger.error('bruteForceGuard redis error', { error: err.message });
  }
  next();
}

async function recordFailedAttempt(ip) {
  const key = `admin:login:attempts:${ip}`;
  try {
    const attempts = await redis.incr(key);
    if (attempts === 1) await redis.expire(key, WINDOW_SECS);
    if (attempts >= MAX_ATTEMPTS) {
      await redis.expire(key, BLOCK_SECS);
    }
  } catch (err) {
    logger.error('recordFailedAttempt redis error', { error: err.message });
  }
}

async function resetAttempts(ip) {
  try {
    await redis.del(`admin:login:attempts:${ip}`);
  } catch (err) {
    logger.error('resetAttempts redis error', { error: err.message });
  }
}

module.exports = { bruteForceGuard, recordFailedAttempt, resetAttempts };
