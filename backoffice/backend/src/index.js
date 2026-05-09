require('dotenv').config();

const app = require('./app');
const logger = require('./utils/logger');
const http = require('http');
const { initJobs } = require('./jobs');

// Get PORT from environment
const PORT = process.env.PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Create HTTP server
const server = http.createServer(app);

// Start server
server.listen(PORT, async () => {
  logger.info(`Server running on port ${PORT} [${NODE_ENV}]`);

  // Skip job initialization in test environment
  if (NODE_ENV !== 'test') {
    // Initialize cron jobs after server starts
    try {
      await initJobs();
    } catch (error) {
      logger.error('Failed to initialize jobs', { error: error.message });
      process.exit(1);
    }
  }
});

// Handle SIGTERM signal for graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', { reason: String(reason), promise: String(promise) });
  process.exit(1);
});

module.exports = server;
