const jwt = require('jsonwebtoken');

// Get JWT configuration from environment
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production';
const JWT_ALGORITHM = process.env.JWT_ALGORITHM || 'HS256';

// Validate JWT_SECRET in production
if (process.env.NODE_ENV === 'production' && JWT_SECRET === 'your_jwt_secret_key_change_in_production') {
  throw new Error('JWT_SECRET must be configured for production');
}

/**
 * NOTE: This module uses a singleton pattern for JWT configuration (JWT_SECRET, JWT_ALGORITHM)
 * with module-level variables. A full refactor to class-based design could improve testability
 * and allow runtime configuration changes, but the current pattern is acceptable for a stable service.
 */

/**
 * Generate access and refresh tokens for a user
 * @param {string} userId - The user ID to encode in the token
 * @param {number} subscriptionDays - Number of days the subscription is active
 * @returns {Object} { accessToken, refreshToken, expiresAt }
 */
function generateTokens(userId, subscriptionDays) {
  // Calculate expiration time in seconds
  const expiresInSeconds = subscriptionDays * 24 * 60 * 60;

  // Generate access token
  const accessToken = jwt.sign(
    {
      userId,
      type: 'access',
    },
    JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: expiresInSeconds,
    }
  );

  // Generate refresh token (2x the access token expiration)
  const refreshToken = jwt.sign(
    {
      userId,
      type: 'refresh',
    },
    JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: expiresInSeconds * 2,
    }
  );

  // Decode access token to get the exp claim for expiresAt
  const decodedAccessToken = jwt.decode(accessToken);
  const expiresAt = new Date(decodedAccessToken.exp * 1000);

  return {
    accessToken,
    refreshToken,
    expiresAt,
  };
}

/**
 * Verify a JWT token
 * @param {string} token - The token to verify
 * @returns {Object|null} Decoded payload if valid, null if invalid
 */
function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
    return decoded;
  } catch (err) {
    // Return null for any verification error (invalid, expired, etc.)
    return null;
  }
}

/**
 * Decode a JWT token without verification
 * Useful for reading claims without validating signature/expiration
 * @param {string} token - The token to decode
 * @returns {Object|null} Decoded payload or null if invalid format
 */
function decodeToken(token) {
  try {
    return jwt.decode(token);
  } catch (err) {
    return null;
  }
}

module.exports = {
  generateTokens,
  verifyToken,
  decodeToken,
};
