const express = require('express');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const { backofficePrisma } = require('../config/backoffice.prisma');
const stripe = require('../config/stripe');
const verifyAuth = require('../middleware/auth');
const verifyCsrf = require('../middleware/csrf');
const logger = require('../utils/logger');

const router = express.Router();

// Safe vendor fields — never return sensitive columns
const VENDOR_SAFE_SELECT = {
  id: true,
  email: true,
  brandName: true,
  logoUrl: true,
  isActive: true,
  createdAt: true,
};

// ─── Validation schemas ───────────────────────────────────────────────────────

const suspendSchema = z.object({
  reason: z.string().max(500).optional(),
});

const cancelSchema = z.object({
  reason: z.string().max(500).optional(),
});

const planSchema = z.object({
  planId: z.string(),
});

// ─── Helper ───────────────────────────────────────────────────────────────────

async function createAuditLog({ adminId, action, entityId, metadata, ipAddress }) {
  return prisma.adminAuditLog.create({
    data: {
      adminId,
      action,
      entityType: 'Vendor',
      entityId,
      metadata: metadata ?? null,
      ipAddress: ipAddress ?? null,
    },
  });
}

// ─── GET /api/vendors ─────────────────────────────────────────────────────────

router.get('/', verifyAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const search = req.query.search?.trim() || '';
    const statusFilter = req.query.status?.toUpperCase() || null;

    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { brandName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    // When filtering by subscription status we must count/paginate differently.
    // We do a two-pass approach: fetch a wide batch, merge, filter, then slice.
    // For non-status queries we use efficient DB-level pagination.
    let vendors;
    let total;

    if (statusFilter) {
      // Fetch all matching vendors (no DB pagination) so we can filter by status
      vendors = await backofficePrisma.vendor.findMany({
        where,
        select: VENDOR_SAFE_SELECT,
        orderBy: { createdAt: 'desc' },
      });

      const vendorIds = vendors.map((v) => v.id);
      const subscriptions = await prisma.vendorSubscription.findMany({
        where: { vendorId: { in: vendorIds } },
        include: { plan: true },
      });
      const subMap = Object.fromEntries(subscriptions.map((s) => [s.vendorId, s]));

      const merged = vendors
        .map((v) => ({ ...v, saasSubscription: subMap[v.id] || null }))
        .filter((v) => v.saasSubscription?.status === statusFilter);

      total = merged.length;
      vendors = merged.slice((page - 1) * limit, page * limit);
    } else {
      [vendors, total] = await Promise.all([
        backofficePrisma.vendor.findMany({
          where,
          select: VENDOR_SAFE_SELECT,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        backofficePrisma.vendor.count({ where }),
      ]);

      const vendorIds = vendors.map((v) => v.id);
      const subscriptions = await prisma.vendorSubscription.findMany({
        where: { vendorId: { in: vendorIds } },
        include: { plan: true },
      });
      const subMap = Object.fromEntries(subscriptions.map((s) => [s.vendorId, s]));

      vendors = vendors.map((v) => ({ ...v, saasSubscription: subMap[v.id] || null }));
    }

    return res.json({ vendors, total, page, limit });
  } catch (error) {
    logger.error('GET /vendors error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// ─── GET /api/vendors/:id ─────────────────────────────────────────────────────

router.get('/:id', verifyAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const vendor = await backofficePrisma.vendor.findUnique({
      where: { id },
      select: VENDOR_SAFE_SELECT,
    });

    if (!vendor) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }

    const [saasSubscription, clientCountsByDuration] = await Promise.all([
      prisma.vendorSubscription.findUnique({
        where: { vendorId: id },
        include: {
          plan: true,
          payments: { orderBy: { createdAt: 'desc' }, take: 10 },
        },
      }),
      backofficePrisma.subscription.groupBy({
        by: ['durationDays'],
        where: { vendorId: id, status: 'ACTIVE' },
        _count: { id: true },
      }),
    ]);

    return res.json({
      vendor,
      saasSubscription,
      clientCountsByDuration: clientCountsByDuration.map((r) => ({
        durationDays: r.durationDays,
        count: r._count.id,
      })),
    });
  } catch (error) {
    logger.error('GET /vendors/:id error', { error: error.message, vendorId: req.params.id });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// ─── POST /api/vendors/:id/suspend ───────────────────────────────────────────

router.post('/:id/suspend', verifyAuth, verifyCsrf, async (req, res) => {
  try {
    const { id } = req.params;
    const body = suspendSchema.parse(req.body);

    const vendor = await backofficePrisma.vendor.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!vendor) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }

    const vendorSub = await prisma.vendorSubscription.findUnique({ where: { vendorId: id } });
    if (!vendorSub) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor subscription not found' });
    }

    await Promise.all([
      prisma.vendorSubscription.update({
        where: { vendorId: id },
        data: { status: 'SUSPENDED', suspendedAt: new Date() },
      }),
      backofficePrisma.vendor.update({
        where: { id },
        data: { isActive: false },
      }),
      createAuditLog({
        adminId: req.adminId,
        action: 'vendor_suspended',
        entityId: id,
        metadata: { reason: body.reason ?? null },
        ipAddress: req.ip,
      }),
    ]);

    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('POST /vendors/:id/suspend error', { error: error.message, vendorId: req.params.id });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// ─── POST /api/vendors/:id/reinstate ─────────────────────────────────────────

router.post('/:id/reinstate', verifyAuth, verifyCsrf, async (req, res) => {
  try {
    const { id } = req.params;

    const vendor = await backofficePrisma.vendor.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!vendor) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }

    const vendorSub = await prisma.vendorSubscription.findUnique({ where: { vendorId: id } });
    if (!vendorSub) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor subscription not found' });
    }

    await Promise.all([
      prisma.vendorSubscription.update({
        where: { vendorId: id },
        data: { status: 'ACTIVE', suspendedAt: null },
      }),
      backofficePrisma.vendor.update({
        where: { id },
        data: { isActive: true },
      }),
      createAuditLog({
        adminId: req.adminId,
        action: 'vendor_reinstated',
        entityId: id,
        metadata: null,
        ipAddress: req.ip,
      }),
    ]);

    return res.status(200).json({ success: true });
  } catch (error) {
    logger.error('POST /vendors/:id/reinstate error', { error: error.message, vendorId: req.params.id });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// ─── POST /api/vendors/:id/cancel ────────────────────────────────────────────

router.post('/:id/cancel', verifyAuth, verifyCsrf, async (req, res) => {
  try {
    const { id } = req.params;
    const body = cancelSchema.parse(req.body);

    const vendor = await backofficePrisma.vendor.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!vendor) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }

    const vendorSub = await prisma.vendorSubscription.findUnique({ where: { vendorId: id } });
    if (!vendorSub) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor subscription not found' });
    }

    // Cancel Stripe subscription if present — non-fatal
    if (vendorSub.stripeSubscriptionId) {
      try {
        await stripe.subscriptions.cancel(vendorSub.stripeSubscriptionId);
      } catch (stripeError) {
        logger.error('Stripe cancellation failed', {
          error: stripeError.message,
          stripeSubscriptionId: vendorSub.stripeSubscriptionId,
          vendorId: id,
        });
      }
    }

    await Promise.all([
      prisma.vendorSubscription.update({
        where: { vendorId: id },
        data: { status: 'CANCELED', canceledAt: new Date() },
      }),
      backofficePrisma.vendor.update({
        where: { id },
        data: { isActive: false },
      }),
      createAuditLog({
        adminId: req.adminId,
        action: 'vendor_canceled',
        entityId: id,
        metadata: { reason: body.reason ?? null },
        ipAddress: req.ip,
      }),
    ]);

    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('POST /vendors/:id/cancel error', { error: error.message, vendorId: req.params.id });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// ─── PATCH /api/vendors/:id/plan ─────────────────────────────────────────────

router.patch('/:id/plan', verifyAuth, verifyCsrf, async (req, res) => {
  try {
    const { id } = req.params;
    const body = planSchema.parse(req.body);

    const vendor = await backofficePrisma.vendor.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!vendor) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }

    const vendorSub = await prisma.vendorSubscription.findUnique({ where: { vendorId: id } });
    if (!vendorSub) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vendor subscription not found' });
    }

    const plan = await prisma.saasPlan.findUnique({ where: { id: body.planId } });
    if (!plan) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });
    }

    await Promise.all([
      prisma.vendorSubscription.update({
        where: { vendorId: id },
        data: { planId: body.planId },
      }),
      createAuditLog({
        adminId: req.adminId,
        action: 'vendor_plan_changed',
        entityId: id,
        metadata: { oldPlanId: vendorSub.planId, newPlanId: body.planId },
        ipAddress: req.ip,
      }),
    ]);

    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    }
    logger.error('PATCH /vendors/:id/plan error', { error: error.message, vendorId: req.params.id });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

module.exports = router;
