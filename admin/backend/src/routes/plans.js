const express = require('express');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const verifyAuth = require('../middleware/auth');
const verifyCsrf = require('../middleware/csrf');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// GET /api/plans — list all plans (active + inactive)
router.get('/', async (req, res) => {
  try {
    const plans = await prisma.saasPlan.findMany({ orderBy: { priceMonthly: 'asc' } });
    return res.json(plans);
  } catch (error) {
    logger.error('GET /plans error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// GET /api/plans/promo-codes — list all promo codes
router.get('/promo-codes', async (req, res) => {
  try {
    const codes = await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } });
    return res.json(codes);
  } catch (error) {
    logger.error('GET /plans/promo-codes error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// POST /api/plans/promo-codes — create promo code
const createPromoSchema = z.object({
  code: z.string().min(3).max(20).transform(v => v.toUpperCase()),
  discountPercent: z.number().int().min(1).max(100),
  maxUses: z.number().int().positive().optional(),
  expiresAt: z.string().datetime().optional()
});

router.post('/promo-codes', verifyCsrf, async (req, res) => {
  try {
    const body = createPromoSchema.parse(req.body);

    const promo = await prisma.promoCode.create({
      data: {
        code: body.code,
        discountPercent: body.discountPercent,
        maxUses: body.maxUses || null,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null
      }
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId: req.adminId,
        action: 'promo_code_created',
        entityType: 'PromoCode',
        entityId: promo.id,
        metadata: { code: promo.code, discountPercent: promo.discountPercent },
        ipAddress: req.ip
      }
    });

    return res.status(201).json(promo);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    if (error.code === 'P2002') return res.status(409).json({ code: 'CONFLICT', message: 'Promo code already exists' });
    logger.error('POST /plans/promo-codes error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// DELETE /api/plans/promo-codes/:id — soft delete (isActive=false)
router.delete('/promo-codes/:id', verifyCsrf, async (req, res) => {
  try {
    const promo = await prisma.promoCode.findUnique({ where: { id: req.params.id } });
    if (!promo) return res.status(404).json({ code: 'NOT_FOUND', message: 'Promo code not found' });

    await prisma.promoCode.update({
      where: { id: req.params.id },
      data: { isActive: false }
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId: req.adminId,
        action: 'promo_code_deleted',
        entityType: 'PromoCode',
        entityId: req.params.id,
        metadata: { code: promo.code },
        ipAddress: req.ip
      }
    });

    return res.status(200).json({ message: 'Promo code deactivated' });
  } catch (error) {
    logger.error('DELETE /plans/promo-codes/:id error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

// PATCH /api/plans/:id — update plan fields
const patchPlanSchema = z.object({
  priceMonthly: z.number().positive().optional(),
  priceAnnual: z.number().positive().optional(),
  displayName: z.string().min(1).max(100).optional(),
  maxClients: z.number().int().positive().optional(),
  isActive: z.boolean().optional()
});

router.patch('/:id', verifyCsrf, async (req, res) => {
  try {
    const body = patchPlanSchema.parse(req.body);

    const plan = await prisma.saasPlan.findUnique({ where: { id: req.params.id } });
    if (!plan) return res.status(404).json({ code: 'NOT_FOUND', message: 'Plan not found' });

    const updated = await prisma.saasPlan.update({
      where: { id: req.params.id },
      data: body
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId: req.adminId,
        action: 'plan_updated',
        entityType: 'SaasPlan',
        entityId: req.params.id,
        metadata: { changes: body },
        ipAddress: req.ip
      }
    });

    return res.json(updated);
  } catch (error) {
    if (error.name === 'ZodError') return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid input', details: error.errors });
    logger.error('PATCH /plans/:id error', { error: error.message });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
});

module.exports = router;
