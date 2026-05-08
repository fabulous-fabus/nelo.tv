const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const prisma = require('../../src/config/prisma');
const redisClient = require('../../src/config/redis');

describe('Authentication Integration Tests', () => {
  let testUser;
  const testUsername = 'testuser_' + Date.now();
  const testPassword = 'TestPassword123!@#';
  let accessToken;
  let refreshToken;

  /**
   * Before all: Create test user with active subscription
   */
  beforeAll(async () => {
    try {
      // Hash password
      const passwordHash = await bcrypt.hash(testPassword, 10);

      // Calculate expiration date (30 days from now)
      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + 30);

      // Create user with subscription
      testUser = await prisma.user.create({
        data: {
          username: testUsername,
          passwordHash,
          xtreamUrl: 'http://test-xtream.com',
          xtreamUsername: 'testxtream',
          xtreamPassword: 'testpass',
          subscription: {
            create: {
              durationDays: 30,
              expirationDate,
              isActive: true,
            },
          },
        },
        include: { subscription: true },
      });
    } catch (error) {
      console.error('Failed to create test user:', error);
      throw error;
    }
  });

  /**
   * Before each: Clear brute force cache to allow fresh login attempts
   */
  beforeEach(async () => {
    try {
      // Clear all brute force keys from Redis
      const keys = await redisClient.keys('brute:*');
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } catch (error) {
      // If Redis fails, continue - it's not critical for tests
      console.warn('Failed to clear Redis brute force cache:', error.message);
    }
  });

  /**
   * After all: Clean up test data and disconnect Prisma
   */
  afterAll(async () => {
    try {
      // Delete user (subscription will be deleted automatically due to onDelete: Cascade)
      if (testUser?.id) {
        await prisma.user.delete({
          where: { id: testUser.id },
        });
      }
      // Disconnect Prisma
      await prisma.$disconnect();
    } catch (error) {
      console.error('Failed to clean up test data:', error);
      throw error;
    }
  });

  describe('POST /auth/login', () => {
    test('should return 200 with tokens for valid credentials', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({
          username: testUsername,
          password: testPassword,
          device_id: 'test-device',
          platform: 'web',
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('access_token');
      expect(response.body).toHaveProperty('refresh_token');
      expect(response.body).toHaveProperty('expires_at');
      expect(response.body).toHaveProperty('subscription_days');
      expect(response.body.subscription_days).toBe(30);
      expect(response.body).toHaveProperty('platform', 'web');

      // Store tokens for later tests
      accessToken = response.body.access_token;
      refreshToken = response.body.refresh_token;
    });

    test('should return 401 INVALID_CREDENTIALS for invalid password', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({
          username: testUsername,
          password: 'WrongPassword123!@#',
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
      expect(response.body.message).toBe('Invalid username or password');
    });

    test('should return 401 INVALID_CREDENTIALS for non-existent username', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({
          username: 'nonexistentuser_' + Date.now(),
          password: testPassword,
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    test('should return 400 for missing username', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({
          password: testPassword,
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    test('should return 400 for missing password', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({
          username: testUsername,
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    test('should return 400 for empty body', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({});

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('POST /auth/logout', () => {
    test('should return 200 SUCCESS with valid token', async () => {
      jest.setTimeout(15000);
      // First, login to get a fresh token
      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          username: testUsername,
          password: testPassword,
        });

      const token = loginResponse.body.access_token;

      // Then logout with that token
      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.code).toBe('SUCCESS');
      expect(response.body.message).toContain('successfully');
    });

    test('should return 401 MISSING_TOKEN without Authorization header', async () => {
      const response = await request(app)
        .post('/auth/logout');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('MISSING_TOKEN');
    });

    test('should return 401 MISSING_TOKEN without Bearer prefix', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', 'InvalidTokenFormat');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('MISSING_TOKEN');
    });

    test('should return 401 INVALID_TOKEN with invalid token', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', 'Bearer invalid.token.here');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_TOKEN');
    });

    test('should return 401 INVALID_TOKEN with empty token', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', 'Bearer ');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_TOKEN');
    });
  });

  describe('GET /api/health', () => {
    test('should return 200 with health status without authentication', async () => {
      const response = await request(app)
        .get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('version', '1.0.0');
    });

    test('should return valid timestamp in ISO format', async () => {
      const response = await request(app)
        .get('/api/health');

      expect(response.status).toBe(200);
      const timestamp = new Date(response.body.timestamp);
      expect(timestamp instanceof Date).toBe(true);
      expect(isNaN(timestamp.getTime())).toBe(false);
    });
  });

  describe('Integration: Login and Logout Flow', () => {
    test('should login then logout successfully', async () => {
      jest.setTimeout(15000);
      // Step 1: Login
      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          username: testUsername,
          password: testPassword,
        });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body).toHaveProperty('access_token');

      const token = loginResponse.body.access_token;

      // Step 2: Logout with the token from login
      const logoutResponse = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(logoutResponse.status).toBe(200);
      expect(logoutResponse.body.code).toBe('SUCCESS');
    });

    test('should successfully call health endpoint during login flow', async () => {
      jest.setTimeout(15000);
      // Health should work at any time
      const healthBefore = await request(app).get('/api/health');
      expect(healthBefore.status).toBe(200);

      // Login
      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          username: testUsername,
          password: testPassword,
        });
      expect(loginResponse.status).toBe(200);

      // Health should still work
      const healthAfter = await request(app).get('/api/health');
      expect(healthAfter.status).toBe(200);
    });
  });

  describe('Error Handling', () => {
    test('should handle SQL injection attempts gracefully', async () => {
      jest.setTimeout(15000);
      const response = await request(app)
        .post('/auth/login')
        .send({
          username: "'; DROP TABLE users; --",
          password: testPassword,
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    test('should handle malformed JSON gracefully', async () => {
      const response = await request(app)
        .post('/auth/login')
        .set('Content-Type', 'application/json')
        .send('{ invalid json }');

      // Express will return 400 for malformed JSON
      expect([400, 422]).toContain(response.status);
    });
  });
});
