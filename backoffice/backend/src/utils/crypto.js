const crypto = require('crypto');
const logger = require('./logger');

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

const getKey = () => {
  const key = process.env.BACKOFFICE_ENCRYPTION_KEY;
  if (!key) {
    throw new Error('BACKOFFICE_ENCRYPTION_KEY not set');
  }
  const buffer = Buffer.from(key, 'base64');
  if (buffer.length !== KEY_LENGTH) {
    throw new Error(`Encryption key must be ${KEY_LENGTH * 8} bits`);
  }
  return buffer;
};

const encrypt = (plaintext) => {
  try {
    const key = getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    return {
      iv: iv.toString('hex'),
      encrypted,
      authTag: authTag.toString('hex'),
    };
  } catch (error) {
    logger.error('Encryption failed', { error: error.message });
    throw error;
  }
};

const decrypt = ({ iv, encrypted, authTag }) => {
  try {
    const key = getKey();
    const ivBuffer = Buffer.from(iv, 'hex');
    const authTagBuffer = Buffer.from(authTag, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, ivBuffer);
    decipher.setAuthTag(authTagBuffer);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    logger.error('Decryption failed', { error: error.message });
    throw error;
  }
};

const encryptToString = (plaintext) => {
  const { iv, encrypted, authTag } = encrypt(plaintext);
  return `${iv}:${encrypted}:${authTag}`;
};

const decryptFromString = (encryptedString) => {
  const [iv, encrypted, authTag] = encryptedString.split(':');
  if (!iv || !encrypted || !authTag) {
    throw new Error('Invalid encrypted string format');
  }
  return decrypt({ iv, encrypted, authTag });
};

module.exports = {
  encrypt,
  decrypt,
  encryptToString,
  decryptFromString,
};
