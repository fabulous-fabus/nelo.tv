const express = require('express');
const { z } = require('zod');
const { prisma, withVendorContext } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

const updateStatusSchema = z.object({
  status: z.enum(['PAID', 'UNPAID', 'REFUNDED']),
});

// GET /api/payments - list with optional status filter
router.get('/', async (req, res) => {
  try {
    const { status, page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));

    return await withVendorContext(req.vendorId, async (tx) => {
      const where = { vendorId: req.vendorId };
      if (status) where.status = status;

      const skip = (pageNum - 1) * limitNum;

      const [payments, total] = await Promise.all([
        tx.payment.findMany({
          where,
          skip,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
          include: {
            subscription: {
              include: { client: true },
            },
          },
        }),
        tx.payment.count({ where }),
      ]);

      res.json({
        data: payments,
        pagination: { page: pageNum, limit: limitNum, total },
      });
    });
  } catch (error) {
    logger.error('Get payments error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// PATCH /api/payments/:id - update payment status
router.patch('/:id', verifyCsrf, async (req, res) => {
  try {
    const { status } = updateStatusSchema.parse(req.body);

    return await withVendorContext(req.vendorId, async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { id: req.params.id },
      });

      if (!existing || existing.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }

      const payment = await tx.payment.update({
        where: { id: req.params.id },
        data: { status },
        include: {
          subscription: { include: { client: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          vendorId: req.vendorId,
          action: 'UPDATE_PAYMENT_STATUS',
          entityType: 'Payment',
          entityId: payment.id,
          metadata: { previousStatus: existing.status, newStatus: status },
          ipAddress: req.ip,
        },
      });

      logger.info('Payment status updated', {
        vendorId: req.vendorId,
        paymentId: payment.id,
        status,
      });

      res.json(payment);
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Update payment error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
