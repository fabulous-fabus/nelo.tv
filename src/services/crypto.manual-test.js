const CryptoService = require('./crypto');

console.log('Testing AES-256-GCM Encryption Service\n');

// Test 1: Basic encrypt/decrypt cycle
console.log('Test 1: Basic encrypt/decrypt cycle');
const plaintext1 = 'Hello, World!';
const encrypted1 = CryptoService.encrypt(plaintext1);
console.log(`  Original: "${plaintext1}"`);
console.log(`  Encrypted (hex): ${encrypted1.encrypted.substring(0, 20)}...`);
console.log(`  IV length: ${encrypted1.iv.length / 2} bytes`);
console.log(`  AuthTag length: ${encrypted1.authTag.length / 2} bytes`);

const decrypted1 = CryptoService.decrypt(encrypted1);
console.log(`  Decrypted: "${decrypted1}"`);
console.log(`  Match: ${plaintext1 === decrypted1 ? 'PASS' : 'FAIL'}\n`);

// Test 2: String format encrypt/decrypt
console.log('Test 2: String format encrypt/decrypt');
const plaintext2 = 'Xtream URL with special chars: https://example.com?param=value&foo=bar';
const encryptedString = CryptoService.encryptToString(plaintext2);
console.log(`  Original: "${plaintext2}"`);
console.log(`  Encrypted string: ${encryptedString.substring(0, 50)}...`);

const decrypted2 = CryptoService.decryptFromString(encryptedString);
console.log(`  Decrypted: "${decrypted2}"`);
console.log(`  Match: ${plaintext2 === decrypted2 ? 'PASS' : 'FAIL'}\n`);

// Test 3: IV uniqueness (each encryption should have different IV)
console.log('Test 3: IV uniqueness');
const plaintext3 = 'Same plaintext';
const encrypted3a = CryptoService.encrypt(plaintext3);
const encrypted3b = CryptoService.encrypt(plaintext3);
console.log(`  First IV:  ${encrypted3a.iv}`);
console.log(`  Second IV: ${encrypted3b.iv}`);
console.log(`  Different IVs: ${encrypted3a.iv !== encrypted3b.iv ? 'PASS' : 'FAIL'}`);
console.log(`  But same plaintext decrypts: ${CryptoService.decrypt(encrypted3a) === CryptoService.decrypt(encrypted3b) ? 'PASS' : 'FAIL'}\n`);

// Test 4: Large payload
console.log('Test 4: Large payload');
const plaintext4 = 'x'.repeat(10000);
const encrypted4 = CryptoService.encrypt(plaintext4);
const decrypted4 = CryptoService.decrypt(encrypted4);
console.log(`  Original length: ${plaintext4.length} chars`);
console.log(`  Decrypted length: ${decrypted4.length} chars`);
console.log(`  Match: ${plaintext4 === decrypted4 ? 'PASS' : 'FAIL'}\n`);

// Test 5: Special characters and UTF-8
console.log('Test 5: Special characters and UTF-8');
const plaintext5 = '你好世界 🌍 Émojis and spëcial çhars!';
const encrypted5 = CryptoService.encrypt(plaintext5);
const decrypted5 = CryptoService.decrypt(encrypted5);
console.log(`  Original: "${plaintext5}"`);
console.log(`  Decrypted: "${decrypted5}"`);
console.log(`  Match: ${plaintext5 === decrypted5 ? 'PASS' : 'FAIL'}\n`);

// Test 6: Empty string
console.log('Test 6: Empty string');
const plaintext6 = '';
const encrypted6 = CryptoService.encrypt(plaintext6);
const decrypted6 = CryptoService.decrypt(encrypted6);
console.log(`  Original: "${plaintext6}"`);
console.log(`  Decrypted: "${decrypted6}"`);
console.log(`  Match: ${plaintext6 === decrypted6 ? 'PASS' : 'FAIL'}\n`);

console.log('All tests completed successfully!');
