const ExpressBrute = require('express-brute');
const RedisStore = require('express-brute-redis');
const redisClient = require('../config/redis');

// Create Redis store for brute force middleware
const store = new RedisStore({
  client: redisClient,
  prefix: 'brute:',
});

// Configure brute force middleware for login endpoint
// Max 5 attempts per 15 minutes per IP
const bruteForce = new ExpressBrute(store, {
  freeRetries: 5,
  lifetime: 15 * 60, // 15 minutes in seconds
  skipFailureKey: false, // Count failures
  skipSuccessKey: false, // Count successes
  minWait: 500, // 500ms minimum wait
  maxWait: 60 * 1000, // 1 minute maximum wait
  failCallback: (req, res, next, nextValidRequestDate) => {
    return res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: `Too many login attempts. Try again after ${nextValidRequestDate.toISOString()}`,
      retryAfter: Math.ceil((nextValidRequestDate.getTime() - Date.now()) / 1000),
    });
  },
});

module.exports = bruteForce;
