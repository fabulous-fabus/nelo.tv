const express = require('express');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const { backofficePrisma } = require('../config/backoffice.prisma');
const verifyAuth = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// GET /api/logs/activations
// Query backoffice.subscriptions WHERE status='ACTIVE' ORDER BY createdAt DESC
// Include: client.firstName, client.lastName, vendor.brandName, xtreamUsername (NO password)
// Filters: vendorId, dateFrom, dateTo
// Pagination: page (default 1), limit (default 20, max 100)
router.get('/activations', async (req, res) => {
  try {
    const { vendorId, dateFrom, dateTo, page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, parseInt(limit) || 20);
    const skip = (pageNum - 1) * limitNum;

    const where = { status: 'ACTIVE' };
    if (vendorId) where.vendorId = vendorId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const [subscriptions, total] = await Promise.all([
      backofficePrisma.subscription.findMany({
        where,
        select: {
          id: true,
          vendorId: true,
          durationDays: true,
          status: true,
          xtreamUsername: true,
          startDate: true,
          expirationDate: true,
          createdAt: true,
          client: { select: { firstName: true, lastName: true } }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum
      }),
      backofficePrisma.subscription.count({ where })
    ]);

    // Fetch vendor names for the vendorIds in this page
    const vendorIds = [...new Set(subscriptions.map(s => s.vendorId))];
    const vendors = await backofficePrisma.vendor.findMany({
      where: { id: { in: vendorIds } },
      select: { id: true, brandName: true }
    });
    const vendorMap = Object.fromEntries(vendors.map(v => [v.id, v.brandName]));

    const result = subscriptions.map(s => ({
      ...s,
      vendorBrandName: vendorMap[s.vendorId] || ''
    }));

    return res.json({ activations: result, total, page: pageNum, limit: limitNum });
  } catch (error) {
    logger.error('GET /logs/activations error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/logs/tokens
// Count backoffice.subscriptions grouped by durationDays
// Filters: status, dateFrom, dateTo
// Returns: { '30': count, '90': count, '180': count, '365': count, 'other': count }
router.get('/tokens', async (req, res) => {
  try {
    const { status, dateFrom, dateTo } = req.query;

    const where = {};
    if (status) where.status = status;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const counts = await backofficePrisma.subscription.groupBy({
      by: ['durationDays'],
      where,
      _count: { id: true }
    });

    const buckets = { '30': 0, '90': 0, '180': 0, '365': 0, 'other': 0 };
    for (const row of counts) {
      const key = [30, 90, 180, 365].includes(row.durationDays) ? String(row.durationDays) : 'other';
      buckets[key] += row._count.id;
    }

    return res.json(buckets);
  } catch (error) {
    logger.error('GET /logs/tokens error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/logs/renewals
// Today's renewals: subscriptions where updatedAt >= today AND status='ACTIVE' AND startDate != createdAt
router.get('/renewals', async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const renewals = await backofficePrisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        updatedAt: { gte: todayStart }
        // Note: Prisma can't directly compare two fields; use $queryRaw for startDate != createdAt
        // Alternative: include both and filter in JS
      },
      select: {
        id: true,
        vendorId: true,
        durationDays: true,
        startDate: true,
        expirationDate: true,
        createdAt: true,
        updatedAt: true,
        client: { select: { firstName: true, lastName: true } }
      },
      orderBy: { updatedAt: 'desc' }
    });

    // Filter in JS: only include if startDate.getTime() !== createdAt.getTime() (i.e., renewed)
    const filtered = renewals.filter(s => s.startDate.getTime() !== s.createdAt.getTime());

    return res.json({ renewals: filtered, total: filtered.length });
  } catch (error) {
    logger.error('GET /logs/renewals error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/logs/revocations
// Today's revocations: subscriptions where status='ARCHIVED' AND updatedAt >= today
router.get('/revocations', async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const revocations = await backofficePrisma.subscription.findMany({
      where: {
        status: 'ARCHIVED',
        updatedAt: { gte: todayStart }
      },
      select: {
        id: true,
        vendorId: true,
        durationDays: true,
        status: true,
        startDate: true,
        expirationDate: true,
        updatedAt: true,
        client: { select: { firstName: true, lastName: true } }
      },
      orderBy: { updatedAt: 'desc' }
    });

    return res.json({ revocations, total: revocations.length });
  } catch (error) {
    logger.error('GET /logs/revocations error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/logs/audit
// Query admin.admin_audit_logs
// Filters: action, dateFrom, dateTo
// Pagination: page (default 1), limit (default 50, max 200)
router.get('/audit', async (req, res) => {
  try {
    const { action, dateFrom, dateTo, page = '1', limit = '50' } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(200, parseInt(limit) || 50);
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (action) where.action = action;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const [logs, total] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.adminAuditLog.count({ where })
    ]);

    return res.json({ logs, total, page: pageNum, limit: limitNum });
  } catch (error) {
    logger.error('GET /logs/audit error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/logs/payment-alerts
// Vendors with VendorSubscription status=PAST_DUE
// Join with backoffice.vendors for email/brandName
router.get('/payment-alerts', async (req, res) => {
  try {
    const pastDueSubs = await prisma.vendorSubscription.findMany({
      where: { status: 'PAST_DUE' },
      select: { vendorId: true, currentPeriodEnd: true }
    });

    if (pastDueSubs.length === 0) {
      return res.json({ alerts: [] });
    }

    const vendorIds = pastDueSubs.map(s => s.vendorId);
    const vendors = await backofficePrisma.vendor.findMany({
      where: { id: { in: vendorIds } },
      select: { id: true, email: true, brandName: true }
    });
    const vendorMap = Object.fromEntries(vendors.map(v => [v.id, v]));

    const alerts = pastDueSubs.map(sub => ({
      vendorId: sub.vendorId,
      email: vendorMap[sub.vendorId]?.email || '',
      brandName: vendorMap[sub.vendorId]?.brandName || '',
      currentPeriodEnd: sub.currentPeriodEnd
    }));

    return res.json({ alerts });
  } catch (error) {
    logger.error('GET /logs/payment-alerts error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

module.exports = router;
