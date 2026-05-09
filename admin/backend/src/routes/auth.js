const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const { issueSession, revokeSession, issuePendingSession } = require('../services/auth');
const { generateSecret, verifyToken } = require('../services/totp');
const { sendLoginAlert } = require('../services/email');
const { encryptToString } = require('../utils/crypto');
const { bruteForceGuard, recordFailedAttempt, resetAttempts } = require('../middleware/bruteForce');
const verifyAuth = require('../middleware/auth');
const verifyCsrf = require('../middleware/csrf');
const logger = require('../utils/logger');

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200)
});

const totpCodeSchema = z.object({
  code: z.string().length(6).regex(/^\d{6}$/)
});

// POST /api/auth/login
router.post('/login', bruteForceGuard, async (req, res) => {
  try {
    const body = loginSchema.parse(req.body);
    const ip = req.ip;

    const admin = await prisma.adminUser.findUnique({ where: { email: body.email } });

    // Generic error to avoid email enumeration
    if (!admin || !admin.isActive) {
      await recordFailedAttempt(ip);
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }

    const passwordMatch = await bcrypt.compare(body.password, admin.passwordHash);
    if (!passwordMatch) {
      await recordFailedAttempt(ip);
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }

    // Password correct — reset brute force counter
    await resetAttempts(ip);

    // If TOTP not set up yet, force setup
    if (!admin.isTotpEnabled) {
      return res.status(200).json({ requireTotpSetup: true });
    }

    // TOTP is enabled — issue pending session for 2FA step
    await issuePendingSession(res, admin.id);
    return res.status(200).json({ requireTotp: true });

  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('Login error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// POST /api/auth/2fa/verify
router.post('/2fa/verify', async (req, res) => {
  try {
    const body = totpCodeSchema.parse(req.body);
    const pendingToken = req.cookies?.pending_token;

    if (!pendingToken) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'No pending session' });
    }

    let payload;
    try {
      payload = jwt.verify(pendingToken, process.env.ADMIN_JWT_SECRET);
    } catch {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Pending session expired' });
    }

    if (payload.type !== 'admin_pending') {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid session type' });
    }

    const admin = await prisma.adminUser.findUnique({ where: { id: payload.adminId } });
    if (!admin || !admin.isActive || !admin.totpSecretEnc) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid session' });
    }

    const valid = verifyToken(admin.totpSecretEnc, body.code);
    if (!valid) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid TOTP code' });
    }

    // Issue full session
    const { csrfToken, sessionExpiresAt } = await issueSession(res, admin);

    // Update last login
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date(), lastLoginIp: req.ip }
    });

    // Send login alert email (non-blocking)
    sendLoginAlert({
      adminEmail: admin.email,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      timestamp: new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })
    });

    return res.status(200).json({
      admin: { id: admin.id, email: admin.email, isTotpEnabled: admin.isTotpEnabled },
      csrfToken,
      sessionExpiresAt
    });

  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('2FA verify error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// POST /api/auth/2fa/setup — generate QR code (called before first login)
router.post('/2fa/setup', bruteForceGuard, async (req, res) => {
  try {
    const body = loginSchema.parse(req.body);

    const admin = await prisma.adminUser.findUnique({ where: { email: body.email } });
    if (!admin || !admin.isActive) {
      await recordFailedAttempt(req.ip);
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }

    const passwordMatch = await bcrypt.compare(body.password, admin.passwordHash);
    if (!passwordMatch) {
      await recordFailedAttempt(req.ip);
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }

    await resetAttempts(req.ip);

    // Guard: if TOTP already enabled, reject re-setup
    if (admin.isTotpEnabled) {
      return res.status(409).json({ code: 'CONFLICT', message: '2FA is already enabled' });
    }

    // Store temp secret (not yet enabled)
    const { secret, qrDataUrl } = await generateSecret(admin.email);
    const secretEnc = encryptToString(secret);

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { totpSecretEnc: secretEnc }
    });

    // Return QR only — never return plaintext secret
    return res.status(200).json({ qrDataUrl });

  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('2FA setup error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// POST /api/auth/2fa/enable — verify first code + enable
router.post('/2fa/enable', async (req, res) => {
  try {
    const body = totpCodeSchema.parse(req.body);

    // Verify request comes from setup flow — use pending_token or just require email/password again
    const pendingToken = req.cookies?.pending_token;
    if (!pendingToken) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'No pending session' });
    }

    let payload;
    try {
      payload = jwt.verify(pendingToken, process.env.ADMIN_JWT_SECRET);
    } catch {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Session expired' });
    }

    if (payload.type !== 'admin_pending') {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid session type' });
    }

    const admin = await prisma.adminUser.findUnique({ where: { id: payload.adminId } });
    if (!admin || !admin.totpSecretEnc) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'TOTP not set up yet' });
    }

    const valid = verifyToken(admin.totpSecretEnc, body.code);
    if (!valid) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid TOTP code' });
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { isTotpEnabled: true }
    });

    return res.status(200).json({ message: '2FA enabled successfully' });

  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('2FA enable error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', verifyAuth, verifyCsrf, async (req, res) => {
  try {
    await revokeSession(req, res);

    // Audit log
    await prisma.adminAuditLog.create({
      data: {
        adminId: req.adminId,
        action: 'logout',
        entityType: 'AdminUser',
        entityId: req.adminId,
        ipAddress: req.ip
      }
    });

    return res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/auth/me
router.get('/me', verifyAuth, async (req, res) => {
  try {
    const admin = await prisma.adminUser.findUnique({
      where: { id: req.adminId },
      select: { id: true, email: true, isTotpEnabled: true, lastLoginAt: true, lastLoginIp: true }
    });

    if (!admin) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Admin not found' });
    }

    return res.status(200).json(admin);
  } catch (error) {
    logger.error('GET /me error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

module.exports = router;
