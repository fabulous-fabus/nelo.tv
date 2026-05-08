const redis = require('redis');
const logger = require('../utils/logger');

// Create Redis client with configuration
const redisClient = redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  socket: {
    reconnectStrategy: (retries) => {
      // Exponential backoff with max 10 retries
      if (retries > 10) {
        logger.error('Max Redis reconnection attempts reached');
        return new Error('Max reconnection retries exceeded');
      }
      return Math.min(retries * 50, 500);
    },
  },
});

// Handle error events
redisClient.on('error', (error) => {
  logger.error('Redis Client Error:', error);
});

redisClient.on('connect', () => {
  logger.info('Redis Client Connected');
});

redisClient.on('ready', () => {
  logger.info('Redis Client Ready');
});

// Connect to Redis
redisClient.connect().catch((error) => {
  logger.error('Failed to connect to Redis:', error);
});

module.exports = redisClient;
