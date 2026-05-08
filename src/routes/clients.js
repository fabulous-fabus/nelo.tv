const express = require('express');
const { z } = require('zod');
const { prisma, withVendorContext } = require('../config/prisma');
const verifyAuth = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

const clientSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  notes: z.string().optional(),
});

// GET /api/clients
router.get('/', async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));

    return await withVendorContext(req.vendorId, async (tx) => {
      const where = { vendorId: req.vendorId, isArchived: false };
      if (q) {
        where.OR = [
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ];
      }

      const [clients, total] = await Promise.all([
        tx.client.findMany({
          where,
          include: { subscriptions: true },
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
        }),
        tx.client.count({ where }),
      ]);

      res.json({ data: clients, pagination: { page: pageNum, limit: limitNum, total } });
    });
  } catch (error) {
    logger.error('Get clients error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// POST /api/clients
router.post('/', verifyCsrf, async (req, res) => {
  try {
    const data = clientSchema.parse(req.body);
    return await withVendorContext(req.vendorId, async (tx) => {
      const client = await tx.client.create({
        data: { vendorId: req.vendorId, ...data },
      });
      res.status(201).json(client);
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Create client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// GET /api/clients/:id
router.get('/:id', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const client = await tx.client.findUnique({
        where: { id: req.params.id },
        include: { subscriptions: { include: { payments: true } } },
      });
      if (!client || client.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }
      res.json(client);
    });
  } catch (error) {
    logger.error('Get client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// PATCH /api/clients/:id
router.patch('/:id', verifyCsrf, async (req, res) => {
  try {
    const data = clientSchema.partial().parse(req.body);
    return await withVendorContext(req.vendorId, async (tx) => {
      const client = await tx.client.findUnique({ where: { id: req.params.id } });
      if (!client || client.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }
      const updated = await tx.client.update({
        where: { id: req.params.id },
        data,
      });
      res.json(updated);
    });
  } catch (error) {
    logger.error('Update client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

// DELETE /api/clients/:id (soft delete)
router.delete('/:id', verifyCsrf, async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const client = await tx.client.findUnique({ where: { id: req.params.id } });
      if (!client || client.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }
      await tx.client.update({
        where: { id: req.params.id },
        data: { isArchived: true },
      });
      res.json({ message: 'Client archived' });
    });
  } catch (error) {
    logger.error('Delete client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR.details);
  }
});

module.exports = router;
