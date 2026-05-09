const Stripe = require('stripe');

if (!process.env.STRIPE_SECRET_KEY && process.env.NODE_ENV !== 'test') {
  throw new Error('STRIPE_SECRET_KEY environment variable is required');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
module.exports = stripe;
