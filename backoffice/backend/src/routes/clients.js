const express = require('express');
const { z } = require('zod');
const { prisma, withVendorContext } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

const createSchema = z.object({
  name: z.string().min(1).max(200),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  notes: z.string().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  notes: z.string().optional(),
});

// GET /api/clients - list with optional search
router.get('/', async (req, res) => {
  try {
    const { q, page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));

    return await withVendorContext(req.vendorId, async (tx) => {
      const where = { vendorId: req.vendorId };
      if (q) {
        where.OR = [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
        ];
      }

      const skip = (pageNum - 1) * limitNum;

      const [clients, total] = await Promise.all([
        tx.client.findMany({
          where,
          skip,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
          include: { _count: { select: { subscriptions: true } } },
        }),
        tx.client.count({ where }),
      ]);

      res.json({
        data: clients,
        pagination: { page: pageNum, limit: limitNum, total },
      });
    });
  } catch (error) {
    logger.error('Get clients error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /api/clients - create
router.post('/', verifyCsrf, async (req, res) => {
  try {
    const data = createSchema.parse(req.body);

    return await withVendorContext(req.vendorId, async (tx) => {
      const client = await tx.client.create({
        data: {
          ...data,
          vendorId: req.vendorId,
        },
      });

      await tx.auditLog.create({
        data: {
          vendorId: req.vendorId,
          action: 'CREATE_CLIENT',
          entityType: 'Client',
          entityId: client.id,
          ipAddress: req.ip,
        },
      });

      logger.info('Client created', { vendorId: req.vendorId, clientId: client.id });
      res.status(201).json(client);
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Create client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// GET /api/clients/:id - detail with subscriptions
router.get('/:id', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const client = await tx.client.findUnique({
        where: { id: req.params.id },
        include: {
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            include: { payments: true },
          },
        },
      });

      if (!client || client.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }

      res.json(client);
    });
  } catch (error) {
    logger.error('Get client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// PATCH /api/clients/:id - update
router.patch('/:id', verifyCsrf, async (req, res) => {
  try {
    const data = updateSchema.parse(req.body);

    return await withVendorContext(req.vendorId, async (tx) => {
      const existing = await tx.client.findUnique({
        where: { id: req.params.id },
      });

      if (!existing || existing.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }

      const client = await tx.client.update({
        where: { id: req.params.id },
        data,
      });

      await tx.auditLog.create({
        data: {
          vendorId: req.vendorId,
          action: 'UPDATE_CLIENT',
          entityType: 'Client',
          entityId: client.id,
          metadata: { updatedFields: Object.keys(data) },
          ipAddress: req.ip,
        },
      });

      logger.info('Client updated', { vendorId: req.vendorId, clientId: client.id });
      res.json(client);
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Update client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// DELETE /api/clients/:id - delete
router.delete('/:id', verifyCsrf, async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const existing = await tx.client.findUnique({
        where: { id: req.params.id },
      });

      if (!existing || existing.vendorId !== req.vendorId) {
        return res.status(404).json(Errors.NOT_FOUND().details);
      }

      await tx.client.delete({ where: { id: req.params.id } });

      await tx.auditLog.create({
        data: {
          vendorId: req.vendorId,
          action: 'DELETE_CLIENT',
          entityType: 'Client',
          entityId: req.params.id,
          ipAddress: req.ip,
        },
      });

      logger.info('Client deleted', { vendorId: req.vendorId, clientId: req.params.id });
      res.status(204).send();
    });
  } catch (error) {
    logger.error('Delete client error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
