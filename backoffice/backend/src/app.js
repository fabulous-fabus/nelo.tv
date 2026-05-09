const express = require('express');
const cookieParser = require('cookie-parser');
const logger = require('./utils/logger');
const { helmet, cors, limiter } = require('./middleware/security');
const authRoutes = require('./routes/auth');
const subscriptionsRoutes = require('./routes/subscriptions');
const clientsRoutes = require('./routes/clients');
const dashboardRoutes = require('./routes/dashboard');
const paymentsRoutes = require('./routes/payments');
const settingsRoutes = require('./routes/settings');
const billingRoutes = require('./routes/billing');

// Create Express app
const app = express();

// Body Parser Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());

// Apply security middleware
app.use(helmet);
app.use(cors);
app.use(limiter);

// Request logging middleware
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.path} - IP: ${req.ip || req.connection.remoteAddress}`);
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/subscriptions', subscriptionsRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/billing', billingRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: 'Endpoint not found',
  });
});

// Error handler middleware (must be last)
const errorHandler = (err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });

  // Handle Prisma validation errors
  if (err.code === 'P2002') {
    return res.status(409).json({
      code: 'CONFLICT',
      message: 'Unique constraint violation',
      details: { field: err.meta?.target },
    });
  }

  // Handle general API errors
  if (err.statusCode) {
    return res.status(err.statusCode).json(err.details || { message: err.message });
  }

  // Default error response
  res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Internal server error',
  });
};

app.use(errorHandler);

module.exports = app;
