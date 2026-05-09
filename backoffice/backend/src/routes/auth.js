const express = require('express');
const bcrypt = require('bcryptjs');
const speakeasy = require('speakeasy');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { bruteForceGuard, resetAttempts } = require('../middleware/bruteForce');
const { verifyCsrf } = require('../middleware/csrf');
const { Errors } = require('../utils/errors');
const { issueSession, revokeSession, issuePendingSession } = require('../services/auth');
const { generateSecret, verifyToken } = require('../services/totp');
const crypto = require('../utils/crypto');
const logger = require('../utils/logger');

const router = express.Router();

// Validation schemas
const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password required'),
});

const totpVerifySchema = z.object({
  token: z.string().length(6, 'Token must be 6 digits').regex(/^\d+$/, 'Token must be numeric'),
});

const totpSetupSchema = z.object({
  password: z.string().min(1, 'Password required'),
});

const totpEnableSchema = z.object({
  token: z.string().length(6, 'Token must be 6 digits').regex(/^\d+$/, 'Token must be numeric'),
  secret: z.string().min(1, 'Secret required'),
});

// POST /auth/login
router.post('/login', bruteForceGuard, async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const vendor = await prisma.vendor.findUnique({
      where: { email },
      include: { settings: true },
    });

    if (!vendor || !await bcrypt.compare(password, vendor.passwordHash)) {
      logger.warn('Failed login attempt', { email, ip: req.ip });
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Invalid credentials' }).details);
    }

    if (!vendor.isActive) {
      logger.warn('Login attempt on inactive vendor', { vendorId: vendor.id });
      return res.status(403).json(Errors.FORBIDDEN({ reason: 'Account disabled' }).details);
    }

    // Reset brute force attempts on successful login
    await resetAttempts(req.ip);

    // Check if 2FA enabled
    if (vendor.isTotpEnabled && vendor.totpSecretEnc) {
      await issuePendingSession(res, vendor.id);
      return res.json({ requireTotp: true, message: '2FA token required' });
    }

    // Issue full session
    const { accessToken, refreshToken, csrfToken } = await issueSession(res, vendor);
    logger.info('Vendor login successful', { vendorId: vendor.id, email });

    res.json({
      message: 'Login successful',
      vendor: {
        id: vendor.id,
        email: vendor.email,
        brandName: vendor.brandName,
        logoUrl: vendor.logoUrl,
      },
      csrfToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Login error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /auth/2fa/verify
router.post('/2fa/verify', async (req, res) => {
  try {
    const { token } = totpVerifySchema.parse(req.body);
    const pendingToken = req.cookies.pending_token;

    if (!pendingToken) {
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: '2FA session expired' }).details);
    }

    // Get pending session from Redis
    const { client: redis } = require('../config/redis');
    const pendingDataStr = await redis.get(`bo:pending:${pendingToken}`);
    if (!pendingDataStr) {
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: '2FA session expired' }).details);
    }

    const pendingData = JSON.parse(pendingDataStr);
    const vendor = await prisma.vendor.findUnique({
      where: { id: pendingData.vendorId },
    });

    if (!vendor) {
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Vendor not found' }).details);
    }

    // Verify TOTP token
    const verified = verifyToken(vendor.totpSecretEnc, token);
    if (!verified) {
      logger.warn('Failed 2FA verification', { vendorId: vendor.id });
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Invalid 2FA token' }).details);
    }

    // Issue full session
    const { accessToken, refreshToken, csrfToken } = await issueSession(res, vendor);

    // Clear pending token
    await redis.del(`bo:pending:${pendingToken}`);
    res.clearCookie('pending_token');

    logger.info('2FA verification successful', { vendorId: vendor.id });

    res.json({
      message: '2FA verified',
      vendor: {
        id: vendor.id,
        email: vendor.email,
        brandName: vendor.brandName,
      },
      csrfToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('2FA verification error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /auth/2fa/setup
router.post('/2fa/setup', verifyAuth, async (req, res) => {
  try {
    const { password } = totpSetupSchema.parse(req.body);

    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND({ reason: 'Vendor not found' }).details);
    }

    // Verify password
    if (!await bcrypt.compare(password, vendor.passwordHash)) {
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Invalid password' }).details);
    }

    // Generate TOTP secret
    const { secret, qrDataUrl } = await generateSecret(vendor.email);

    // Encrypt and store temporarily (not enabled yet)
    const secretEnc = crypto.encryptToString(secret);

    res.json({
      qrDataUrl,
      message: 'Scan QR code with authenticator app',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('2FA setup error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /auth/2fa/enable
router.post('/2fa/enable', verifyAuth, async (req, res) => {
  try {
    const { token, secret } = totpEnableSchema.parse(req.body);

    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND({ reason: 'Vendor not found' }).details);
    }

    // Verify token with provided secret
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 1,
    });

    if (!verified) {
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Invalid 2FA token' }).details);
    }

    // Encrypt and enable TOTP
    const secretEnc = crypto.encryptToString(secret);
    await prisma.vendor.update({
      where: { id: req.vendorId },
      data: {
        totpSecretEnc: secretEnc,
        isTotpEnabled: true,
      },
    });

    logger.info('2FA enabled', { vendorId: req.vendorId });

    res.json({ message: '2FA enabled successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('2FA enable error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /auth/logout
router.post('/logout', verifyAuth, verifyCsrf, async (req, res) => {
  try {
    await revokeSession(req, res);
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// GET /auth/me
router.get('/me', verifyAuth, async (req, res) => {
  try {
    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
      select: {
        id: true,
        email: true,
        brandName: true,
        logoUrl: true,
        isTotpEnabled: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND().details);
    }

    res.json({ vendor });
  } catch (error) {
    logger.error('Get vendor error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
