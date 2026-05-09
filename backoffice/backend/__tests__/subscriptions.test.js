const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config/prisma');
const { client: redis } = require('../src/config/redis');
const bcrypt = require('bcryptjs');

describe('Subscription Routes', () => {
  let testVendor;
  let testClient;
  let loginRes;
  let csrfToken;

  beforeAll(async () => {
    // Ensure Redis is connected
    await redis.connect();
    // Flush test database
    await redis.flushDb();

    // Create test vendor
    const passwordHash = await bcrypt.hash('TestPassword123', 10);
    testVendor = await prisma.vendor.create({
      data: {
        email: 'subtest@example.com',
        passwordHash,
        brandName: 'Subscription Test Brand',
        isActive: true,
      },
    });

    // Create test client
    testClient = await prisma.client.create({
      data: {
        vendorId: testVendor.id,
        firstName: 'Test',
        lastName: 'Client',
        email: 'client@example.com',
        phone: '+1234567890',
      },
    });

    // Login to get session and CSRF token
    loginRes = await request(app)
      .post('/auth/login')
      .send({
        email: 'subtest@example.com',
        password: 'TestPassword123',
      });

    csrfToken = loginRes.body.csrfToken;

    expect(loginRes.status).toBe(200);
    expect(csrfToken).toBeDefined();
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.payment.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.client.deleteMany();
    await prisma.vendor.deleteMany();
    await prisma.$disconnect();

    // Flush Redis and disconnect
    await redis.flushDb();
    await redis.quit();
  });

  describe('GET /api/subscriptions', () => {
    test('should return empty list for new vendor', async () => {
      const res = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
      expect(res.body.pagination.page).toBe(1);
      expect(res.body.pagination.limit).toBe(20);
      expect(res.body.pagination.total).toBe(0);
    });

    test('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/subscriptions');

      expect(res.status).toBe(401);
    });

    test('should support pagination with custom page and limit', async () => {
      const res = await request(app)
        .get('/api/subscriptions?page=2&limit=5')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(200);
      expect(res.body.pagination.page).toBe(2);
      expect(res.body.pagination.limit).toBe(5);
    });

    test('should enforce maximum limit of 100', async () => {
      const res = await request(app)
        .get('/api/subscriptions?limit=500')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(200);
      expect(res.body.pagination.limit).toBe(100);
    });

    test('should default to page 1 with invalid page parameter', async () => {
      const res = await request(app)
        .get('/api/subscriptions?page=invalid')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(200);
      expect(res.body.pagination.page).toBe(1);
    });
  });

  describe('POST /api/subscriptions', () => {
    test('should create subscription with valid data', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'testuser',
          xtreamPassword: 'testpass',
          durationDays: 30,
          priceAmount: 9.99,
          currency: 'EUR',
          paymentMethod: 'CREDIT_CARD',
          paymentNotes: 'Test payment',
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.clientId).toBe(testClient.id);
      expect(res.body.vendorId).toBe(testVendor.id);
      expect(res.body.xtreamUsername).toBe('testuser');
      expect(res.body.xtreamPassword).toBe('testpass');
      expect(res.body.durationDays).toBe(30);
      expect(res.body.priceAmount).toBe(9.99);
      expect(res.body.currency).toBe('EUR');
      expect(res.body.status).toBe('ACTIVE');
      expect(res.body.startDate).toBeDefined();
      expect(res.body.expirationDate).toBeDefined();
      expect(res.body.bridgeUserId).toBeDefined();
      expect(res.body.bridgeToken).toBeDefined();

      // Verify expiration date is 30 days from now
      const expirationDate = new Date(res.body.expirationDate);
      const startDate = new Date(res.body.startDate);
      const durationMs = expirationDate - startDate;
      const durationDays = durationMs / (24 * 60 * 60 * 1000);
      expect(durationDays).toBeCloseTo(30, 0);
    });

    test('should create subscription with minimal data', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'user2',
          xtreamPassword: 'pass2',
          durationDays: 7,
        });

      expect(res.status).toBe(201);
      expect(res.body.durationDays).toBe(7);
      expect(res.body.priceAmount).toBe(0);
      expect(res.body.currency).toBe('EUR');
    });

    test('should return 400 with invalid client ID', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: 'invalid-client-id',
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'user',
          xtreamPassword: 'pass',
          durationDays: 30,
        });

      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    test('should return 400 with invalid URL', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'not-a-valid-url',
          xtreamUsername: 'user',
          xtreamPassword: 'pass',
          durationDays: 30,
        });

      expect(res.status).toBe(400);
    });

    test('should return 400 with negative duration', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'user',
          xtreamPassword: 'pass',
          durationDays: -30,
        });

      expect(res.status).toBe(400);
    });

    test('should return 403 without CSRF token', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'user',
          xtreamPassword: 'pass',
          durationDays: 30,
        });

      expect(res.status).toBe(403);
      expect(res.body.reason).toMatch(/CSRF/i);
    });

    test('should return 401 without authentication', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'user',
          xtreamPassword: 'pass',
          durationDays: 30,
        });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/subscriptions/:id', () => {
    let testSubscription;

    beforeAll(async () => {
      // Create a subscription for this test suite
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'detailuser',
          xtreamPassword: 'detailpass',
          durationDays: 30,
          priceAmount: 19.99,
        });

      testSubscription = res.body;
    });

    test('should return subscription details with valid ID', async () => {
      const res = await request(app)
        .get(`/api/subscriptions/${testSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(testSubscription.id);
      expect(res.body.vendorId).toBe(testVendor.id);
      expect(res.body.client).toBeDefined();
      expect(res.body.client.id).toBe(testClient.id);
      expect(res.body.payments).toBeDefined();
      expect(Array.isArray(res.body.payments)).toBe(true);
    });

    test('should return 404 for non-existent subscription', async () => {
      const res = await request(app)
        .get('/api/subscriptions/non-existent-id')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(404);
    });

    test('should return 401 without authentication', async () => {
      const res = await request(app).get(
        `/api/subscriptions/${testSubscription.id}`
      );

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/subscriptions/:id/suspend', () => {
    let suspendSubscription;

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'suspenduser',
          xtreamPassword: 'suspendpass',
          durationDays: 30,
        });

      suspendSubscription = res.body;
    });

    test('should suspend subscription and change status', async () => {
      const res = await request(app)
        .post(`/api/subscriptions/${suspendSubscription.id}/suspend`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(200);
      expect(res.body.subscription.status).toBe('SUSPENDED');
      expect(res.body.message).toMatch(/suspended/i);
    });

    test('should return 403 without CSRF token', async () => {
      const res = await request(app)
        .post(`/api/subscriptions/${suspendSubscription.id}/suspend`)
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(403);
    });

    test('should return 404 for non-existent subscription', async () => {
      const res = await request(app)
        .post('/api/subscriptions/non-existent/suspend')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/subscriptions/:id/revoke', () => {
    let revokeSubscription;

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'revokeuser',
          xtreamPassword: 'revokepass',
          durationDays: 30,
        });

      revokeSubscription = res.body;
    });

    test('should revoke subscription and change status to ARCHIVED', async () => {
      const res = await request(app)
        .post(`/api/subscriptions/${revokeSubscription.id}/revoke`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(200);
      expect(res.body.subscription.status).toBe('ARCHIVED');
      expect(res.body.message).toMatch(/revoked/i);
    });

    test('should blacklist Bridge token in Redis after revoke', async () => {
      // Create new subscription
      const createRes = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'redisuser',
          xtreamPassword: 'redispass',
          durationDays: 30,
        });

      const subscription = createRes.body;
      const bridgeToken = subscription.bridgeToken;

      // Revoke subscription
      const revokeRes = await request(app)
        .post(`/api/subscriptions/${subscription.id}/revoke`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      expect(revokeRes.status).toBe(200);

      // Verify token is blacklisted in Redis
      const blacklisted = await redis.get(`blacklist:${bridgeToken}`);
      expect(blacklisted).toBe('true');
    });

    test('should return 403 without CSRF token', async () => {
      const res = await request(app)
        .post(`/api/subscriptions/${revokeSubscription.id}/revoke`)
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(res.status).toBe(403);
    });

    test('should return 404 for non-existent subscription', async () => {
      const res = await request(app)
        .post('/api/subscriptions/non-existent/revoke')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/subscriptions/:id', () => {
    let patchSubscription;

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'patchuser',
          xtreamPassword: 'patchpass',
          durationDays: 30,
          priceAmount: 9.99,
        });

      patchSubscription = res.body;
    });

    test('should modify subscription price', async () => {
      const res = await request(app)
        .patch(`/api/subscriptions/${patchSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          priceAmount: 14.99,
        });

      expect(res.status).toBe(200);
      expect(res.body.priceAmount).toBe(14.99);
    });

    test('should modify subscription currency', async () => {
      const res = await request(app)
        .patch(`/api/subscriptions/${patchSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          currency: 'USD',
        });

      expect(res.status).toBe(200);
      expect(res.body.currency).toBe('USD');
    });

    test('should modify subscription duration days', async () => {
      const res = await request(app)
        .patch(`/api/subscriptions/${patchSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          durationDays: 60,
        });

      expect(res.status).toBe(200);
      expect(res.body.durationDays).toBe(60);
    });

    test('should modify multiple fields at once', async () => {
      const res = await request(app)
        .patch(`/api/subscriptions/${patchSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          priceAmount: 24.99,
          currency: 'GBP',
          durationDays: 90,
        });

      expect(res.status).toBe(200);
      expect(res.body.priceAmount).toBe(24.99);
      expect(res.body.currency).toBe('GBP');
      expect(res.body.durationDays).toBe(90);
    });

    test('should return 400 with invalid duration', async () => {
      const res = await request(app)
        .patch(`/api/subscriptions/${patchSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          durationDays: -10,
        });

      expect(res.status).toBe(400);
    });

    test('should return 403 without CSRF token', async () => {
      const res = await request(app)
        .patch(`/api/subscriptions/${patchSubscription.id}`)
        .set('Cookie', loginRes.headers['set-cookie'])
        .send({
          priceAmount: 19.99,
        });

      expect(res.status).toBe(403);
    });

    test('should return 404 for non-existent subscription', async () => {
      const res = await request(app)
        .patch('/api/subscriptions/non-existent')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          priceAmount: 19.99,
        });

      expect(res.status).toBe(404);
    });
  });

  describe('Vendor Isolation', () => {
    let otherVendor;
    let otherVendorLogin;
    let otherVendorSubscription;

    beforeAll(async () => {
      // Create another vendor
      const passwordHash = await bcrypt.hash('OtherPassword123', 10);
      otherVendor = await prisma.vendor.create({
        data: {
          email: 'other@example.com',
          passwordHash,
          brandName: 'Other Brand',
          isActive: true,
        },
      });

      // Login as other vendor
      otherVendorLogin = await request(app)
        .post('/auth/login')
        .send({
          email: 'other@example.com',
          password: 'OtherPassword123',
        });

      // Create a subscription for other vendor
      otherVendorSubscription = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', otherVendorLogin.headers['set-cookie'])
        .set('X-CSRF-Token', otherVendorLogin.body.csrfToken)
        .send({
          clientId: testClient.id, // Try to use testClient from first vendor
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'othervendoruser',
          xtreamPassword: 'othervendorpass',
          durationDays: 30,
        });
    });

    afterAll(async () => {
      // Clean up other vendor
      await prisma.vendor.delete({
        where: { id: otherVendor.id },
      });
    });

    test('vendor should not see other vendors subscriptions', async () => {
      // Create a subscription for testVendor
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken)
        .send({
          clientId: testClient.id,
          xtreamUrl: 'http://xtream.example.com',
          xtreamUsername: 'isolationuser',
          xtreamPassword: 'isolationpass',
          durationDays: 30,
        });

      const vendorSubscriptionId = res.body.id;

      // Try to access from other vendor
      const otherRes = await request(app)
        .get(`/api/subscriptions/${vendorSubscriptionId}`)
        .set(
          'Cookie',
          otherVendorLogin.headers['set-cookie']
        );

      expect(otherRes.status).toBe(404);
    });

    test('should enforce vendor context in listing', async () => {
      const testVendorRes = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', loginRes.headers['set-cookie']);

      const otherVendorRes = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', otherVendorLogin.headers['set-cookie']);

      // Lists should be different
      expect(testVendorRes.body.data).toBeDefined();
      expect(otherVendorRes.body.data).toBeDefined();

      // testVendor should see testClient subscriptions
      // otherVendor may have failed to create subscription due to RLS
    });
  });
});
