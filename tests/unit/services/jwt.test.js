const { generateTokens, verifyToken, decodeToken } = require('../../../src/services/jwt');

describe('JwtService', () => {
  describe('generateTokens', () => {
    it('should return object with accessToken, refreshToken, and expiresAt', () => {
      const userId = 'user123';
      const subscriptionDays = 30;

      const result = generateTokens(userId, subscriptionDays);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresAt');
      expect(typeof result.accessToken).toBe('string');
      expect(typeof result.refreshToken).toBe('string');
      expect(result.expiresAt instanceof Date).toBe(true);
    });

    it('should generate valid JWT tokens', () => {
      const userId = 'user456';
      const subscriptionDays = 7;

      const result = generateTokens(userId, subscriptionDays);

      const accessDecoded = decodeToken(result.accessToken);
      const refreshDecoded = decodeToken(result.refreshToken);

      expect(accessDecoded.userId).toBe(userId);
      expect(accessDecoded.type).toBe('access');
      expect(refreshDecoded.userId).toBe(userId);
      expect(refreshDecoded.type).toBe('refresh');
    });

    it('should set expiration based on subscriptionDays', () => {
      const userId = 'user789';
      const subscriptionDays = 30;

      const result = generateTokens(userId, subscriptionDays);
      const now = Date.now();

      const decoded = decodeToken(result.accessToken);
      const expectedExpireTime = decoded.exp * 1000;
      const expectedDuration = subscriptionDays * 24 * 60 * 60 * 1000;

      const actualDuration = expectedExpireTime - now;

      expect(actualDuration).toBeGreaterThan(expectedDuration - 1000);
      expect(actualDuration).toBeLessThan(expectedDuration + 1000);
    });

    it('should set refreshToken expiration to 2x accessToken duration', () => {
      const userId = 'user-refresh-test';
      const subscriptionDays = 15;

      const result = generateTokens(userId, subscriptionDays);

      const accessDecoded = decodeToken(result.accessToken);
      const refreshDecoded = decodeToken(result.refreshToken);

      const accessDuration = accessDecoded.exp - accessDecoded.iat;
      const refreshDuration = refreshDecoded.exp - refreshDecoded.iat;

      expect(refreshDuration).toBeCloseTo(accessDuration * 2, -1);
    });

    it('should generate different tokens for different invocations', (done) => {
      const userId = 'user-diff-test';
      const subscriptionDays = 10;

      const result1 = generateTokens(userId, subscriptionDays);

      // Wait 1+ seconds to ensure different iat timestamp (JWT uses seconds)
      setTimeout(() => {
        const result2 = generateTokens(userId, subscriptionDays);

        expect(result1.accessToken).not.toBe(result2.accessToken);
        expect(result1.refreshToken).not.toBe(result2.refreshToken);
        done();
      }, 1100);
    });

    it('should handle various subscription durations', () => {
      const durations = [1, 7, 30, 90, 180, 365];

      durations.forEach(days => {
        const result = generateTokens('test-user', days);
        expect(result.accessToken).toBeTruthy();
        expect(result.refreshToken).toBeTruthy();
        expect(result.expiresAt).toBeInstanceOf(Date);
      });
    });
  });

  describe('verifyToken', () => {
    it('should verify valid access token', () => {
      const userId = 'valid-user';
      const subscriptionDays = 30;

      const { accessToken } = generateTokens(userId, subscriptionDays);
      const verified = verifyToken(accessToken);

      expect(verified).not.toBeNull();
      expect(verified.userId).toBe(userId);
      expect(verified.type).toBe('access');
    });

    it('should verify valid refresh token', () => {
      const userId = 'refresh-user';
      const subscriptionDays = 30;

      const { refreshToken } = generateTokens(userId, subscriptionDays);
      const verified = verifyToken(refreshToken);

      expect(verified).not.toBeNull();
      expect(verified.userId).toBe(userId);
      expect(verified.type).toBe('refresh');
    });

    it('should return null for invalid token format', () => {
      const result = verifyToken('invalid.token.format');
      expect(result).toBeNull();
    });

    it('should return null for malformed JWT', () => {
      const result = verifyToken('not-a-jwt');
      expect(result).toBeNull();
    });

    it('should return null for corrupted token', () => {
      const userId = 'corrupted-test';
      const subscriptionDays = 30;

      const { accessToken } = generateTokens(userId, subscriptionDays);
      const parts = accessToken.split('.');

      if (parts.length === 3) {
        const corruptedPayload = parts[0] + '.' + Buffer.from('corrupted').toString('base64') + '.' + parts[2];
        const result = verifyToken(corruptedPayload);
        expect(result).toBeNull();
      }
    });

    it('should return null for expired token', (done) => {
      // This test requires mocking time or using a test with very short expiration
      // We'll create a token with extremely short expiration
      const jwt = require('jsonwebtoken');
      const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production';

      const expiredToken = jwt.sign(
        { userId: 'expired-user', type: 'access' },
        JWT_SECRET,
        { expiresIn: '1ms', algorithm: 'HS256' }
      );

      setTimeout(() => {
        const result = verifyToken(expiredToken);
        expect(result).toBeNull();
        done();
      }, 10);
    });

    it('should return null for tampered token signature', () => {
      const userId = 'tampered-test';
      const subscriptionDays = 30;

      const { accessToken } = generateTokens(userId, subscriptionDays);
      const parts = accessToken.split('.');

      if (parts.length === 3) {
        const tamperedToken = parts[0] + '.' + parts[1] + '.' + 'invalidsignature';
        const result = verifyToken(tamperedToken);
        expect(result).toBeNull();
      }
    });
  });

  describe('decodeToken', () => {
    it('should decode token payload without verification', () => {
      const userId = 'decode-test';
      const subscriptionDays = 30;

      const { accessToken } = generateTokens(userId, subscriptionDays);
      const decoded = decodeToken(accessToken);

      expect(decoded).not.toBeNull();
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('access');
      expect(decoded.exp).toBeTruthy();
      expect(decoded.iat).toBeTruthy();
    });

    it('should return null for invalid token format', () => {
      const result = decodeToken('not-a-jwt');
      expect(result).toBeNull();
    });

    it('should decode even expired tokens', (done) => {
      const jwt = require('jsonwebtoken');
      const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production';

      const expiredToken = jwt.sign(
        { userId: 'expired-decode-test', type: 'access' },
        JWT_SECRET,
        { expiresIn: '1ms', algorithm: 'HS256' }
      );

      setTimeout(() => {
        const decoded = decodeToken(expiredToken);
        expect(decoded).not.toBeNull();
        expect(decoded.userId).toBe('expired-decode-test');
        done();
      }, 10);
    });
  });

  describe('token structure and claims', () => {
    it('should include standard JWT claims', () => {
      const userId = 'claims-test';
      const subscriptionDays = 7;

      const { accessToken } = generateTokens(userId, subscriptionDays);
      const decoded = decodeToken(accessToken);

      expect(decoded.iat).toBeTruthy();
      expect(decoded.exp).toBeTruthy();
      expect(typeof decoded.iat).toBe('number');
      expect(typeof decoded.exp).toBe('number');
      expect(decoded.exp).toBeGreaterThan(decoded.iat);
    });

    it('should have correct HS256 algorithm in header', () => {
      const userId = 'algo-test';
      const subscriptionDays = 30;

      const { accessToken } = generateTokens(userId, subscriptionDays);
      const parts = accessToken.split('.');

      const header = JSON.parse(Buffer.from(parts[0], 'base64').toString());
      expect(header.alg).toBe('HS256');
      expect(header.typ).toBe('JWT');
    });
  });
});
