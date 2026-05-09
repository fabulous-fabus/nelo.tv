const express = require('express');
const { prisma } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    const vendorId = req.vendorId;

    // Get counts by status
    const stats = await prisma.subscription.groupBy({
      by: ['status'],
      where: { vendorId },
      _count: true,
    });

    const counts = {
      active: 0,
      expiringSoon: 0,
      expired: 0,
      unpaid: 0,
      total: 0,
    };

    stats.forEach((stat) => {
      counts.total += stat._count;
      if (stat.status === 'ACTIVE') counts.active += stat._count;
      if (stat.status === 'EXPIRING_SOON') counts.expiringSoon += stat._count;
      if (stat.status === 'EXPIRED') counts.expired += stat._count;
      if (stat.status === 'UNPAID') counts.unpaid += stat._count;
    });

    res.json(counts);
  } catch (error) {
    logger.error('Dashboard stats error', { error: error.message, vendorId: req.vendorId });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// GET /api/dashboard/revenue
router.get('/revenue', async (req, res) => {
  try {
    const vendorId = req.vendorId;

    // Get last 12 months of revenue
    const payments = await prisma.payment.findMany({
      where: {
        subscription: { vendorId },
        status: 'COMPLETED',
      },
      select: {
        amount: true,
        currency: true,
        completedAt: true,
      },
      orderBy: { completedAt: 'asc' },
    });

    // Group by month
    const monthlyRevenue = {};
    const now = new Date();
    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);

    payments.forEach((payment) => {
      if (payment.completedAt < oneYearAgo) return;

      const date = new Date(payment.completedAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      if (!monthlyRevenue[monthKey]) {
        monthlyRevenue[monthKey] = 0;
      }
      monthlyRevenue[monthKey] += payment.amount / 100; // Convert from cents
    });

    // Generate last 12 months
    const result = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthName = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

      result.push({
        month: monthName,
        amount: monthlyRevenue[monthKey] || 0,
      });
    }

    res.json(result);
  } catch (error) {
    logger.error('Dashboard revenue error', { error: error.message, vendorId: req.vendorId });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// GET /api/dashboard/activations
router.get('/activations', async (req, res) => {
  try {
    const vendorId = req.vendorId;

    // Get last 12 months of activations
    const subscriptions = await prisma.subscription.findMany({
      where: { vendorId },
      select: {
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    // Group by month
    const monthlyActivations = {};
    const now = new Date();
    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);

    subscriptions.forEach((sub) => {
      if (sub.createdAt < oneYearAgo) return;

      const date = new Date(sub.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      if (!monthlyActivations[monthKey]) {
        monthlyActivations[monthKey] = 0;
      }
      monthlyActivations[monthKey]++;
    });

    // Generate last 12 months
    const result = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthName = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

      result.push({
        month: monthName,
        count: monthlyActivations[monthKey] || 0,
      });
    }

    res.json(result);
  } catch (error) {
    logger.error('Dashboard activations error', { error: error.message, vendorId: req.vendorId });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
