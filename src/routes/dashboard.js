const express = require('express');
const { withVendorContext } = require('../config/prisma');
const verifyAuth = require('../middleware/auth');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const counts = await Promise.all([
        tx.subscription.count({ where: { vendorId: req.vendorId, status: 'ACTIVE' } }),
        tx.subscription.count({ where: { vendorId: req.vendorId, status: 'EXPIRING_SOON' } }),
        tx.subscription.count({ where: { vendorId: req.vendorId, status: 'EXPIRED' } }),
        tx.subscription.count({ where: { vendorId: req.vendorId, status: 'UNPAID' } }),
        tx.subscription.count({ where: { vendorId: req.vendorId } }),
      ]);

      res.json({
        active: counts[0],
        expiringSoon: counts[1],
        expired: counts[2],
        unpaid: counts[3],
        total: counts[4],
      });
    });
  } catch (error) {
    logger.error('Dashboard stats error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// GET /api/dashboard/revenue - monthly for 12 months
router.get('/revenue', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const months = [];
      for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = date.toISOString().substring(0, 7);

        const revenue = await tx.payment.aggregate({
          where: {
            vendorId: req.vendorId,
            status: 'PAID',
            paidAt: {
              gte: new Date(monthStr + '-01'),
              lt: new Date(date.getFullYear(), date.getMonth() + 1, 1),
            },
          },
          _sum: { amount: true },
        });

        months.push({
          month: monthStr,
          revenue: revenue._sum.amount || 0,
        });
      }

      res.json(months);
    });
  } catch (error) {
    logger.error('Dashboard revenue error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// GET /api/dashboard/activations - monthly for 12 months
router.get('/activations', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const months = [];
      for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = date.toISOString().substring(0, 7);

        const count = await tx.subscription.count({
          where: {
            vendorId: req.vendorId,
            createdAt: {
              gte: new Date(monthStr + '-01'),
              lt: new Date(date.getFullYear(), date.getMonth() + 1, 1),
            },
          },
        });

        months.push({
          month: monthStr,
          activations: count,
        });
      }

      res.json(months);
    });
  } catch (error) {
    logger.error('Dashboard activations error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

module.exports = router;
