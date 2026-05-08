const jwt = require('jsonwebtoken');
const { generateTokens, verifyToken, decodeToken } = require('./jwt');

describe('JWT Service', () => {
  const userId = 'test-user-123';
  const subscriptionDays = 30;

  describe('generateTokens', () => {
    test('should generate both access and refresh tokens', () => {
      const result = generateTokens(userId, subscriptionDays);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresAt');

      expect(typeof result.accessToken).toBe('string');
      expect(typeof result.refreshToken).toBe('string');
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    test('should encode userId in tokens', () => {
      const result = generateTokens(userId, subscriptionDays);

      const decodedAccess = jwt.decode(result.accessToken);
      const decodedRefresh = jwt.decode(result.refreshToken);

      expect(decodedAccess.userId).toBe(userId);
      expect(decodedRefresh.userId).toBe(userId);
    });

    test('should set correct token types', () => {
      const result = generateTokens(userId, subscriptionDays);

      const decodedAccess = jwt.decode(result.accessToken);
      const decodedRefresh = jwt.decode(result.refreshToken);

      expect(decodedAccess.type).toBe('access');
      expect(decodedRefresh.type).toBe('refresh');
    });

    test('should set correct expiration times', () => {
      const result = generateTokens(userId, subscriptionDays);

      const decodedAccess = jwt.decode(result.accessToken);
      const decodedRefresh = jwt.decode(result.refreshToken);

      // Both should have exp claims
      expect(decodedAccess.exp).toBeDefined();
      expect(decodedRefresh.exp).toBeDefined();

      // Refresh token expiration should be approximately 2x access token
      const accessExpDiff = decodedAccess.exp - (Date.now() / 1000);
      const refreshExpDiff = decodedRefresh.exp - (Date.now() / 1000);

      // Allow 5 seconds tolerance for execution time
      expect(Math.abs(refreshExpDiff - accessExpDiff * 2)).toBeLessThan(5);
    });

    test('should return expiresAt as Date object matching access token exp', () => {
      const result = generateTokens(userId, subscriptionDays);

      const decodedAccess = jwt.decode(result.accessToken);
      const expectedExpiresAt = new Date(decodedAccess.exp * 1000);

      expect(result.expiresAt.getTime()).toBe(expectedExpiresAt.getTime());
    });

    test('should calculate expiration based on subscription days', () => {
      const result = generateTokens(userId, 7);

      const decodedAccess = jwt.decode(result.accessToken);
      const iat = decodedAccess.iat;
      const exp = decodedAccess.exp;

      const expirationSeconds = exp - iat;
      const expectedSeconds = 7 * 24 * 60 * 60;

      expect(expirationSeconds).toBe(expectedSeconds);
    });
  });

  describe('verifyToken', () => {
    test('should verify a valid token', () => {
      const { accessToken } = generateTokens(userId, subscriptionDays);

      const decoded = verifyToken(accessToken);

      expect(decoded).not.toBeNull();
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('access');
    });

    test('should return null for invalid token', () => {
      const invalidToken = 'invalid.token.here';

      const result = verifyToken(invalidToken);

      expect(result).toBeNull();
    });

    test('should return null for malformed token', () => {
      const malformedToken = 'not-a-jwt-token';

      const result = verifyToken(malformedToken);

      expect(result).toBeNull();
    });

    test('should return null for expired token', () => {
      // Create a token that expires immediately
      const expiredToken = jwt.sign(
        { userId, type: 'access' },
        process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production',
        { expiresIn: -1 }
      );

      const result = verifyToken(expiredToken);

      expect(result).toBeNull();
    });

    test('should handle empty token gracefully', () => {
      const result = verifyToken('');

      expect(result).toBeNull();
    });

    test('should verify refresh token', () => {
      const { refreshToken } = generateTokens(userId, subscriptionDays);

      const decoded = verifyToken(refreshToken);

      expect(decoded).not.toBeNull();
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('refresh');
    });
  });

  describe('decodeToken', () => {
    test('should decode a valid token without verification', () => {
      const { accessToken } = generateTokens(userId, subscriptionDays);

      const decoded = decodeToken(accessToken);

      expect(decoded).not.toBeNull();
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('access');
    });

    test('should decode even an expired token', () => {
      const expiredToken = jwt.sign(
        { userId, type: 'access' },
        process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production',
        { expiresIn: -1 }
      );

      const decoded = decodeToken(expiredToken);

      expect(decoded).not.toBeNull();
      expect(decoded.userId).toBe(userId);
    });

    test('should return null for invalid token', () => {
      const result = decodeToken('invalid.token');

      expect(result).toBeNull();
    });

    test('should return null for malformed input', () => {
      const result = decodeToken('not-a-token');

      expect(result).toBeNull();
    });

    test('should read all token claims', () => {
      const { accessToken } = generateTokens(userId, subscriptionDays);

      const decoded = decodeToken(accessToken);

      expect(decoded.userId).toBeDefined();
      expect(decoded.type).toBeDefined();
      expect(decoded.iat).toBeDefined();
      expect(decoded.exp).toBeDefined();
    });
  });

  describe('Integration tests', () => {
    test('should generate, verify, and decode tokens in sequence', () => {
      const { accessToken, refreshToken, expiresAt } = generateTokens(
        userId,
        subscriptionDays
      );

      // Verify both tokens
      const verifiedAccess = verifyToken(accessToken);
      const verifiedRefresh = verifyToken(refreshToken);

      expect(verifiedAccess).not.toBeNull();
      expect(verifiedRefresh).not.toBeNull();

      // Decode both tokens
      const decodedAccess = decodeToken(accessToken);
      const decodedRefresh = decodeToken(refreshToken);

      expect(decodedAccess.userId).toBe(userId);
      expect(decodedRefresh.userId).toBe(userId);

      // Check expiration
      expect(expiresAt).toBeInstanceOf(Date);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    test('should handle multiple users independently', () => {
      const user1 = 'user-1';
      const user2 = 'user-2';

      const tokens1 = generateTokens(user1, 30);
      const tokens2 = generateTokens(user2, 30);

      const decoded1 = verifyToken(tokens1.accessToken);
      const decoded2 = verifyToken(tokens2.accessToken);

      expect(decoded1.userId).toBe(user1);
      expect(decoded2.userId).toBe(user2);
      expect(decoded1.userId).not.toBe(decoded2.userId);
    });
  });
});
