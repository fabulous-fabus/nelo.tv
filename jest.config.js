module.exports = {
  testEnvironment: 'node',
  testTimeout: 15000,
  forceExit: true,
  detectOpenHandles: false,
  maxWorkers: 1,
  testMatch: [
    '**/__tests__/**/*.js',
    '**/?(*.)+(spec|test).js',
    'tests/**/*.test.js',
  ],
};
