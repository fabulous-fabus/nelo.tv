const CryptoService = require('../../../src/services/crypto');

describe('CryptoService', () => {
  describe('encrypt/decrypt round-trip', () => {
    it('should encrypt and decrypt plaintext correctly', () => {
      const plaintext = 'Hello, World!';
      const encrypted = CryptoService.encrypt(plaintext);

      expect(encrypted).toHaveProperty('iv');
      expect(encrypted).toHaveProperty('encrypted');
      expect(encrypted).toHaveProperty('authTag');

      const decrypted = CryptoService.decrypt(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it('should handle multiple encryptions with different IVs', () => {
      const plaintext = 'Test data';
      const encrypted1 = CryptoService.encrypt(plaintext);
      const encrypted2 = CryptoService.encrypt(plaintext);

      expect(encrypted1.iv).not.toBe(encrypted2.iv);
      expect(encrypted1.encrypted).not.toBe(encrypted2.encrypted);
      expect(encrypted1.authTag).not.toBe(encrypted2.authTag);
    });

    it('should verify IV uniqueness by generating unique IVs for same plaintext', () => {
      const plaintext = 'Same plaintext';
      const results = [];

      for (let i = 0; i < 10; i++) {
        results.push(CryptoService.encrypt(plaintext));
      }

      const ivs = results.map(r => r.iv);
      const uniqueIvs = new Set(ivs);

      expect(uniqueIvs.size).toBe(10);
    });

    it('should decrypt all uniquely encrypted data back to original plaintext', () => {
      const plaintext = 'Unique encryption test';
      const encrypted1 = CryptoService.encrypt(plaintext);
      const encrypted2 = CryptoService.encrypt(plaintext);
      const encrypted3 = CryptoService.encrypt(plaintext);

      const decrypted1 = CryptoService.decrypt(encrypted1);
      const decrypted2 = CryptoService.decrypt(encrypted2);
      const decrypted3 = CryptoService.decrypt(encrypted3);

      expect(decrypted1).toBe(plaintext);
      expect(decrypted2).toBe(plaintext);
      expect(decrypted3).toBe(plaintext);
    });
  });

  describe('encryptToString/decryptFromString', () => {
    it('should encrypt to string format and decrypt back', () => {
      const plaintext = 'Test string encryption';
      const encrypted = CryptoService.encryptToString(plaintext);

      expect(typeof encrypted).toBe('string');
      expect(encrypted).toContain(':');

      const decrypted = CryptoService.decryptFromString(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it('should produce colon-separated string with three parts', () => {
      const plaintext = 'Format test';
      const encrypted = CryptoService.encryptToString(plaintext);
      const parts = encrypted.split(':');

      expect(parts.length).toBe(3);
      expect(parts[0]).toBeTruthy(); // iv
      expect(parts[1]).toBeTruthy(); // encrypted
      expect(parts[2]).toBeTruthy(); // authTag
    });

    it('should throw error on invalid string format', () => {
      const invalidFormats = [
        'missing-parts',
        'one:two:three:four',
        '',
        'single',
      ];

      invalidFormats.forEach(format => {
        expect(() => {
          CryptoService.decryptFromString(format);
        }).toThrow();
      });
    });

    it('should handle special characters and unicode', () => {
      const plaintexts = [
        'Special chars: !@#$%^&*()',
        'Unicode: 你好世界 مرحبا العالم',
        'Newlines:\nMultiple\nLines',
        'Emojis: 🚀 ✨ 🎉',
      ];

      plaintexts.forEach(plaintext => {
        const encrypted = CryptoService.encryptToString(plaintext);
        const decrypted = CryptoService.decryptFromString(encrypted);
        expect(decrypted).toBe(plaintext);
      });
    });
  });

  describe('IV uniqueness verification', () => {
    it('should produce different ciphertexts for same plaintext due to unique IVs', () => {
      const plaintext = 'Identical input';
      const encrypted1 = CryptoService.encrypt(plaintext);
      const encrypted2 = CryptoService.encrypt(plaintext);

      expect(encrypted1.iv).not.toBe(encrypted2.iv);
      expect(encrypted1.encrypted).not.toBe(encrypted2.encrypted);
    });

    it('should maintain integrity with different IVs and authTags', () => {
      const plaintext = 'Integrity check';
      const encryptedSet = new Set();

      for (let i = 0; i < 5; i++) {
        const encrypted = CryptoService.encryptToString(plaintext);
        encryptedSet.add(encrypted);
        const decrypted = CryptoService.decryptFromString(encrypted);
        expect(decrypted).toBe(plaintext);
      }

      expect(encryptedSet.size).toBe(5);
    });
  });

  describe('error handling', () => {
    it('should throw error when decrypting corrupted authTag', () => {
      const plaintext = 'Original';
      const encrypted = CryptoService.encrypt(plaintext);

      const corruptedAuthTag = encrypted.authTag.slice(0, -2) + 'FF';
      expect(() => {
        CryptoService.decrypt({
          ...encrypted,
          authTag: corruptedAuthTag,
        });
      }).toThrow();
    });

    it('should throw error when decrypting corrupted ciphertext', () => {
      const plaintext = 'Original';
      const encrypted = CryptoService.encrypt(plaintext);

      const corruptedEncrypted = encrypted.encrypted.slice(0, -2) + 'FF';
      expect(() => {
        CryptoService.decrypt({
          ...encrypted,
          encrypted: corruptedEncrypted,
        });
      }).toThrow();
    });
  });
});
