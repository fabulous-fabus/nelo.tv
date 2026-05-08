const express = require('express');
const { z } = require('zod');
const { prisma, withVendorContext } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const subscription = require('../services/subscription');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

const createSchema = z.object({
  clientId: z.string().min(1),
  xtreamUrl: z.string().url(),
  xtreamUsername: z.string().min(1),
  xtreamPassword: z.string().min(1),
  durationDays: z.number().int().min(1),
  priceAmount: z.number().nonnegative().optional(),
  currency: z.string().optional().default('EUR'),
  paymentMethod: z.string().optional(),
  paymentNotes: z.string().optional(),
});

const modifySchema = z.object({
  priceAmount: z.number().nonnegative().optional(),
  currency: z.string().optional(),
  durationDays: z.number().int().min(1).optional(),
});

// GET /api/subscriptions - list with filters
router.get('/', async (req, res) => {
  try {
    const { status, clientId, durationDays, page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));

    return await withVendorContext(req.vendorId, async (tx) => {
      const where = { vendorId: req.vendorId };
      if (status) where.status = status;
      if (clientId) where.clientId = clientId;
      if (durationDays) where.durationDays = parseInt(durationDays);

      const skip = (pageNum - 1) * limitNum;

      const [subs, total] = await Promise.all([
        tx.subscription.findMany({
          where,
          include: { client: true, payments: true },
          skip,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
        }),
        tx.subscription.count({ where }),
      ]);

      res.json({
        data: subs,
        pagination: { page: pageNum, limit: limitNum, total },
      });
    });
  } catch (error) {
    logger.error('Get subscriptions error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /api/subscriptions - create
router.post('/', verifyCsrf, async (req, res) => {
  try {
    const data = createSchema.parse(req.body);
    const sub = await subscription.create(req.vendorId, data.clientId, data);

    // Audit log
    await prisma.auditLog.create({
      data: {
        vendorId: req.vendorId,
        action: 'CREATE_SUBSCRIPTION',
        entityType: 'Subscription',
        entityId: sub.id,
        ipAddress: req.ip,
      },
    });

    res.status(201).json(sub);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Create subscription error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// GET /api/subscriptions/:id - detail with payments
router.get('/:id', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const sub = await tx.subscription.findUnique({
        where: { id: req.params.id },
        include: { client: true, payments: true },
      });

      if (!sub || sub.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }

      res.json(sub);
    });
  } catch (error) {
    logger.error('Get subscription error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// PATCH /api/subscriptions/:id - modify
router.patch('/:id', verifyCsrf, async (req, res) => {
  try {
    const data = modifySchema.parse(req.body);
    const sub = await subscription.modify(req.params.id, req.vendorId, data);

    // Audit log
    await prisma.auditLog.create({
      data: {
        vendorId: req.vendorId,
        action: 'MODIFY_SUBSCRIPTION',
        entityType: 'Subscription',
        entityId: req.params.id,
        ipAddress: req.ip,
      },
    });

    res.json(sub);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Modify subscription error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /api/subscriptions/:id/renew - renew
router.post('/:id/renew', verifyCsrf, async (req, res) => {
  try {
    const sub = await subscription.renew(req.params.id, req.vendorId);
    res.json({ message: 'Subscription renewed', subscription: sub });
  } catch (error) {
    logger.error('Renew subscription error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /api/subscriptions/:id/suspend - suspend
router.post('/:id/suspend', verifyCsrf, async (req, res) => {
  try {
    const sub = await subscription.suspend(req.params.id, req.vendorId);

    // Audit log
    await prisma.auditLog.create({
      data: {
        vendorId: req.vendorId,
        action: 'SUSPEND_SUBSCRIPTION',
        entityType: 'Subscription',
        entityId: req.params.id,
        ipAddress: req.ip,
      },
    });

    res.json({ message: 'Subscription suspended', subscription: sub });
  } catch (error) {
    logger.error('Suspend subscription error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /api/subscriptions/:id/revoke - revoke
router.post('/:id/revoke', verifyCsrf, async (req, res) => {
  try {
    const sub = await subscription.revoke(req.params.id, req.vendorId);

    // Audit log
    await prisma.auditLog.create({
      data: {
        vendorId: req.vendorId,
        action: 'REVOKE_SUBSCRIPTION',
        entityType: 'Subscription',
        entityId: req.params.id,
        ipAddress: req.ip,
      },
    });

    res.json({ message: 'Subscription revoked', subscription: sub });
  } catch (error) {
    logger.error('Revoke subscription error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
