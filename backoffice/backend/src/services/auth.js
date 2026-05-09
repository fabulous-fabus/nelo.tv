const jwt = require('jsonwebtoken');
const { nanoid } = require('nanoid');
const { client: redis } = require('../config/redis');
const { prisma } = require('../config/prisma');
const logger = require('../utils/logger');

// Session constants
const SESSION_TIMEOUT = parseInt(process.env.SESSION_TIMEOUT_SECS || '28800');
const ACCESS_TOKEN_EXPIRY = '8h';
const REFRESH_TOKEN_EXPIRY = '16h';
const PENDING_SESSION_TTL = 120; // 2 minutes
const CSRF_TOKEN_LENGTH = 32;
const COOKIE_MAX_AGE_ACCESS = 8 * 60 * 60 * 1000; // 8 hours
const COOKIE_MAX_AGE_REFRESH = 16 * 60 * 60 * 1000; // 16 hours
const COOKIE_MAX_AGE_PENDING = 2 * 60 * 1000; // 2 minutes

const issueSession = async (res, vendor) => {
  try {
    const sessionId = nanoid();
    const accessToken = jwt.sign(
      { vendorId: vendor.id, type: 'access' },
      process.env.BACKOFFICE_JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRY }
    );

    const refreshToken = jwt.sign(
      { vendorId: vendor.id, type: 'refresh' },
      process.env.BACKOFFICE_JWT_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRY }
    );

    // Store session in Redis with TTL
    const sessionData = {
      vendorId: vendor.id,
      email: vendor.email,
      lastActivity: new Date().toISOString(),
    };
    await redis.setEx(
      `bo:session:${sessionId}`,
      SESSION_TIMEOUT,
      JSON.stringify(sessionData)
    );

    // Generate CSRF token
    const csrfToken = nanoid(CSRF_TOKEN_LENGTH);

    // Set cookies
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE_ACCESS,
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE_REFRESH,
    });

    res.cookie('csrf_token', csrfToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE_ACCESS,
    });

    res.cookie('session_id', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: SESSION_TIMEOUT * 1000,
    });

    logger.info('Session issued', { vendorId: vendor.id, sessionId });
    return { accessToken, refreshToken, csrfToken };
  } catch (error) {
    logger.error('Failed to issue session', { error: error.message });
    throw error;
  }
};

const revokeSession = async (req, res) => {
  try {
    const token = req.cookies.access_token;
    const sessionId = req.cookies.session_id;

    if (token) {
      const decoded = jwt.decode(token);
      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) {
        await redis.setEx(`blacklist:${token}`, ttl, 'true');
      }
    }

    if (sessionId) {
      await redis.del(`bo:session:${sessionId}`);
    }

    // Clear cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    res.clearCookie('csrf_token');
    res.clearCookie('session_id');

    logger.info('Session revoked', { vendorId: req.vendorId, sessionId });
  } catch (error) {
    logger.error('Failed to revoke session', { error: error.message });
  }
};

const issuePendingSession = async (res, vendorId) => {
  try {
    const pendingToken = nanoid();
    const pendingData = {
      vendorId,
      issuedAt: new Date().toISOString(),
    };

    await redis.setEx(
      `bo:pending:${pendingToken}`,
      PENDING_SESSION_TTL,
      JSON.stringify(pendingData)
    );

    res.cookie('pending_token', pendingToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE_PENDING,
    });

    logger.info('Pending session issued', { vendorId });
    return pendingToken;
  } catch (error) {
    logger.error('Failed to issue pending session', { error: error.message });
    throw error;
  }
};

module.exports = { issueSession, revokeSession, issuePendingSession };
