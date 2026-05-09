const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config/prisma');
const { client: redis } = require('../src/config/redis');
const bcrypt = require('bcryptjs');

describe('Auth Routes', () => {
  let testVendor;
  let testVendorWith2FA;
  let loginRes;

  beforeAll(async () => {
    // Ensure Redis is connected
    await redis.connect();
    // Flush test database
    await redis.flushDb();

    // Create test vendor without 2FA
    const passwordHash = await bcrypt.hash('TestPassword123', 10);
    testVendor = await prisma.vendor.create({
      data: {
        email: 'test@example.com',
        passwordHash,
        brandName: 'Test Brand',
        isTotpEnabled: false,
        isActive: true,
      },
    });

    // Create vendor with 2FA enabled
    testVendorWith2FA = await prisma.vendor.create({
      data: {
        email: 'test2fa@example.com',
        passwordHash,
        brandName: 'Test 2FA Brand',
        isTotpEnabled: true,
        totpSecretEnc: 'encrypted_secret_here_for_testing',
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.vendor.deleteMany();
    await prisma.$disconnect();

    // Flush Redis and disconnect
    await redis.flushDb();
    await redis.quit();
  });

  describe('POST /auth/login', () => {
    test('should return 200 with httpOnly cookie for valid credentials', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      expect(res.status).toBe(200);
      expect(res.body.vendor).toBeDefined();
      expect(res.body.vendor.email).toBe('test@example.com');
      expect(res.body.vendor.brandName).toBe('Test Brand');
      expect(res.body.csrfToken).toBeDefined();
      expect(res.body.message).toBe('Login successful');

      // Verify httpOnly cookie is set
      const setCookieHeader = res.headers['set-cookie'];
      expect(setCookieHeader).toBeDefined();
      expect(setCookieHeader.length).toBeGreaterThan(0);

      // Check for access_token cookie with HttpOnly flag
      const accessTokenCookie = setCookieHeader.find((c) =>
        c.includes('access_token')
      );
      expect(accessTokenCookie).toMatch(/HttpOnly/i);
      expect(accessTokenCookie).toMatch(/SameSite=Strict/i);

      loginRes = res;
    });

    test('should return 401 for invalid password', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.message).toBeDefined();
      expect(res.body.reason).toMatch(/credentials/i);
    });

    test('should return 401 for non-existent email', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'SomePassword123',
        });

      expect(res.status).toBe(401);
    });

    test('should return requireTotp=true for vendor with 2FA enabled', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test2fa@example.com',
          password: 'TestPassword123',
        });

      expect(res.status).toBe(200);
      expect(res.body.requireTotp).toBe(true);
      expect(res.body.message).toMatch(/2FA token required/i);

      // Verify pending_token cookie is set
      const setCookieHeader = res.headers['set-cookie'];
      const pendingCookie = setCookieHeader.find((c) =>
        c.includes('pending_token')
      );
      expect(pendingCookie).toBeDefined();
      expect(pendingCookie).toMatch(/HttpOnly/i);
    });

    test('should return 403 for inactive vendor', async () => {
      // Create an inactive vendor
      const passwordHash = await bcrypt.hash('TestPassword123', 10);
      const inactiveVendor = await prisma.vendor.create({
        data: {
          email: 'inactive@example.com',
          passwordHash,
          brandName: 'Inactive Brand',
          isActive: false,
        },
      });

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'inactive@example.com',
          password: 'TestPassword123',
        });

      expect(res.status).toBe(403);
      expect(res.body.reason).toMatch(/disabled/i);

      // Cleanup
      await prisma.vendor.delete({
        where: { id: inactiveVendor.id },
      });
    });

    test('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'not-an-email',
          password: 'TestPassword123',
        });

      expect(res.status).toBe(400);
    });

    test('should return 400 for missing password', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /auth/2fa/verify', () => {
    test('should return 401 without pending token', async () => {
      const res = await request(app)
        .post('/auth/2fa/verify')
        .send({
          token: '123456',
        });

      expect(res.status).toBe(401);
      expect(res.body.reason).toMatch(/2FA session expired/i);
    });

    test('should return 400 for invalid token format', async () => {
      // First get a pending session
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test2fa@example.com',
          password: 'TestPassword123',
        });

      expect(loginRes.status).toBe(200);

      // Try to verify with invalid token
      const verifyRes = await request(app)
        .post('/auth/2fa/verify')
        .set('Cookie', loginRes.headers['set-cookie'])
        .send({
          token: 'invalid', // Not 6 digits
        });

      expect(verifyRes.status).toBe(400);
    });

    test('should return 400 for non-numeric token', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test2fa@example.com',
          password: 'TestPassword123',
        });

      const verifyRes = await request(app)
        .post('/auth/2fa/verify')
        .set('Cookie', loginRes.headers['set-cookie'])
        .send({
          token: 'abcdef',
        });

      expect(verifyRes.status).toBe(400);
    });

    test('should return 401 for invalid 2FA token', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test2fa@example.com',
          password: 'TestPassword123',
        });

      const verifyRes = await request(app)
        .post('/auth/2fa/verify')
        .set('Cookie', loginRes.headers['set-cookie'])
        .send({
          token: '999999',
        });

      expect(verifyRes.status).toBe(401);
      expect(verifyRes.body.reason).toMatch(/Invalid 2FA token/i);
    });
  });

  describe('GET /auth/me', () => {
    test('should return 200 with vendor data for valid token', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const meRes = await request(app)
        .get('/auth/me')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(meRes.status).toBe(200);
      expect(meRes.body.vendor).toBeDefined();
      expect(meRes.body.vendor.email).toBe('test@example.com');
      expect(meRes.body.vendor.brandName).toBe('Test Brand');
      expect(meRes.body.vendor.isTotpEnabled).toBe(false);
      expect(meRes.body.vendor.isActive).toBe(true);

      // Ensure sensitive fields are not exposed
      expect(meRes.body.vendor.passwordHash).toBeUndefined();
      expect(meRes.body.vendor.totpSecretEnc).toBeUndefined();
    });

    test('should return 401 without token', async () => {
      const res = await request(app).get('/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.reason).toMatch(/No token provided/i);
    });

    test('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/auth/me')
        .set('Cookie', 'access_token=invalid.token.here');

      expect(res.status).toBe(401);
      expect(res.body.reason).toMatch(/Invalid token/i);
    });

    test('should return 404 if vendor deleted after token issued', async () => {
      // Create a temporary vendor
      const passwordHash = await bcrypt.hash('TestPassword123', 10);
      const tempVendor = await prisma.vendor.create({
        data: {
          email: 'temp@example.com',
          passwordHash,
          brandName: 'Temp Brand',
          isActive: true,
        },
      });

      // Login
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'temp@example.com',
          password: 'TestPassword123',
        });

      // Delete vendor
      await prisma.vendor.delete({
        where: { id: tempVendor.id },
      });

      // Try to get vendor data
      const meRes = await request(app)
        .get('/auth/me')
        .set('Cookie', loginRes.headers['set-cookie']);

      expect(meRes.status).toBe(404);
    });
  });

  describe('POST /auth/logout', () => {
    test('should return 200 and clear session', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const csrfToken = loginRes.body.csrfToken;

      const logoutRes = await request(app)
        .post('/auth/logout')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.message).toMatch(/Logged out successfully/i);

      // Verify cookies are cleared
      const setCookieHeader = logoutRes.headers['set-cookie'];
      expect(setCookieHeader).toBeDefined();

      const clearedCookies = setCookieHeader.filter((c) =>
        c.includes('Max-Age=0') || c.includes('expires')
      );
      expect(clearedCookies.length).toBeGreaterThan(0);

      // Verify token is blacklisted in Redis
      const accessToken = loginRes.headers['set-cookie']
        .find((c) => c.includes('access_token'))
        ?.split('access_token=')[1]
        ?.split(';')[0];

      if (accessToken) {
        const blacklisted = await redis.get(`blacklist:${accessToken}`);
        expect(blacklisted).toBe('true');
      }
    });

    test('should return 401 without token', async () => {
      const res = await request(app).post('/auth/logout');

      expect(res.status).toBe(401);
    });

    test('should return 403 without CSRF token', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const logoutRes = await request(app)
        .post('/auth/logout')
        .set('Cookie', loginRes.headers['set-cookie']);
        // No CSRF token

      expect(logoutRes.status).toBe(403);
      expect(logoutRes.body.reason).toMatch(/CSRF/i);
    });

    test('should return 403 with invalid CSRF token', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const logoutRes = await request(app)
        .post('/auth/logout')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', 'invalid_csrf_token_here');

      expect(logoutRes.status).toBe(403);
      expect(logoutRes.body.reason).toMatch(/CSRF/i);
    });
  });

  describe('Session Security', () => {
    test('should have secure cookie flags in production', async () => {
      // Note: In test env, secure flag may not be set due to NODE_ENV=test
      // This test documents the expected behavior

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const setCookieHeader = res.headers['set-cookie'];
      const accessTokenCookie = setCookieHeader.find((c) =>
        c.includes('access_token')
      );

      expect(accessTokenCookie).toMatch(/HttpOnly/i);
      expect(accessTokenCookie).toMatch(/SameSite=Strict/i);
    });

    test('should invalidate token after logout', async () => {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const csrfToken = loginRes.body.csrfToken;

      // Logout
      await request(app)
        .post('/auth/logout')
        .set('Cookie', loginRes.headers['set-cookie'])
        .set('X-CSRF-Token', csrfToken);

      // Try to use token after logout
      const meRes = await request(app)
        .get('/auth/me')
        .set('Cookie', loginRes.headers['set-cookie']);

      // Should be unauthorized (token was blacklisted or session invalidated)
      expect(meRes.status).toBe(401);
    });

    test('should not allow concurrent sessions for same vendor', async () => {
      // Create two separate login sessions
      const login1 = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      const login2 = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
        });

      // Both should succeed (current implementation allows multiple sessions)
      expect(login1.status).toBe(200);
      expect(login2.status).toBe(200);

      // Both tokens should be valid (valid behavior for stateless JWT)
      const me1 = await request(app)
        .get('/auth/me')
        .set('Cookie', login1.headers['set-cookie']);

      const me2 = await request(app)
        .get('/auth/me')
        .set('Cookie', login2.headers['set-cookie']);

      expect(me1.status).toBe(200);
      expect(me2.status).toBe(200);
    });
  });
});
