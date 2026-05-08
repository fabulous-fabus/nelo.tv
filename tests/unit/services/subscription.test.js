const SubscriptionService = require('../../../src/services/subscription');
const { Errors } = require('../../../src/utils/errors');

// Mock logger to avoid console output during tests
jest.mock('../../../src/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

// Mock SubscriptionModel to avoid database calls
jest.mock('../../../src/models/subscription', () => ({
  update: jest.fn().mockResolvedValue(true),
}));

describe('SubscriptionService', () => {
  describe('getExpirationAlert', () => {
    it('should return null for inactive subscription', () => {
      const subscription = {
        isActive: false,
        expirationDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        durationDays: 30,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);
      expect(result).toBeNull();
    });

    it('should return alert for 30-day subscription within 3-day threshold', () => {
      const daysLeft = 2;
      const expirationDate = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
        durationDays: 30,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);

      expect(result).not.toBeNull();
      expect(result.alert).toBe(true);
      expect(result.daysLeft).toBeLessThanOrEqual(3);
      expect(result.daysLeft).toBeGreaterThan(0);
    });

    it('should return null for 30-day subscription beyond 3-day threshold', () => {
      const expirationDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
        durationDays: 30,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);
      expect(result).toBeNull();
    });

    it('should return alert for 90-day subscription within 7-day threshold', () => {
      const daysLeft = 5;
      const expirationDate = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
        durationDays: 90,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);

      expect(result).not.toBeNull();
      expect(result.alert).toBe(true);
      expect(result.daysLeft).toBeLessThanOrEqual(7);
      expect(result.daysLeft).toBeGreaterThan(0);
    });

    it('should return alert for 365-day subscription within 14-day threshold', () => {
      const daysLeft = 10;
      const expirationDate = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
        durationDays: 365,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);

      expect(result).not.toBeNull();
      expect(result.alert).toBe(true);
      expect(result.daysLeft).toBeLessThanOrEqual(14);
      expect(result.daysLeft).toBeGreaterThan(0);
    });

    it('should return null when subscription has expired (daysLeft <= 0)', () => {
      const expirationDate = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
        durationDays: 30,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);
      expect(result).toBeNull();
    });

    it('should handle expirationDate as timestamp (milliseconds)', () => {
      const daysLeft = 2;
      const expirationTimestamp = Date.now() + daysLeft * 24 * 60 * 60 * 1000;

      const subscription = {
        isActive: true,
        expirationDate: expirationTimestamp,
        durationDays: 30,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);

      expect(result).not.toBeNull();
      expect(result.alert).toBe(true);
      expect(result.daysLeft).toBeLessThanOrEqual(3);
    });

    it('should handle various subscription durations with correct thresholds', () => {
      const testCases = [
        { duration: 30, threshold: 3, daysLeft: 2 },
        { duration: 90, threshold: 7, daysLeft: 5 },
        { duration: 180, threshold: 7, daysLeft: 6 },
        { duration: 365, threshold: 14, daysLeft: 10 },
      ];

      testCases.forEach(({ duration, threshold, daysLeft }) => {
        const expirationDate = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000);

        const subscription = {
          isActive: true,
          expirationDate,
          durationDays: duration,
        };

        const result = SubscriptionService.getExpirationAlert(subscription);

        if (daysLeft <= threshold) {
          expect(result).not.toBeNull();
          expect(result.alert).toBe(true);
        } else {
          expect(result).toBeNull();
        }
      });
    });
  });

  describe('getExpirationMessage', () => {
    it('should return French message for French language', () => {
      const daysLeft = 5;
      const durationDays = 30;

      const message = SubscriptionService.getExpirationMessage(daysLeft, durationDays, 'fr');

      expect(message).toContain('Votre abonnement expire');
      expect(message).toContain('5');
    });

    it('should return English message for English language', () => {
      const daysLeft = 5;
      const durationDays = 30;

      const message = SubscriptionService.getExpirationMessage(daysLeft, durationDays, 'en');

      expect(message).toContain('Your subscription expires');
      expect(message).toContain('5');
    });

    it('should use French by default', () => {
      const daysLeft = 3;
      const durationDays = 30;

      const message = SubscriptionService.getExpirationMessage(daysLeft, durationDays);

      expect(message).toContain('Votre abonnement expire');
    });

    it('should show final reminder for 365-day subscriptions with 7 or fewer days left (French)', () => {
      const durationDays = 365;

      for (let daysLeft = 1; daysLeft <= 7; daysLeft++) {
        const message = SubscriptionService.getExpirationMessage(daysLeft, durationDays, 'fr');
        expect(message).toContain('Dernier rappel');
      }
    });

    it('should show final reminder for 365-day subscriptions with 7 or fewer days left (English)', () => {
      const durationDays = 365;

      for (let daysLeft = 1; daysLeft <= 7; daysLeft++) {
        const message = SubscriptionService.getExpirationMessage(daysLeft, durationDays, 'en');
        expect(message).toContain('Final reminder');
      }
    });

    it('should show standard message for 365-day subscriptions with more than 7 days left', () => {
      const daysLeft = 10;
      const durationDays = 365;

      const messageFr = SubscriptionService.getExpirationMessage(daysLeft, durationDays, 'fr');
      const messageEn = SubscriptionService.getExpirationMessage(daysLeft, durationDays, 'en');

      expect(messageFr).not.toContain('Dernier rappel');
      expect(messageFr).toContain('Votre abonnement expire');

      expect(messageEn).not.toContain('Final reminder');
      expect(messageEn).toContain('Your subscription expires');
    });

    it('should include the correct number of days in message', () => {
      const testCases = [1, 5, 10, 14, 30];

      testCases.forEach(daysLeft => {
        const messageFr = SubscriptionService.getExpirationMessage(daysLeft, 30, 'fr');
        const messageEn = SubscriptionService.getExpirationMessage(daysLeft, 30, 'en');

        expect(messageFr).toContain(daysLeft.toString());
        expect(messageEn).toContain(daysLeft.toString());
      });
    });
  });

  describe('validateSubscription', () => {
    it('should throw SUBSCRIPTION_SUSPENDED for inactive subscription', () => {
      const subscription = {
        id: 'sub-inactive',
        isActive: false,
        expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      };

      expect(() => {
        SubscriptionService.validateSubscription(subscription);
      }).toThrow(Errors.SUBSCRIPTION_SUSPENDED);
    });

    it('should throw SUBSCRIPTION_EXPIRED for expired subscription', () => {
      const subscription = {
        id: 'sub-expired',
        isActive: true,
        expirationDate: new Date(Date.now() - 1000),
      };

      expect(() => {
        SubscriptionService.validateSubscription(subscription);
      }).toThrow(Errors.SUBSCRIPTION_EXPIRED);
    });

    it('should not throw for valid active subscription', () => {
      const subscription = {
        id: 'sub-valid',
        isActive: true,
        expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      };

      expect(() => {
        SubscriptionService.validateSubscription(subscription);
      }).not.toThrow();
    });

    it('should throw with correct error codes', () => {
      const inactiveSubscription = {
        isActive: false,
        expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      };

      try {
        SubscriptionService.validateSubscription(inactiveSubscription);
      } catch (error) {
        expect(error.code).toBe('SUBSCRIPTION_SUSPENDED');
        expect(error.statusCode).toBe(403);
      }

      const expiredSubscription = {
        isActive: true,
        expirationDate: new Date(Date.now() - 1000),
      };

      try {
        SubscriptionService.validateSubscription(expiredSubscription);
      } catch (error) {
        expect(error.code).toBe('SUBSCRIPTION_EXPIRED');
        expect(error.statusCode).toBe(401);
      }
    });

    it('should handle expirationDate as timestamp', () => {
      const expirationTimestamp = Date.now() + 10 * 24 * 60 * 60 * 1000;

      const subscription = {
        id: 'sub-valid-timestamp',
        isActive: true,
        expirationDate: expirationTimestamp,
      };

      expect(() => {
        SubscriptionService.validateSubscription(subscription);
      }).not.toThrow();
    });

    it('should throw for subscription that just expired (edge case)', () => {
      const subscription = {
        isActive: true,
        expirationDate: new Date(Date.now() - 1),
      };

      expect(() => {
        SubscriptionService.validateSubscription(subscription);
      }).toThrow(Errors.SUBSCRIPTION_EXPIRED);
    });

    it('should not throw for subscription expiring very soon but not yet expired', () => {
      const subscription = {
        isActive: true,
        expirationDate: new Date(Date.now() + 1000),
      };

      expect(() => {
        SubscriptionService.validateSubscription(subscription);
      }).not.toThrow();
    });
  });

  describe('edge cases and integration', () => {
    it('should handle subscription with missing durationDays', () => {
      const expirationDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
      };

      const result = SubscriptionService.getExpirationAlert(subscription);
      expect(result).not.toBeNull();
      expect(result.alert).toBe(true);
    });

    it('should handle alert info correctly with daysLeft calculation', () => {
      const daysLeft = 3;
      const expirationDate = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000);

      const subscription = {
        isActive: true,
        expirationDate,
        durationDays: 30,
      };

      const alert = SubscriptionService.getExpirationAlert(subscription);
      const message = SubscriptionService.getExpirationMessage(alert.daysLeft, 30, 'en');

      expect(message).toContain('Your subscription expires');
      expect(message).toContain(alert.daysLeft.toString());
    });
  });
});
