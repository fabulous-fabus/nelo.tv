const { prisma } = require('../config/prisma');
const notification = require('../services/notification');
const { acquireLock, releaseLock } = require('../utils/jobLock');
const logger = require('../utils/logger');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Alert windows
const ALERT_D14 = 'D14';
const ALERT_D7 = 'D7';
const ALERT_D3 = 'D3';

const ALERT_THRESHOLD_D14 = 14;
const ALERT_THRESHOLD_D7 = 7;
const ALERT_THRESHOLD_D3 = 3;

/**
 * Default templates for alerts
 */
const DEFAULT_TEMPLATES = {
  sms: 'Bonjour {{clientName}}, votre accès expire dans {{daysLeft}} jours.',
  email_subject: 'Votre accès {{brandName}} expire dans {{daysLeft}} jours',
  email_body: '<p>Bonjour {{clientName}},</p><p>Votre accès {{brandName}} expire le {{expirationDate}}.</p>',
};

/**
 * Determine alert type based on days left
 * @param {number} daysLeft - Number of days until expiration
 * @returns {string|null} Alert type (D14, D7, D3) or null
 */
function determineAlertType(daysLeft) {
  if (daysLeft > ALERT_THRESHOLD_D7) {
    return ALERT_D14;
  } else if (daysLeft > ALERT_THRESHOLD_D3) {
    return ALERT_D7;
  } else if (daysLeft >= 0) {
    return ALERT_D3;
  }
  return null;
}

/**
 * Format date for display
 * @param {Date} date - Date to format
 * @returns {string} Formatted date (DD/MM/YYYY)
 */
function formatDate(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Process expiration alerts for subscriptions expiring within 14 days
 */
async function run() {
  const jobName = 'expirationAlerts';
  const startTime = Date.now();

  try {
    // Acquire lock to prevent concurrent execution
    const lockAcquired = await acquireLock(jobName);
    if (!lockAcquired) {
      logger.debug(`Job ${jobName} already running, skipping this execution`);
      return;
    }

    let alertsSent = 0;
    let alertsFailed = 0;

    try {
      // Query subscriptions expiring within 14 days
      const now = new Date();
      const futureDate = new Date(now.getTime() + ALERT_THRESHOLD_D14 * MS_PER_DAY);

      const subscriptions = await prisma.subscription.findMany({
        where: {
          status: {
            in: ['ACTIVE', 'EXPIRING_SOON'],
          },
          expirationDate: {
            lte: futureDate,
            gt: now,
          },
        },
        include: {
          client: {
            include: {
              vendor: {
                include: {
                  settings: true,
                },
              },
            },
          },
        },
      });

      logger.info(`Processing ${subscriptions.length} subscriptions for expiration alerts`);

      // Process each subscription
      for (const subscription of subscriptions) {
        try {
          const daysLeft = Math.floor((subscription.expirationDate - now) / MS_PER_DAY);
          const alertType = determineAlertType(daysLeft);

          if (!alertType) {
            logger.warn(`Unable to determine alert type for subscription ${subscription.id}`);
            continue;
          }

          // Skip if already sent this alert type
          if (subscription.lastAlertType === alertType) {
            logger.debug(`Alert type ${alertType} already sent for subscription ${subscription.id}`);
            continue;
          }

          const client = subscription.client;
          const vendor = client.vendor;
          const vendorSettings = vendor.settings;

          // Skip if vendor settings missing
          if (!vendorSettings) {
            logger.warn(`Vendor settings not found for vendor ${vendor.id}, skipping notification for subscription ${subscription.id}`);
            // Update lastAlertSentAt anyway
            await prisma.subscription.update({
              where: { id: subscription.id },
              data: {
                lastAlertSentAt: now,
                lastAlertType: alertType,
              },
            });
            continue;
          }

          // Get templates from vendor config or use defaults
          const smsTemplate = vendor.smsTemplates?.alert || DEFAULT_TEMPLATES.sms;
          const emailSubjectTemplate = vendor.emailTemplates?.alert_subject || DEFAULT_TEMPLATES.email_subject;
          const emailBodyTemplate = vendor.emailTemplates?.alert_body || DEFAULT_TEMPLATES.email_body;

          // Prepare template variables
          const templateVars = {
            clientName: `${client.firstName} ${client.lastName}`,
            daysLeft: String(daysLeft),
            expirationDate: formatDate(subscription.expirationDate),
            brandName: vendor.brandName,
          };

          // Format templates
          const smsBody = notification.formatTemplate(smsTemplate, templateVars);
          const emailSubject = notification.formatTemplate(emailSubjectTemplate, templateVars);
          const emailBody = notification.formatTemplate(emailBodyTemplate, templateVars);

          // Send SMS and email in parallel if contact info exists
          const sendPromises = [];

          if (client.phone) {
            sendPromises.push(notification.sendSms(client.phone, smsBody, vendorSettings));
          }

          if (client.email) {
            sendPromises.push(notification.sendEmail(client.email, emailSubject, emailBody, vendorSettings));
          }

          if (sendPromises.length > 0) {
            const results = await Promise.all(sendPromises);
            const allSuccess = results.every((r) => r.success);

            if (allSuccess) {
              alertsSent++;
            } else {
              alertsFailed++;
              logger.warn(`Partial failure sending alerts for subscription ${subscription.id}`, {
                results,
              });
            }
          } else {
            logger.warn(`No contact info for subscription ${subscription.id}, skipping notification`);
          }

          // Update subscription alert tracking
          await prisma.subscription.update({
            where: { id: subscription.id },
            data: {
              lastAlertSentAt: now,
              lastAlertType: alertType,
            },
          });
        } catch (error) {
          alertsFailed++;
          logger.error(`Error processing subscription ${subscription.id}`, {
            error: error.message,
          });
          // Continue with next subscription
        }
      }

      logger.info(`Expiration alerts completed: ${alertsSent} sent, ${alertsFailed} failed`, {
        duration: Date.now() - startTime,
      });
    } finally {
      // Always release lock
      await releaseLock(jobName);
    }
  } catch (error) {
    logger.error(`Job ${jobName} failed`, {
      error: error.message,
      stack: error.stack,
    });
  }
}

module.exports = { run };
