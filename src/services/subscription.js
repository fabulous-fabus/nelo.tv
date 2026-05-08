const logger = require('../utils/logger');
const { Errors } = require('../utils/errors');
const SubscriptionModel = require('../models/subscription');

const SubscriptionService = {
  /**
   * Get expiration alert information for a subscription
   * @param {Object} subscription - Subscription object
   * @returns {Object|null} { alert: true, daysLeft } if alert needed, null otherwise
   */
  getExpirationAlert(subscription) {
    // Return null if subscription is not active
    if (!subscription.isActive) {
      return null;
    }

    // Calculate days until expiration
    const now = Date.now();
    const expirationDate = subscription.expirationDate.getTime ?
      subscription.expirationDate.getTime() :
      subscription.expirationDate;
    const daysUntilExpiration = Math.ceil((expirationDate - now) / (1000 * 60 * 60 * 24));

    // Define alert thresholds based on subscription duration
    const subscriptionDays = subscription.subscriptionDays || 30;
    let threshold = null;

    if (subscriptionDays <= 30) {
      threshold = 3;
    } else if (subscriptionDays <= 90) {
      threshold = 7;
    } else if (subscriptionDays <= 180) {
      threshold = 7;
    } else if (subscriptionDays === 365) {
      threshold = 14; // First alert at 14 days, then continue checking
    }

    // Return alert if within threshold
    if (threshold !== null && daysUntilExpiration <= threshold && daysUntilExpiration > 0) {
      return {
        alert: true,
        daysLeft: daysUntilExpiration,
      };
    }

    return null;
  },

  /**
   * Get expiration warning message
   * @param {number} daysLeft - Days until expiration
   * @param {number} durationDays - Subscription duration in days
   * @param {string} language - Language code ('fr' for French, 'en' for English)
   * @returns {string} Appropriate message
   */
  getExpirationMessage(daysLeft, durationDays, language = 'fr') {
    // For 365-day subscriptions with 7 or fewer days left, show "Final reminder"
    if (durationDays === 365 && daysLeft <= 7) {
      if (language === 'fr') {
        return `Dernier rappel: Votre abonnement expire dans ${daysLeft} jour(s)`;
      } else {
        return `Final reminder: Your subscription expires in ${daysLeft} day(s)`;
      }
    }

    // Standard expiration message
    if (language === 'fr') {
      return `Votre abonnement expire dans ${daysLeft} jour(s)`;
    } else {
      return `Your subscription expires in ${daysLeft} day(s)`;
    }
  },

  /**
   * Attempt automatic renewal of a subscription
   * @param {Object} subscription - Subscription object
   * @returns {Promise<boolean>} true if renewal was attempted, false otherwise
   */
  async attemptAutoRenewal(subscription) {
    try {
      const now = Date.now();
      const expirationDate = subscription.expirationDate.getTime ?
        subscription.expirationDate.getTime() :
        subscription.expirationDate;

      // Check if subscription is active and expired
      if (subscription.isActive && now >= expirationDate) {
        // Calculate new expiration date by adding subscription days
        const subscriptionDays = subscription.subscriptionDays || 30;
        const newExpirationDate = new Date(expirationDate + (subscriptionDays * 24 * 60 * 60 * 1000));

        // Update subscription in database
        await SubscriptionModel.update(subscription.id, {
          expirationDate: newExpirationDate,
          renewalAttempts: (subscription.renewalAttempts || 0) + 1,
        });

        logger.info(`Auto-renewal for subscription ${subscription.id}`);
        return true;
      }

      return false;
    } catch (error) {
      logger.error(`Failed to attempt auto-renewal for subscription ${subscription.id}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Validate subscription status
   * @param {Object} subscription - Subscription object
   * @throws {ApiError} SUBSCRIPTION_SUSPENDED or SUBSCRIPTION_EXPIRED
   */
  validateSubscription(subscription) {
    // Check if subscription is suspended
    if (!subscription.isActive) {
      throw Errors.SUBSCRIPTION_SUSPENDED;
    }

    // Check if subscription is expired
    const now = Date.now();
    const expirationDate = subscription.expirationDate.getTime ?
      subscription.expirationDate.getTime() :
      subscription.expirationDate;

    if (now > expirationDate) {
      throw Errors.SUBSCRIPTION_EXPIRED;
    }
  },
};

module.exports = SubscriptionService;
