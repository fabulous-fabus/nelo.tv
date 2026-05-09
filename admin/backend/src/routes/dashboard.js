const express = require('express');
const { prisma } = require('../config/prisma');
const { backofficePrisma } = require('../config/backoffice.prisma');
const { computeVendorStats, computeMRR } = require('../services/metrics');
const verifyAuth = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

router.use(verifyAuth);

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    const [vendorStats, mrr, monthlyRevenue] = await Promise.all([
      computeVendorStats(),
      computeMRR(),
      getMonthlyRevenue()
    ]);
    return res.json({ vendorStats, mrr, monthlyRevenue });
  } catch (error) {
    logger.error('Dashboard stats error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/dashboard/revenue
router.get('/revenue', async (req, res) => {
  try {
    const data = await getMonthlyRevenue();
    return res.json(data);
  } catch (error) {
    logger.error('Dashboard revenue error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/dashboard/activations
router.get('/activations', async (req, res) => {
  try {
    const data = await getMonthlyActivations();
    return res.json(data);
  } catch (error) {
    logger.error('Dashboard activations error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/dashboard/sub-distribution
router.get('/sub-distribution', async (req, res) => {
  try {
    const data = await getSubDistribution();
    return res.json(data);
  } catch (error) {
    logger.error('Dashboard sub-distribution error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

async function getMonthlyRevenue() {
  // Last 12 months of SaasPayment grouped by month
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

  const result = await prisma.$queryRaw`
    SELECT
      TO_CHAR(DATE_TRUNC('month', "paidAt"), 'YYYY-MM') AS month,
      SUM(amount)::float AS revenue
    FROM admin.saas_payments
    WHERE status = 'PAID'
      AND "paidAt" >= ${twelveMonthsAgo}
    GROUP BY DATE_TRUNC('month', "paidAt")
    ORDER BY DATE_TRUNC('month', "paidAt") ASC
  `;

  return result.map(r => ({ month: r.month, revenue: r.revenue || 0 }));
}

async function getMonthlyActivations() {
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

  const result = await backofficePrisma.$queryRaw`
    SELECT
      TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS month,
      "durationDays",
      COUNT(*)::int AS count
    FROM backoffice.subscriptions
    WHERE "createdAt" >= ${twelveMonthsAgo}
    GROUP BY DATE_TRUNC('month', "createdAt"), "durationDays"
    ORDER BY DATE_TRUNC('month', "createdAt") ASC
  `;

  // Group by month, sub-group by durationDays
  const grouped = {};
  for (const row of result) {
    if (!grouped[row.month]) grouped[row.month] = { month: row.month };
    const key = [30, 90, 180, 365].includes(row.durationDays) ? String(row.durationDays) : 'other';
    grouped[row.month][key] = (grouped[row.month][key] || 0) + row.count;
  }

  return Object.values(grouped);
}

async function getSubDistribution() {
  const result = await backofficePrisma.$queryRaw`
    SELECT
      "durationDays",
      COUNT(*)::int AS count
    FROM backoffice.subscriptions
    WHERE status = 'ACTIVE'
    GROUP BY "durationDays"
  `;

  const buckets = { '30': 0, '90': 0, '180': 0, '365': 0, 'other': 0 };
  for (const row of result) {
    const key = [30, 90, 180, 365].includes(row.durationDays) ? String(row.durationDays) : 'other';
    buckets[key] += row.count;
  }

  return Object.entries(buckets).map(([duration, count]) => ({ duration, count }));
}

module.exports = router;
