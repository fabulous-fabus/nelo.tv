const jwt = require('jsonwebtoken');
const { nanoid } = require('nanoid');
const { client: redis } = require('../config/redis');
const logger = require('../utils/logger');

const SESSION_DURATION_SECS = parseInt(process.env.SESSION_DURATION_SECS || '7200');
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'Strict',
  path: '/'
};

async function issueSession(res, admin) {
  const sessionId = nanoid();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECS * 1000);

  const token = jwt.sign(
    { adminId: admin.id, sessionId, type: 'admin_access' },
    process.env.ADMIN_JWT_SECRET,
    { expiresIn: SESSION_DURATION_SECS }
  );

  const csrfToken = nanoid(32);

  // httpOnly cookie for JWT
  res.cookie('access_token', token, {
    ...COOKIE_OPTIONS,
    maxAge: SESSION_DURATION_SECS * 1000
  });

  // Non-httpOnly cookie for CSRF (readable by JS)
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'Strict',
    path: '/',
    maxAge: SESSION_DURATION_SECS * 1000
  });

  // Store session in Redis with FIXED TTL (no update on activity)
  await redis.setEx(
    `admin:session:${sessionId}`,
    SESSION_DURATION_SECS,
    JSON.stringify({ adminId: admin.id, createdAt: new Date().toISOString() })
  );

  return { csrfToken, sessionExpiresAt: expiresAt.toISOString() };
}

async function revokeSession(req, res) {
  const token = req.cookies?.access_token;
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.ADMIN_JWT_SECRET);
      if (payload?.exp) {
        const ttl = payload.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await redis.setEx(`admin:blacklist:${token}`, ttl, 'true');
        }
      }
      if (payload?.sessionId) {
        await redis.del(`admin:session:${payload.sessionId}`);
      }
    } catch (err) {
      logger.error('revokeSession error', { error: err.message });
    }
  }

  res.clearCookie('access_token', COOKIE_OPTIONS);
  res.clearCookie('csrf_token', { path: '/' });
  res.clearCookie('pending_token', COOKIE_OPTIONS);
}

async function issuePendingSession(res, adminId) {
  const PENDING_TTL = 120; // 2 minutes
  const token = jwt.sign(
    { adminId, type: 'admin_pending' },
    process.env.ADMIN_JWT_SECRET,
    { expiresIn: PENDING_TTL }
  );
  res.cookie('pending_token', token, {
    ...COOKIE_OPTIONS,
    maxAge: PENDING_TTL * 1000
  });
}

module.exports = { issueSession, revokeSession, issuePendingSession };
