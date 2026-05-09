const express = require('express');
const { withVendorContext } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// GET /api/billing/export - CSV export of all payments
router.get('/export', async (req, res) => {
  try {
    const { from, to, status } = req.query;

    return await withVendorContext(req.vendorId, async (tx) => {
      const where = { vendorId: req.vendorId };

      if (status) where.status = status;
      if (from || to) {
        where.createdAt = {};
        if (from) where.createdAt.gte = new Date(from);
        if (to) where.createdAt.lte = new Date(to);
      }

      const payments = await tx.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          subscription: {
            include: { client: true },
          },
        },
      });

      // Build CSV
      const header = 'id,date,client_name,client_email,amount,currency,status,payment_method,subscription_id\n';

      const rows = payments.map((p) => {
        const client = p.subscription?.client;
        const date = p.createdAt ? new Date(p.createdAt).toISOString().split('T')[0] : '';
        const clientName = (client?.name || '').replace(/,/g, ' ');
        const clientEmail = (client?.email || '').replace(/,/g, ' ');
        const notes = (p.notes || '').replace(/,/g, ' ');

        return [
          p.id,
          date,
          clientName,
          clientEmail,
          p.amount != null ? p.amount : '',
          p.currency || 'EUR',
          p.status,
          notes,
          p.subscriptionId || '',
        ].join(',');
      });

      const csv = header + rows.join('\n');

      const filename = `billing-export-${new Date().toISOString().split('T')[0]}.csv`;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);

      logger.info('Billing CSV export generated', {
        vendorId: req.vendorId,
        rowCount: payments.length,
      });
    });
  } catch (error) {
    logger.error('Billing export error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
