const express = require('express');
const cookieParser = require('cookie-parser');
const ipWhitelist = require('./middleware/ipWhitelist');
const security = require('./middleware/security');
const authRouter = require('./routes/auth');
const dashboardRouter = require('./routes/dashboard');
const vendorsRouter = require('./routes/vendors');
const billingRouter = require('./routes/billing');
const webhookRouter = require('./routes/webhooks');
const logsRouter = require('./routes/logs');
const plansRouter = require('./routes/plans');
const logger = require('./utils/logger');

const app = express();

// 1. cookieParser FIRST
app.use(cookieParser());

// 2. IP whitelist SECOND (block before anything else)
app.use(ipWhitelist);

// 3. Stripe webhook BEFORE express.json (needs raw body)
app.use('/webhooks', webhookRouter);

// 4. JSON parser (after webhook)
app.use(express.json({ limit: '10kb' }));

// 5. Security middleware (helmet, cors, rate limit)
app.use(security);

// 6. Health check (no auth required)
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// 7. Routes
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/vendors', vendorsRouter);
app.use('/api/billing', billingRouter);
app.use('/api/logs', logsRouter);
app.use('/api/plans', plansRouter);

// 8. 404 handler
app.use((req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` });
});

// 9. Error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack, path: req.path });
  res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
});

module.exports = app;
