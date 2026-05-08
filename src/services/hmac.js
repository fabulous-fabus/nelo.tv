const crypto = require('crypto');

// Get JWT secret from environment (same as jwt.js)
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production';

/**
 * HmacService - Generate and verify HMAC-signed URLs for secure stream access
 * Used for Xtream Codes proxy service to create time-limited, signature-verified URLs
 */
const HmacService = {
  /**
   * Generate a signed URL with HMAC-SHA256 signature
   * @param {string} baseUrl - Base URL to sign (e.g., http://example.com/stream)
   * @param {string|number} channelId - Channel identifier
   * @param {string|number} userId - User identifier
   * @param {number} expiresIn - Expiration time in seconds (default: 14400 = 4 hours)
   * @returns {string} Signed URL with query parameters
   */
  generateSignedUrl(baseUrl, channelId, userId, expiresIn = 14400) {
    if (!baseUrl || !channelId || !userId) {
      throw new Error('baseUrl, channelId, and userId are required');
    }

    // Calculate expiration timestamp
    const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;

    // Create sign data: "channelId:userId:expiresAt"
    const signData = `${channelId}:${userId}:${expiresAt}`;

    // Generate HMAC-SHA256 signature
    const signature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(signData)
      .digest('hex');

    // Build query parameters
    const params = new URLSearchParams({
      channel: String(channelId),
      user: String(userId),
      sig: signature,
      exp: String(expiresAt),
    });

    // Construct final URL
    return `${baseUrl}?${params.toString()}`;
  },

  /**
   * Verify a signature against channel, user, and expiration time
   * Uses constant-time comparison to prevent timing attacks
   * @param {string|number} channelId - Channel identifier
   * @param {string|number} userId - User identifier
   * @param {string} signature - Provided signature to verify
   * @param {number} expiresAt - Expiration timestamp (Unix seconds)
   * @returns {boolean} True if signature is valid and not expired
   */
  verifySignature(channelId, userId, signature, expiresAt) {
    if (!channelId || !userId || !signature || !expiresAt) {
      return false;
    }

    // Check if signature has expired
    const now = Math.floor(Date.now() / 1000);
    if (expiresAt <= now) {
      return false;
    }

    // Regenerate expected signature
    const signData = `${channelId}:${userId}:${expiresAt}`;
    const expectedSignature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(signData)
      .digest('hex');

    // Use constant-time comparison to prevent timing attacks
    try {
      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
    } catch (err) {
      // If buffers have different lengths, signatures don't match
      return false;
    }
  },
};

module.exports = HmacService;
