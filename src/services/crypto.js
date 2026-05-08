const crypto = require('crypto');

// Get encryption key from environment or use default for development
const getEncryptionKey = () => {
  const keyEnv = process.env.ENCRYPTION_KEY;

  if (keyEnv) {
    // If ENCRYPTION_KEY is set, treat it as base64 encoded 32-byte key
    try {
      const buffer = Buffer.from(keyEnv, 'base64');
      if (buffer.length !== 32) {
        throw new Error(`Encryption key must be 32 bytes (got ${buffer.length})`);
      }
      return buffer;
    } catch (err) {
      throw new Error(`Failed to decode ENCRYPTION_KEY from base64: ${err.message}`);
    }
  }

  // Development default: pad string to 32 bytes
  const defaultKey = 'default-key-must-be-32-chars-long!';
  return Buffer.from(defaultKey, 'utf8').slice(0, 32);
};

const ENCRYPTION_KEY = getEncryptionKey();

const CryptoService = {
  /**
   * Encrypt plaintext using AES-256-GCM
   * @param {string} plaintext - Text to encrypt
   * @returns {Object} { iv, encrypted, authTag } - all as hex strings
   */
  encrypt(plaintext) {
    const iv = crypto.randomBytes(12); // 12-byte IV for GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return {
      iv: iv.toString('hex'),
      encrypted,
      authTag: authTag.toString('hex'),
    };
  },

  /**
   * Decrypt encrypted data using AES-256-GCM
   * @param {Object} encryptedData - { iv, encrypted, authTag } as hex strings
   * @returns {string} Decrypted plaintext
   */
  decrypt(encryptedData) {
    const { iv, encrypted, authTag } = encryptedData;

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      ENCRYPTION_KEY,
      Buffer.from(iv, 'hex')
    );

    decipher.setAuthTag(Buffer.from(authTag, 'hex'));

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  },

  /**
   * Encrypt plaintext and return as colon-separated string
   * @param {string} plaintext - Text to encrypt
   * @returns {string} "iv:encrypted:authTag" format
   */
  encryptToString(plaintext) {
    const { iv, encrypted, authTag } = this.encrypt(plaintext);
    return `${iv}:${encrypted}:${authTag}`;
  },

  /**
   * Decrypt from colon-separated string format
   * @param {string} encryptedString - "iv:encrypted:authTag" format
   * @returns {string} Decrypted plaintext
   */
  decryptFromString(encryptedString) {
    const parts = encryptedString.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted string format. Expected "iv:encrypted:authTag"');
    }

    const [iv, encrypted, authTag] = parts;
    return this.decrypt({ iv, encrypted, authTag });
  },
};

module.exports = CryptoService;
