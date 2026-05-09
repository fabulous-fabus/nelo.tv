const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { prisma } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const crypto = require('../utils/crypto');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// Validation schemas
const updateSettingsSchema = z.object({
  brandName: z.string().min(1).max(100).optional(),
  logoUrl: z.string().url().optional(),
  smsTemplates: z.record(z.string()).optional(),
  emailTemplates: z.record(z.string()).optional(),
  xtreamUrl: z.string().url().optional(),
});

const credentialsSchema = z.object({
  twilioAccountSid: z.string().optional(),
  twilioAuthToken: z.string().optional(),
  twilioFromNumber: z.string().optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().min(1).max(65535).optional(),
  smtpUser: z.string().optional(),
  smtpPass: z.string().optional(),
});

const revealXtreamSchema = z.object({
  password: z.string(),
});

// GET /api/settings
router.get('/', async (req, res) => {
  try {
    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
      include: { settings: true },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND().details);
    }

    // Return safe settings with masked sensitive fields
    res.json({
      brandName: vendor.brandName,
      logoUrl: vendor.logoUrl,
      isTotpEnabled: vendor.isTotpEnabled,
      sessionTimeoutSecs: vendor.settings?.sessionTimeoutSecs || 28800,
      twilio: vendor.settings?.twilioAccountSid ? {
        accountSid: vendor.settings.twilioAccountSid,
        authToken: '***',
        fromNumber: vendor.settings.twilioFromNumber,
      } : null,
      smtp: vendor.settings?.smtpHostEnc ? {
        host: '***',
        port: '***',
        user: '***',
        pass: '***',
      } : null,
      xtreamUrlConfigured: !!vendor.xtreamUrlEnc,
      smsTemplates: vendor.smsTemplates || {},
      emailTemplates: vendor.emailTemplates || {},
    });
  } catch (error) {
    logger.error('Get settings error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// PATCH /api/settings
router.patch('/', verifyCsrf, async (req, res) => {
  try {
    const data = updateSettingsSchema.parse(req.body);

    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND().details);
    }

    // Prepare update data
    const updateData = {};

    if (data.brandName !== undefined) {
      updateData.brandName = data.brandName;
    }

    if (data.logoUrl !== undefined) {
      updateData.logoUrl = data.logoUrl;
    }

    if (data.smsTemplates !== undefined) {
      updateData.smsTemplates = data.smsTemplates;
    }

    if (data.emailTemplates !== undefined) {
      updateData.emailTemplates = data.emailTemplates;
    }

    if (data.xtreamUrl !== undefined) {
      try {
        updateData.xtreamUrlEnc = crypto.encryptToString(data.xtreamUrl);
      } catch (error) {
        logger.error('Xtream URL encryption failed', { error: error.message });
        return res.status(500).json(Errors.INTERNAL_ERROR().details);
      }
    }

    // Update vendor
    const updatedVendor = await prisma.vendor.update({
      where: { id: req.vendorId },
      data: updateData,
      include: { settings: true },
    });

    // Audit log
    const changedFields = Object.keys(updateData);
    await prisma.auditLog.create({
      data: {
        vendorId: req.vendorId,
        action: 'settings_updated',
        entityType: 'Vendor',
        entityId: req.vendorId,
        metadata: { changedFields },
        ipAddress: req.ip,
      },
    });

    logger.info('Settings updated', { vendorId: req.vendorId, changedFields });

    // Return safe response
    res.json({
      brandName: updatedVendor.brandName,
      logoUrl: updatedVendor.logoUrl,
      isTotpEnabled: updatedVendor.isTotpEnabled,
      sessionTimeoutSecs: updatedVendor.settings?.sessionTimeoutSecs || 28800,
      xtreamUrlConfigured: !!updatedVendor.xtreamUrlEnc,
      smsTemplates: updatedVendor.smsTemplates || {},
      emailTemplates: updatedVendor.emailTemplates || {},
      message: 'Settings updated successfully',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Update settings error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// PATCH /api/settings/credentials
router.patch('/credentials', verifyCsrf, async (req, res) => {
  try {
    const data = credentialsSchema.parse(req.body);

    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND().details);
    }

    // Get or create VendorSettings
    let settings = await prisma.vendorSettings.findUnique({
      where: { vendorId: req.vendorId },
    });

    if (!settings) {
      settings = await prisma.vendorSettings.create({
        data: { vendorId: req.vendorId },
      });
    }

    // Prepare update data
    const updateData = {};
    const changedFields = [];

    if (data.twilioAccountSid !== undefined) {
      updateData.twilioAccountSid = data.twilioAccountSid;
      changedFields.push('twilioAccountSid');
    }

    if (data.twilioAuthToken !== undefined) {
      try {
        updateData.twilioAuthTokenEnc = crypto.encryptToString(data.twilioAuthToken);
        changedFields.push('twilioAuthToken');
      } catch (error) {
        logger.error('Twilio token encryption failed', { error: error.message });
        return res.status(500).json(Errors.INTERNAL_ERROR().details);
      }
    }

    if (data.twilioFromNumber !== undefined) {
      updateData.twilioFromNumber = data.twilioFromNumber;
      changedFields.push('twilioFromNumber');
    }

    if (data.smtpHost !== undefined) {
      try {
        updateData.smtpHostEnc = crypto.encryptToString(data.smtpHost);
        changedFields.push('smtpHost');
      } catch (error) {
        logger.error('SMTP host encryption failed', { error: error.message });
        return res.status(500).json(Errors.INTERNAL_ERROR().details);
      }
    }

    if (data.smtpPort !== undefined) {
      try {
        updateData.smtpPortEnc = crypto.encryptToString(String(data.smtpPort));
        changedFields.push('smtpPort');
      } catch (error) {
        logger.error('SMTP port encryption failed', { error: error.message });
        return res.status(500).json(Errors.INTERNAL_ERROR().details);
      }
    }

    if (data.smtpUser !== undefined) {
      try {
        updateData.smtpUserEnc = crypto.encryptToString(data.smtpUser);
        changedFields.push('smtpUser');
      } catch (error) {
        logger.error('SMTP user encryption failed', { error: error.message });
        return res.status(500).json(Errors.INTERNAL_ERROR().details);
      }
    }

    if (data.smtpPass !== undefined) {
      try {
        updateData.smtpPassEnc = crypto.encryptToString(data.smtpPass);
        changedFields.push('smtpPass');
      } catch (error) {
        logger.error('SMTP password encryption failed', { error: error.message });
        return res.status(500).json(Errors.INTERNAL_ERROR().details);
      }
    }

    // Update settings only if there are changes
    if (changedFields.length > 0) {
      await prisma.vendorSettings.update({
        where: { vendorId: req.vendorId },
        data: updateData,
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          vendorId: req.vendorId,
          action: 'credentials_updated',
          entityType: 'VendorSettings',
          entityId: settings.id,
          metadata: { changedFields },
          ipAddress: req.ip,
        },
      });

      logger.info('Credentials updated', { vendorId: req.vendorId, changedFields });
    }

    res.json({ message: 'Credentials updated successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Update credentials error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

// POST /api/settings/xtream-url/reveal
router.post('/xtream-url/reveal', verifyCsrf, async (req, res) => {
  try {
    const { password } = revealXtreamSchema.parse(req.body);

    const vendor = await prisma.vendor.findUnique({
      where: { id: req.vendorId },
    });

    if (!vendor) {
      return res.status(404).json(Errors.NOT_FOUND().details);
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(password, vendor.passwordHash);
    if (!passwordMatch) {
      logger.warn('Invalid password for xtream URL reveal', { vendorId: req.vendorId, ip: req.ip });
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Invalid password' }).details);
    }

    // Check if xtream URL is configured
    if (!vendor.xtreamUrlEnc) {
      return res.status(404).json(Errors.NOT_FOUND({ reason: 'Xtream URL not configured' }).details);
    }

    // Decrypt xtream URL
    let xtreamUrl;
    try {
      xtreamUrl = crypto.decryptFromString(vendor.xtreamUrlEnc);
    } catch (error) {
      logger.error('Xtream URL decryption failed', { error: error.message, vendorId: req.vendorId });
      return res.status(500).json(Errors.INTERNAL_ERROR().details);
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        vendorId: req.vendorId,
        action: 'xtream_url_revealed',
        entityType: 'Vendor',
        entityId: req.vendorId,
        metadata: { revealed_at: new Date() },
        ipAddress: req.ip,
      },
    });

    logger.info('Xtream URL revealed', { vendorId: req.vendorId });

    res.json({ xtreamUrl });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json(Errors.BAD_REQUEST({ errors: error.errors }).details);
    }
    logger.error('Reveal xtream URL error', { error: error.message });
    res.status(500).json(Errors.INTERNAL_ERROR().details);
  }
});

module.exports = router;
