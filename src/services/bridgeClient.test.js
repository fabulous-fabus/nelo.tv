const jwt = require('jsonwebtoken');
const {
  createBridgeUser,
  revokeBridgeUser,
  suspendBridgeUser,
  renewBridgeUser,
} = require('./bridgeClient');

// Mock dependencies
jest.mock('../config/bridgePrisma');
jest.mock('../config/redis');
jest.mock('../utils/logger');

const bridgePrisma = require('../config/bridgePrisma');
const redis = require('../config/redis');
const logger = require('../utils/logger');

describe('bridgeClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('revokeBridgeUser', () => {
    it('should add token to Redis blacklist and mark subscription inactive', async () => {
      // Setup
      const testUserId = 'test-user-123';
      const bridgeToken = jwt.sign(
        { userId: testUserId, type: 'access' },
        'test-secret'
      );
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

      redis.setEx.mockResolvedValue(true);
      bridgePrisma.subscription.updateMany.mockResolvedValue({ count: 1 });

      // Execute
      await revokeBridgeUser(bridgeToken, expiresAt);

      // Verify
      expect(redis.setEx).toHaveBeenCalledWith(
        `blacklist:${bridgeToken}`,
        expect.any(Number),
        'true'
      );
      expect(bridgePrisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { userId: testUserId },
        data: { isActive: false },
      });
      expect(logger.info).toHaveBeenCalledWith(
        'Bridge user revoked',
        expect.objectContaining({ userId: testUserId })
      );
    });

    it('should skip Redis blacklist if token already expired', async () => {
      // Setup
      const testUserId = 'test-user-123';
      const bridgeToken = jwt.sign(
        { userId: testUserId, type: 'access' },
        'test-secret'
      );
      const expiresAt = new Date(Date.now() - 1000); // 1 second ago

      redis.setEx.mockResolvedValue(true);
      bridgePrisma.subscription.updateMany.mockResolvedValue({ count: 1 });

      // Execute
      await revokeBridgeUser(bridgeToken, expiresAt);

      // Verify - Redis should NOT be called for expired token
      expect(redis.setEx).not.toHaveBeenCalled();
      expect(bridgePrisma.subscription.updateMany).toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      // Setup
      const testUserId = 'test-user-123';
      const bridgeToken = jwt.sign(
        { userId: testUserId, type: 'access' },
        'test-secret'
      );
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const error = new Error('Redis connection failed');
      redis.setEx.mockRejectedValue(error);

      // Execute & Verify
      await expect(revokeBridgeUser(bridgeToken, expiresAt)).rejects.toThrow(
        'Redis connection failed'
      );
      expect(logger.error).toHaveBeenCalledWith(
        'Failed to revoke bridge user',
        expect.objectContaining({ error: 'Redis connection failed' })
      );
    });
  });

  describe('suspendBridgeUser', () => {
    it('should mark subscription inactive', async () => {
      // Setup
      const testUserId = 'test-user-123';
      bridgePrisma.subscription.updateMany.mockResolvedValue({ count: 1 });

      // Execute
      await suspendBridgeUser(testUserId);

      // Verify
      expect(bridgePrisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { userId: testUserId },
        data: { isActive: false },
      });
      expect(logger.info).toHaveBeenCalledWith(
        'Bridge user suspended',
        { userId: testUserId }
      );
    });
  });

  describe('renewBridgeUser', () => {
    it('should update expiration date and reactivate', async () => {
      // Setup
      const testUserId = 'test-user-123';
      const newExpirationDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

      bridgePrisma.subscription.updateMany.mockResolvedValue({ count: 1 });

      // Execute
      await renewBridgeUser(testUserId, newExpirationDate);

      // Verify
      expect(bridgePrisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { userId: testUserId },
        data: {
          expirationDate: newExpirationDate,
          isActive: true,
          renewalAttempts: 0,
        },
      });
      expect(logger.info).toHaveBeenCalledWith(
        'Bridge user renewed',
        expect.objectContaining({
          userId: testUserId,
          newExpirationDate,
        })
      );
    });
  });
});
