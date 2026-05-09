// Load test environment variables
require('dotenv').config({ path: '.env.test' });

module.exports = {
  testEnvironment: 'node',
  coveragePathIgnorePatterns: ['/node_modules/'],
  testMatch: ['**/__tests__/**/*.test.js'],
  testTimeout: 10000,
  forceExit: true,
  detectOpenHandles: false,
};
