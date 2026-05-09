const crypto = require('crypto');
const logger = require('./logger');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const KEY_LENGTH = 32;

function getKey() {
  const keyB64 = process.env.ADMIN_ENCRYPTION_KEY;
  if (!keyB64) throw new Error('ADMIN_ENCRYPTION_KEY not set');
  const key = Buffer.from(keyB64, 'base64');
  if (key.length !== KEY_LENGTH) throw new Error('ADMIN_ENCRYPTION_KEY must be 32 bytes');
  return key;
}

function encryptToString(plaintext) {
  try {
    const key = getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${encrypted.toString('hex')}:${authTag.toString('hex')}`;
  } catch (error) {
    logger.error('Encryption failed', { error: error.message });
    throw error;
  }
}

function decryptFromString(encryptedString) {
  try {
    const key = getKey();
    const [ivHex, encryptedHex, authTagHex] = encryptedString.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch (error) {
    logger.error('Decryption failed', { error: error.message });
    throw error;
  }
}

module.exports = { encryptToString, decryptFromString };
