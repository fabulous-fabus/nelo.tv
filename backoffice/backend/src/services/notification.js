const twilio = require('twilio');
const nodemailer = require('nodemailer');
const crypto = require('../utils/crypto');
const logger = require('../utils/logger');

/**
 * Format a template string by replacing variables with values
 * @param {string} template - Template string with {{variable}} placeholders
 * @param {object} variables - Object containing variable values
 * @returns {string} Formatted string
 */
function formatTemplate(template, variables) {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return variables[key] !== undefined ? variables[key] : '';
  });
}

/**
 * Send SMS using Twilio
 * @param {string} phone - Destination phone number
 * @param {string} message - SMS body text
 * @param {object} vendorSettings - VendorSettings object from database
 * @returns {Promise<object>} { success: boolean, sid?: string, reason?: string }
 */
async function sendSms(phone, message, vendorSettings) {
  try {
    // Check if Twilio credentials exist
    if (!vendorSettings.twilioAccountSid || !vendorSettings.twilioAuthTokenEnc || !vendorSettings.twilioFromNumber) {
      logger.warn('SMS not configured', { vendorId: vendorSettings.vendorId });
      return { success: false, reason: 'not_configured' };
    }

    // Decrypt Twilio auth token
    let twilioAuthToken;
    try {
      twilioAuthToken = crypto.decryptFromString(vendorSettings.twilioAuthTokenEnc);
    } catch (error) {
      logger.error('Twilio token decryption failed', { error: error.message, vendorId: vendorSettings.vendorId });
      return { success: false, reason: 'decryption_failed' };
    }

    // Create Twilio client
    const client = twilio(vendorSettings.twilioAccountSid, twilioAuthToken);

    // Send message
    const response = await client.messages.create({
      from: vendorSettings.twilioFromNumber,
      to: phone,
      body: message,
    });

    logger.info('SMS sent successfully', { vendorId: vendorSettings.vendorId, sid: response.sid, phone: maskPhone(phone) });
    return { success: true, sid: response.sid };
  } catch (error) {
    logger.error('SMS send failed', {
      error: error.message,
      vendorId: vendorSettings.vendorId,
      phone: maskPhone(phone),
    });
    return { success: false, reason: 'send_failed' };
  }
}

/**
 * Send email using Nodemailer
 * @param {string} email - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} html - HTML body
 * @param {object} vendorSettings - VendorSettings object from database
 * @returns {Promise<object>} { success: boolean, messageId?: string, reason?: string }
 */
async function sendEmail(email, subject, html, vendorSettings) {
  try {
    // Check if SMTP credentials exist
    if (!vendorSettings.smtpHostEnc || !vendorSettings.smtpPortEnc || !vendorSettings.smtpUserEnc || !vendorSettings.smtpPassEnc) {
      logger.warn('SMTP not configured', { vendorId: vendorSettings.vendorId });
      return { success: false, reason: 'not_configured' };
    }

    // Decrypt SMTP credentials
    let smtpHost, smtpPort, smtpUser, smtpPass;
    try {
      smtpHost = crypto.decryptFromString(vendorSettings.smtpHostEnc);
      smtpPort = crypto.decryptFromString(vendorSettings.smtpPortEnc);
      smtpUser = crypto.decryptFromString(vendorSettings.smtpUserEnc);
      smtpPass = crypto.decryptFromString(vendorSettings.smtpPassEnc);
    } catch (error) {
      logger.error('SMTP credentials decryption failed', { error: error.message, vendorId: vendorSettings.vendorId });
      return { success: false, reason: 'decryption_failed' };
    }

    // Validate SMTP port
    const smtpPortNum = parseInt(smtpPort);
    if (isNaN(smtpPortNum) || smtpPortNum < 1 || smtpPortNum > 65535) {
      logger.error('Invalid SMTP port configuration', { vendorId: vendorSettings.vendorId, port: smtpPort });
      return { success: false, reason: 'invalid_port' };
    }

    // Create Nodemailer transporter
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPortNum,
      secure: smtpPortNum === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    // Send email
    const smtpFromEmail = process.env.SMTP_FROM_EMAIL || 'noreply@nelo.tv';
    const response = await transporter.sendMail({
      from: smtpFromEmail,
      to: email,
      subject,
      html,
    });

    logger.info('Email sent successfully', { vendorId: vendorSettings.vendorId, messageId: response.messageId, email: maskEmail(email) });
    return { success: true, messageId: response.messageId };
  } catch (error) {
    logger.error('Email send failed', {
      error: error.message,
      vendorId: vendorSettings.vendorId,
      email: maskEmail(email),
    });
    return { success: false, reason: 'send_failed' };
  }
}

/**
 * Mask phone number for logging (keep only last 4 digits)
 * @param {string} phone - Phone number to mask
 * @returns {string} Masked phone number
 */
function maskPhone(phone) {
  if (!phone || phone.length < 4) return '****';
  return '*'.repeat(phone.length - 4) + phone.slice(-4);
}

/**
 * Mask email address for logging
 * @param {string} email - Email address to mask
 * @returns {string} Masked email address
 */
function maskEmail(email) {
  if (!email || !email.includes('@')) return '***@***';
  const [local, domain] = email.split('@');
  return local.slice(0, 2) + '***@' + domain;
}

module.exports = {
  formatTemplate,
  sendSms,
  sendEmail,
};
