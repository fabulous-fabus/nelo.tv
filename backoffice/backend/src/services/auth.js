const jwt = require('jsonwebtoken');
const { nanoid } = require('nanoid');
const redis = require('../config/redis');
const { prisma } = require('../config/prisma');
const logger = require('../utils/logger');

const SESSION_TIMEOUT = parseInt(process.env.SESSION_TIMEOUT_SECS || '28800');

const issueSession = async (res, vendor) => {
  try {
    const sessionId = nanoid();
    const accessToken = jwt.sign(
      { vendorId: vendor.id, type: 'access' },
      process.env.BACKOFFICE_JWT_SECRET,
      { expiresIn: '8h' }
    );

    const refreshToken = jwt.sign(
      { vendorId: vendor.id, type: 'refresh' },
      process.env.BACKOFFICE_JWT_SECRET,
      { expiresIn: '16h' }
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
    const csrfToken = nanoid(32);

    // Set cookies
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000,
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 16 * 60 * 60 * 1000,
    });

    res.cookie('csrf_token', csrfToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000,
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
      120, // 2 minutes
      JSON.stringify(pendingData)
    );

    res.cookie('pending_token', pendingToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 2 * 60 * 1000,
    });

    logger.info('Pending session issued', { vendorId });
    return pendingToken;
  } catch (error) {
    logger.error('Failed to issue pending session', { error: error.message });
    throw error;
  }
};

module.exports = { issueSession, revokeSession, issuePendingSession };
