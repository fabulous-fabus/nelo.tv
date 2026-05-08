const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('../utils/crypto');
const logger = require('../utils/logger');

const generateSecret = async (vendorEmail) => {
  try {
    const secret = speakeasy.generateSecret({
      name: `Nelo.tv Back-office (${vendorEmail})`,
      issuer: 'Nelo.tv',
      length: 32,
    });

    const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    return {
      secret: secret.base32,
      qrDataUrl,
    };
  } catch (error) {
    logger.error('Failed to generate TOTP secret', { error: error.message });
    throw error;
  }
};

const verifyToken = (secretEnc, token) => {
  try {
    const secret = crypto.decryptFromString(secretEnc);

    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 1,
    });

    return verified;
  } catch (error) {
    logger.error('Failed to verify TOTP token', { error: error.message });
    return false;
  }
};

module.exports = { generateSecret, verifyToken };
