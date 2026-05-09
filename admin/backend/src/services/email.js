const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: parseInt(process.env.SMTP_PORT || '587') === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function sendLoginAlert({ adminEmail, ip, userAgent, timestamp }) {
  if (!process.env.SMTP_HOST) {
    logger.warn('SMTP not configured, skipping login alert email');
    return;
  }
  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.SMTP_FROM_EMAIL,
      to: adminEmail,
      subject: 'Nelo.tv Admin: Connexion détectée',
      html: `
        <h2>Connexion admin détectée</h2>
        <p><strong>Date:</strong> ${timestamp}</p>
        <p><strong>IP:</strong> ${ip}</p>
        <p><strong>User-Agent:</strong> ${userAgent || 'unknown'}</p>
        <hr>
        <p style="color:red">Si ce n'est pas vous, changez immédiatement votre mot de passe et contactez votre hébergeur.</p>
      `
    });
    logger.info('Login alert email sent', { to: adminEmail });
  } catch (error) {
    logger.error('Failed to send login alert email', { error: error.message });
    // Don't throw — email failure should not block login
  }
}

module.exports = { sendLoginAlert };
