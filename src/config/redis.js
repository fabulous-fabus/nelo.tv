const redis = require('redis');

// Create Redis client with configuration
const redisClient = redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  socket: {
    reconnectStrategy: (retries) => {
      // Exponential backoff with max 10 retries
      if (retries > 10) {
        console.error('Max Redis reconnection attempts reached');
        return new Error('Max reconnection retries exceeded');
      }
      return Math.min(retries * 50, 500);
    },
  },
});

// Handle error events
redisClient.on('error', (error) => {
  console.error('Redis Client Error:', error);
});

redisClient.on('connect', () => {
  console.log('Redis Client Connected');
});

redisClient.on('ready', () => {
  console.log('Redis Client Ready');
});

// Connect to Redis
redisClient.connect().catch((error) => {
  console.error('Failed to connect to Redis:', error);
});

module.exports = redisClient;
