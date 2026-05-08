const express = require('express');
const { z } = require('zod');
const { withVendorContext } = require('../config/prisma');
const verifyAuth = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

const paymentSchema = z.object({
  subscriptionId: z.string().min(1),
  amount: z.number().nonnegative(),
  status: z.enum(['PAID', 'UNPAID', 'REFUNDED']).optional(),
  method: z.string().optional(),
  notes: z.string().optional(),
});

// GET /api/payments
router.get('/', async (req, res) => {
  try {
    const { status, subscriptionId, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));

    return await withVendorContext(req.vendorId, async (tx) => {
      const where = { vendorId: req.vendorId };
      if (status) where.status = status;
      if (subscriptionId) where.subscriptionId = subscriptionId;

      const [payments, total] = await Promise.all([
        tx.payment.findMany({
          where,
          include: { subscription: { include: { client: true } } },
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
        }),
        tx.payment.count({ where }),
      ]);

      res.json({ data: payments, pagination: { page: pageNum, limit: limitNum, total } });
    });
  } catch (error) {
    logger.error('Get payments error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// POST /api/payments
router.post('/', verifyCsrf, async (req, res) => {
  try {
    const data = paymentSchema.parse(req.body);
    return await withVendorContext(req.vendorId, async (tx) => {
      const payment = await tx.payment.create({
        data: {
          vendorId: req.vendorId,
          ...data,
          paidAt: data.status === 'PAID' ? new Date() : null,
        },
      });
      res.status(201).json(payment);
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Create payment error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// PATCH /api/payments/:id
router.patch('/:id', verifyCsrf, async (req, res) => {
  try {
    const data = paymentSchema.partial().parse(req.body);
    return await withVendorContext(req.vendorId, async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: req.params.id } });
      if (!payment || payment.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }
      const updated = await tx.payment.update({
        where: { id: req.params.id },
        data: {
          ...data,
          paidAt: data.status === 'PAID' ? new Date() : null,
        },
      });
      res.json(updated);
    });
  } catch (error) {
    logger.error('Update payment error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

module.exports = router;
