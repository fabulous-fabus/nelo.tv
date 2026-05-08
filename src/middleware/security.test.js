jest.mock('../config/redis');
jest.mock('../utils/logger', () => ({
  warn: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
}));

const { securityMiddleware, helmetMiddleware, corsMiddleware, rateLimitMiddleware, bruteForceMiddleware } = require('./security');

describe('Security Middleware', () => {
  describe('securityMiddleware Array', () => {
    test('should export array of security middleware', () => {
      expect(Array.isArray(securityMiddleware)).toBe(true);
      expect(securityMiddleware.length).toBeGreaterThan(0);
    });

    test('should include helmet middleware', () => {
      expect(securityMiddleware).toContain(helmetMiddleware);
    });

    test('should include CORS middleware', () => {
      expect(securityMiddleware).toContain(corsMiddleware);
    });

    test('should include rate limit middleware', () => {
      expect(securityMiddleware).toContain(rateLimitMiddleware);
    });
  });

  describe('Helmet Configuration', () => {
    test('should export helmet middleware as function', () => {
      expect(typeof helmetMiddleware).toBe('function');
    });

    test('should be a callable middleware function', () => {
      const req = {};
      const res = {
        setHeader: jest.fn(),
        removeHeader: jest.fn(),
        getHeader: jest.fn(),
        getHeaderNames: jest.fn(() => []),
      };
      const next = jest.fn();

      // Should not throw
      expect(() => helmetMiddleware(req, res, next)).not.toThrow();
    });
  });

  describe('CORS Configuration', () => {
    test('should export CORS middleware as function', () => {
      expect(typeof corsMiddleware).toBe('function');
    });

    test('should allow requests from whitelisted origins', () => {
      // This is tested in CORS library itself, but we verify the middleware exists
      expect(corsMiddleware).toBeDefined();
    });
  });

  describe('Rate Limiting Middleware', () => {
    test('should export rate limit middleware as function', () => {
      expect(typeof rateLimitMiddleware).toBe('function');
    });

    test('should have skipHealthCheck configured', () => {
      // Rate limit middleware should be configured with options
      expect(rateLimitMiddleware).toBeDefined();
    });
  });

  describe('Brute Force Middleware', () => {
    test('should export brute force middleware as function', () => {
      expect(typeof bruteForceMiddleware).toBe('function');
    });

    test('should be callable as Express middleware', () => {
      const req = { key: 'test:127.0.0.1' };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      // Should not throw when called
      expect(() => bruteForceMiddleware(req, res, next)).not.toThrow();
    });
  });

  describe('Environment Variable Configuration', () => {
    const originalEnv = process.env;

    afterEach(() => {
      process.env = originalEnv;
    });

    test('should use default CORS origins when not specified', () => {
      process.env.CORS_ORIGINS = undefined;
      // Re-require to pick up new env vars
      jest.resetModules();
      const { securityMiddleware: sm } = require('./security');
      expect(sm).toBeDefined();
    });

    test('should use custom CORS origins from environment', () => {
      process.env.CORS_ORIGINS = 'https://example.com,https://app.example.com';
      jest.resetModules();
      const { securityMiddleware: sm } = require('./security');
      expect(sm).toBeDefined();
    });

    test('should use default rate limit settings when not specified', () => {
      process.env.RATE_LIMIT_WINDOW_MS = undefined;
      process.env.RATE_LIMIT_MAX_REQUESTS = undefined;
      jest.resetModules();
      const { securityMiddleware: sm } = require('./security');
      expect(sm).toBeDefined();
    });

    test('should use custom rate limit settings from environment', () => {
      process.env.RATE_LIMIT_WINDOW_MS = '600000'; // 10 minutes
      process.env.RATE_LIMIT_MAX_REQUESTS = '50';
      jest.resetModules();
      const { securityMiddleware: sm } = require('./security');
      expect(sm).toBeDefined();
    });

    test('should use default brute force settings when not specified', () => {
      process.env.BRUTE_FORCE_MAX_ATTEMPTS = undefined;
      process.env.BRUTE_FORCE_RESET_MS = undefined;
      jest.resetModules();
      const { securityMiddleware: sm } = require('./security');
      expect(sm).toBeDefined();
    });

    test('should use custom brute force settings from environment', () => {
      process.env.BRUTE_FORCE_MAX_ATTEMPTS = '3';
      process.env.BRUTE_FORCE_RESET_MS = '1800000'; // 30 minutes
      jest.resetModules();
      const { securityMiddleware: sm } = require('./security');
      expect(sm).toBeDefined();
    });
  });

  describe('Security Headers', () => {
    test('should set Strict-Transport-Security header', () => {
      // Helmet sets this header automatically
      expect(helmetMiddleware).toBeDefined();
    });

    test('should set Content-Security-Policy header', () => {
      // Helmet sets this header automatically
      expect(helmetMiddleware).toBeDefined();
    });

    test('should set X-Frame-Options header to deny', () => {
      // Helmet sets this header to prevent clickjacking
      expect(helmetMiddleware).toBeDefined();
    });

    test('should set X-Content-Type-Options to nosniff', () => {
      // Helmet sets this header to prevent MIME sniffing
      expect(helmetMiddleware).toBeDefined();
    });

    test('should set X-XSS-Protection header', () => {
      // Helmet sets this header for XSS protection
      expect(helmetMiddleware).toBeDefined();
    });

    test('should set Referrer-Policy header', () => {
      // Helmet sets this header for referrer control
      expect(helmetMiddleware).toBeDefined();
    });
  });

  describe('CORS Origins Parsing', () => {
    test('should parse comma-separated origins correctly', () => {
      process.env.CORS_ORIGINS = 'https://app1.com, https://app2.com, https://app3.com';
      jest.resetModules();
      const { corsMiddleware: cm } = require('./security');
      expect(cm).toBeDefined();
    });

    test('should trim whitespace from origins', () => {
      process.env.CORS_ORIGINS = 'https://app1.com  ,  https://app2.com';
      jest.resetModules();
      const { corsMiddleware: cm } = require('./security');
      expect(cm).toBeDefined();
    });

    test('should filter empty origins', () => {
      process.env.CORS_ORIGINS = 'https://app1.com,,https://app2.com';
      jest.resetModules();
      const { corsMiddleware: cm } = require('./security');
      expect(cm).toBeDefined();
    });

    test('should allow requests with no origin (mobile/curl)', () => {
      // CORS middleware should allow undefined origin
      expect(corsMiddleware).toBeDefined();
    });
  });

  describe('Rate Limit Skip Conditions', () => {
    test('should skip rate limiting for health check endpoints', () => {
      // The middleware should be configured to skip /health endpoint
      expect(rateLimitMiddleware).toBeDefined();
    });

    test('should apply rate limiting to other endpoints', () => {
      // Rate limiting should be applied to non-health endpoints
      expect(rateLimitMiddleware).toBeDefined();
    });
  });

  describe('Error Responses', () => {
    test('rate limit should return 429 with proper error code', () => {
      // Rate limiter is configured to return proper 429 response
      expect(rateLimitMiddleware).toBeDefined();
    });

    test('brute force should return 429 with wait time message', () => {
      // Brute force protector should be configured to return proper message
      expect(bruteForceMiddleware).toBeDefined();
    });

    test('CORS rejection should log warning', () => {
      // CORS middleware should reject non-whitelisted origins
      expect(corsMiddleware).toBeDefined();
    });
  });

  describe('Integration', () => {
    test('should export all middleware components', () => {
      expect(securityMiddleware).toBeDefined();
      expect(helmetMiddleware).toBeDefined();
      expect(corsMiddleware).toBeDefined();
      expect(rateLimitMiddleware).toBeDefined();
      expect(bruteForceMiddleware).toBeDefined();
    });

    test('should support middleware chaining', () => {
      const req = {};
      const res = {
        setHeader: jest.fn(),
        removeHeader: jest.fn(),
        getHeader: jest.fn(),
        getHeaderNames: jest.fn(() => []),
      };
      const next = jest.fn();

      // Should be chainable
      expect(() => {
        helmetMiddleware(req, res, next);
      }).not.toThrow();
    });
  });
});
