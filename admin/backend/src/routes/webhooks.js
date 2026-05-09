const express = require('express');
const stripe = require('../config/stripe');
const { prisma } = require('../config/prisma');
const logger = require('../utils/logger');

const router = express.Router();

router.post('/stripe',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      logger.error('Stripe webhook signature verification failed', { error: err.message });
      return res.status(400).json({ error: 'Webhook signature verification failed' });
    }

    try {
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated': {
          const sub = event.data.object;
          await prisma.vendorSubscription.upsert({
            where: { stripeSubscriptionId: sub.id },
            update: {
              status: mapStripeStatus(sub.status),
              currentPeriodStart: new Date(sub.current_period_start * 1000),
              currentPeriodEnd: new Date(sub.current_period_end * 1000)
            },
            create: {
              stripeCustomerId: sub.customer,
              stripeSubscriptionId: sub.id,
              vendorId: sub.metadata?.vendorId || sub.customer,
              planId: sub.metadata?.planId || '',
              status: mapStripeStatus(sub.status),
              currentPeriodStart: new Date(sub.current_period_start * 1000),
              currentPeriodEnd: new Date(sub.current_period_end * 1000)
            }
          });
          break;
        }

        case 'customer.subscription.deleted': {
          const sub = event.data.object;
          await prisma.vendorSubscription.updateMany({
            where: { stripeSubscriptionId: sub.id },
            data: { status: 'CANCELED', canceledAt: new Date() }
          });
          break;
        }

        case 'invoice.payment_succeeded': {
          const invoice = event.data.object;
          if (invoice.subscription) {
            await prisma.saasPayment.upsert({
              where: { stripeInvoiceId: invoice.id },
              update: {},
              create: {
                stripeInvoiceId: invoice.id,
                vendorSubscriptionId: await getVendorSubId(invoice.subscription),
                amount: invoice.amount_paid / 100,
                currency: invoice.currency.toUpperCase(),
                status: 'PAID',
                paidAt: new Date(invoice.status_transitions?.paid_at * 1000 || Date.now())
              }
            });
          }
          break;
        }

        case 'invoice.payment_failed': {
          const invoice = event.data.object;
          if (invoice.subscription) {
            await prisma.saasPayment.upsert({
              where: { stripeInvoiceId: invoice.id },
              update: {},
              create: {
                stripeInvoiceId: invoice.id,
                vendorSubscriptionId: await getVendorSubId(invoice.subscription),
                amount: invoice.amount_due / 100,
                currency: invoice.currency.toUpperCase(),
                status: 'FAILED',
                paidAt: null
              }
            });
            // Update vendor subscription to PAST_DUE
            await prisma.vendorSubscription.updateMany({
              where: { stripeSubscriptionId: invoice.subscription },
              data: { status: 'PAST_DUE' }
            });
          }
          break;
        }

        default:
          logger.debug('Unhandled Stripe event', { type: event.type });
      }

      return res.json({ received: true });
    } catch (err) {
      logger.error('Stripe webhook processing error', { event: event.type, error: err.message });
      return res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

function mapStripeStatus(stripeStatus) {
  const map = {
    'active': 'ACTIVE',
    'trialing': 'TRIAL',
    'past_due': 'PAST_DUE',
    'canceled': 'CANCELED',
    'unpaid': 'PAST_DUE'
  };
  return map[stripeStatus] || 'ACTIVE';
}

async function getVendorSubId(stripeSubscriptionId) {
  const sub = await prisma.vendorSubscription.findFirst({
    where: { stripeSubscriptionId },
    select: { id: true }
  });
  if (!sub) {
    logger.warn('VendorSubscription not found for Stripe subscription', { stripeSubscriptionId });
    throw new Error(`VendorSubscription not found for ${stripeSubscriptionId}`);
  }
  return sub.id;
}

module.exports = router;
