const express = require('express');
const logger = require('./utils/logger');
const { securityMiddleware } = require('./middleware/security');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth');
const contentRoutes = require('./routes/content');
const xtreamRoutes = require('./routes/xtream');

// Create Express app
const app = express();

// Body Parser Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Apply security middleware
app.use(...securityMiddleware);

// Request logging middleware
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.path} - IP: ${req.ip || req.connection.remoteAddress}`);
  next();
});

// Routes
app.use('/auth', authRoutes);
app.use('/api', contentRoutes);
app.use('/xtream', xtreamRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: 'Endpoint not found',
  });
});

// Error handler middleware (must be last)
app.use(errorHandler);

module.exports = app;
