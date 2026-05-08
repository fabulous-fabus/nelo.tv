const redis = require('redis');
const logger = require('../utils/logger');

const client = redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  socket: {
    reconnectStrategy: (retries) => Math.min(retries * 50, 500),
  },
});

client.on('error', (err) => {
  logger.error('Redis client error', { error: err.message });
});

client.on('connect', () => {
  logger.info('Redis client connected');
});

const connect = async () => {
  if (!client.isOpen) {
    await client.connect();
  }
  return client;
};

module.exports = { client, connect };
