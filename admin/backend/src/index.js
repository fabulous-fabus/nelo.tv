require('dotenv').config();
const { client: redis } = require('./config/redis');
const app = require('./app');
const logger = require('./utils/logger');

async function start() {
  try {
    await redis.connect();
    logger.info('Redis connected');

    const PORT = process.env.PORT || 3003;
    app.listen(PORT, () => {
      logger.info(`Admin API running on port ${PORT}`);
    });
  } catch (err) {
    logger.error('Failed to start server', { error: err.message });
    process.exit(1);
  }
}

start();
