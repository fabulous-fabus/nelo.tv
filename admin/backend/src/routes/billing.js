const express = require('express');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const verifyAuth = require('../middleware/auth');
const logger = require('../utils/logger');
const csv = require('fast-csv');

const router = express.Router();
router.use(verifyAuth);

// GET /api/billing/payments
// Filters: status, vendorId, dateFrom, dateTo
// Pagination: page (default 1), limit (default 20, max 100)
router.get('/payments', async (req, res) => {
  // Parse + validate filters
  const { status, vendorId, dateFrom, dateTo, page = '1', limit = '20' } = req.query;
  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const where = {};
  if (status) where.status = status;
  if (vendorId) {
    where.vendorSubscription = { vendorId };
  }
  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) where.createdAt.gte = new Date(dateFrom);
    if (dateTo) where.createdAt.lte = new Date(dateTo);
  }

  const [payments, total] = await Promise.all([
    prisma.saasPayment.findMany({
      where,
      include: {
        vendorSubscription: {
          select: { vendorId: true, plan: { select: { displayName: true } } }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limitNum
    }),
    prisma.saasPayment.count({ where })
  ]);

  return res.json({ payments, total, page: pageNum, limit: limitNum });
});

// GET /api/billing/export
// Stream CSV of all SaasPayments
router.get('/export', async (req, res) => {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="billing-export.csv"');

  const csvStream = csv.format({ headers: true });
  csvStream.pipe(res);

  // Stream in batches to avoid loading everything in memory
  const batchSize = 500;
  let skip = 0;
  let hasMore = true;

  while (hasMore) {
    const payments = await prisma.saasPayment.findMany({
      include: {
        vendorSubscription: {
          select: {
            vendorId: true,
            plan: { select: { displayName: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: batchSize
    });

    for (const p of payments) {
      csvStream.write({
        vendorId: p.vendorSubscription?.vendorId || '',
        planName: p.vendorSubscription?.plan?.displayName || '',
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        paidAt: p.paidAt ? p.paidAt.toISOString() : '',
        stripeInvoiceId: p.stripeInvoiceId || '',
        createdAt: p.createdAt.toISOString()
      });
    }

    if (payments.length < batchSize) {
      hasMore = false;
    } else {
      skip += batchSize;
    }
  }

  csvStream.end();
});

module.exports = router;
