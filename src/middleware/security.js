const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const ExpressBrute = require('express-brute');
const RedisStore = require('express-brute-redis');
const redisClient = require('../config/redis');
const logger = require('../utils/logger');

/**
 * Parse CORS origins from environment variable
 * Expects comma-separated list: http://localhost:3000,http://localhost:3001
 */
const getCorsOrigins = () => {
  const originsEnv = process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001';
  return originsEnv
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
};

/**
 * Helmet Security Middleware
 * Sets security headers: HSTS, CSP, X-Frame-Options, X-XSS-Protection, etc.
 */
const helmetMiddleware = helmet({
  // HSTS (HTTP Strict-Transport-Security) - enforce HTTPS for 1 year
  hsts: {
    maxAge: 31536000, // 1 year in seconds
    includeSubDomains: true,
    preload: true,
  },
  // CSP (Content Security Policy) - restrict resource loading
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameSrc: ["'none'"],
    },
  },
  // X-Frame-Options - prevent clickjacking
  frameguard: {
    action: 'deny',
  },
  // X-Content-Type-Options - prevent MIME type sniffing
  noSniff: true,
  // X-XSS-Protection - browser XSS filter
  xssFilter: true,
  // Referrer Policy
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin',
  },
});

/**
 * CORS Middleware
 * Allows requests from whitelisted origins specified in CORS_ORIGINS env var
 */
const corsMiddleware = cors({
  origin: (origin, callback) => {
    const allowedOrigins = getCorsOrigins();

    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn(`CORS request denied for origin: ${origin}`);
      callback(new Error('CORS policy violation'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200,
});

/**
 * Helper to parse rate limit config safely
 */
const getRateLimitConfig = () => {
  const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10);
  const max = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10);

  return {
    windowMs: isNaN(windowMs) ? 900000 : windowMs,
    max: isNaN(max) ? 100 : max,
  };
};

const { windowMs, max } = getRateLimitConfig();

/**
 * Rate Limiting Middleware
 * Limits requests per IP: default 100 requests per 15 minutes
 * Configurable via RATE_LIMIT_MAX_REQUESTS and RATE_LIMIT_WINDOW_MS
 */
const rateLimitMiddleware = rateLimit({
  windowMs, // 15 minutes default
  max, // max requests per window
  message: {
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests, please try again later',
  },
  statusCode: 429,
  standardHeaders: false, // Don't return rate limit info in `RateLimit-*` headers
  skip: (req) => {
    // Skip rate limiting for health check endpoints
    return req.path === '/health';
  },
  handler: (req, res) => {
    const clientIp = req.ip || req.connection.remoteAddress;
    logger.warn('Rate limit exceeded', {
      ip: clientIp,
      endpoint: req.path,
      method: req.method,
    });
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
    });
  },
});

/**
 * Brute Force Protection Middleware (for login endpoints)
 * Uses Redis-backed store for distributed brute force protection
 * Default: 5 attempts, 15 minute block
 */
const bruteForceStore = new RedisStore({
  client: redisClient,
  prefix: 'brute-force:',
  fib: true, // Use Fibonacci backoff
});

const bruteForce = new ExpressBrute(bruteForceStore, {
  freeRetries: parseInt(process.env.BRUTE_FORCE_MAX_ATTEMPTS || '5', 10),
  minWait: 1000, // Minimum wait between attempts: 1 second
  maxWait: 60 * 60 * 1000, // Maximum wait: 1 hour
  lifetime: parseInt(process.env.BRUTE_FORCE_RESET_MS || '900000', 10) / 1000, // Reset after 15 minutes
  failCallback: (req, res, next, nextValidRequestDate) => {
    const clientIp = req.ip || req.connection.remoteAddress;
    const waitTime = Math.ceil((nextValidRequestDate - Date.now()) / 1000);
    logger.warn('Brute force attempt blocked', {
      ip: clientIp,
      endpoint: req.path,
      waitSeconds: waitTime,
    });
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: `Too many login attempts. Please try again in ${waitTime} seconds`,
    });
  },
  handleStoreError: (error) => {
    logger.error('Brute force store error', {
      error: error.message,
    });
    // On error, allow the request to proceed (fail open)
    return false;
  },
});

/**
 * Brute Force Middleware for Login Routes
 * Use this middleware on login endpoints like POST /auth/login
 */
const bruteForceMiddleware = bruteForce.prevent;

/**
 * Array of all security middleware to be applied to the app
 */
const securityMiddleware = [helmetMiddleware, corsMiddleware, rateLimitMiddleware];

module.exports = {
  securityMiddleware,
  helmetMiddleware,
  corsMiddleware,
  rateLimitMiddleware,
  bruteForceMiddleware,
};
