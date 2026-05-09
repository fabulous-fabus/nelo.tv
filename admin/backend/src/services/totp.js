const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { encryptToString, decryptFromString } = require('../utils/crypto');
const logger = require('../utils/logger');

async function generateSecret(adminEmail) {
  const secret = speakeasy.generateSecret({
    name: `Nelo.tv Admin (${adminEmail})`,
    issuer: 'Nelo.tv'
  });
  const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);
  return { secret: secret.base32, qrDataUrl };
}

function verifyToken(secretEnc, token) {
  try {
    const secret = decryptFromString(secretEnc);
    return speakeasy.totp.verify({ secret, encoding: 'base32', token, window: 1 });
  } catch (error) {
    logger.error('TOTP verification error', { error: error.message });
    return false;
  }
}

module.exports = { generateSecret, verifyToken };
