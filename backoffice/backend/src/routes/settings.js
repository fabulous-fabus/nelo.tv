const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { prisma, withVendorContext } = require('../config/prisma');
const { verifyAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const crypto = require('../utils/crypto');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();
router.use(verifyAuth);

// Constants
const DEFAULT_SESSION_TIMEOUT_SECS = 28800;

// Helper functions
function encryptField(value, fieldName) {
  if (!value) return null;
  try {
    return crypto.encryptToString(value);
  } catch (error) {
    logger.error('Field encryption failed', { field: fieldName, error: error.message });
    throw Errors.INTERNAL_ERROR('Failed to encrypt ' + fieldName);
  }
}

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
  password: z.string().min(1).max(255),
});

// GET /api/settings
router.get('/', async (req, res) => {
  try {
    return await withVendorContext(req.vendorId, async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { id: req.vendorId },
        include: { settings: true },
      });

      if (!vendor) {
        const err = Errors.NOT_FOUND();
        return res.status(err.statusCode).json({
          code: 'NOT_FOUND',
          message: err.message,
          details: err.details,
        });
      }

      // Return safe settings with masked sensitive fields
      res.json({
        brandName: vendor.brandName,
        logoUrl: vendor.logoUrl,
        isTotpEnabled: vendor.isTotpEnabled,
        sessionTimeoutSecs: vendor.settings?.sessionTimeoutSecs || DEFAULT_SESSION_TIMEOUT_SECS,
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
    });
  } catch (error) {
    logger.error('Get settings error', { error: error.message });
    const err = Errors.INTERNAL_ERROR();
    res.status(err.statusCode).json({
      code: 'INTERNAL_ERROR',
      message: err.message,
      details: err.details,
    });
  }
});

// PATCH /api/settings
router.patch('/', verifyCsrf, async (req, res) => {
  try {
    const data = updateSettingsSchema.parse(req.body);

    return await withVendorContext(req.vendorId, async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { id: req.vendorId },
      });

      if (!vendor) {
        const err = Errors.NOT_FOUND();
        return res.status(err.statusCode).json({
          code: 'NOT_FOUND',
          message: err.message,
          details: err.details,
        });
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
          const err = Errors.INTERNAL_ERROR();
          return res.status(err.statusCode).json({
            code: 'INTERNAL_ERROR',
            message: err.message,
            details: err.details,
          });
        }
      }

      // Update vendor
      const updatedVendor = await tx.vendor.update({
        where: { id: req.vendorId },
        data: updateData,
        include: { settings: true },
      });

      // Audit log
      const changedFields = Object.keys(updateData);
      await tx.auditLog.create({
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
        sessionTimeoutSecs: updatedVendor.settings?.sessionTimeoutSecs || DEFAULT_SESSION_TIMEOUT_SECS,
        xtreamUrlConfigured: !!updatedVendor.xtreamUrlEnc,
        smsTemplates: updatedVendor.smsTemplates || {},
        emailTemplates: updatedVendor.emailTemplates || {},
        message: 'Settings updated successfully',
      });
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const err = Errors.BAD_REQUEST({ errors: error.errors });
      return res.status(err.statusCode).json({
        code: 'BAD_REQUEST',
        message: err.message,
        details: err.details,
      });
    }
    logger.error('Update settings error', { error: error.message });
    const err = Errors.INTERNAL_ERROR();
    res.status(err.statusCode).json({
      code: 'INTERNAL_ERROR',
      message: err.message,
      details: err.details,
    });
  }
});

// PATCH /api/settings/credentials
router.patch('/credentials', verifyCsrf, async (req, res) => {
  try {
    const data = credentialsSchema.parse(req.body);

    return await withVendorContext(req.vendorId, async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { id: req.vendorId },
      });

      if (!vendor) {
        const err = Errors.NOT_FOUND();
        return res.status(err.statusCode).json({
          code: 'NOT_FOUND',
          message: err.message,
          details: err.details,
        });
      }

      // Get or create VendorSettings
      let settings = await tx.vendorSettings.findUnique({
        where: { vendorId: req.vendorId },
      });

      if (!settings) {
        settings = await tx.vendorSettings.create({
          data: { vendorId: req.vendorId },
        });
      }

      // Prepare update data using encryptField helper
      const updateData = {};
      const changedFields = [];

      if (data.twilioAccountSid !== undefined) {
        updateData.twilioAccountSid = data.twilioAccountSid;
        changedFields.push('twilioAccountSid');
      }

      if (data.twilioAuthToken !== undefined) {
        updateData.twilioAuthTokenEnc = encryptField(data.twilioAuthToken, 'twilioAuthToken');
        changedFields.push('twilioAuthToken');
      }

      if (data.twilioFromNumber !== undefined) {
        updateData.twilioFromNumber = data.twilioFromNumber;
        changedFields.push('twilioFromNumber');
      }

      if (data.smtpHost !== undefined) {
        updateData.smtpHostEnc = encryptField(data.smtpHost, 'smtpHost');
        changedFields.push('smtpHost');
      }

      if (data.smtpPort !== undefined) {
        updateData.smtpPortEnc = encryptField(String(data.smtpPort), 'smtpPort');
        changedFields.push('smtpPort');
      }

      if (data.smtpUser !== undefined) {
        updateData.smtpUserEnc = encryptField(data.smtpUser, 'smtpUser');
        changedFields.push('smtpUser');
      }

      if (data.smtpPass !== undefined) {
        updateData.smtpPassEnc = encryptField(data.smtpPass, 'smtpPass');
        changedFields.push('smtpPass');
      }

      // Update settings only if there are changes
      if (changedFields.length > 0) {
        await tx.vendorSettings.update({
          where: { vendorId: req.vendorId },
          data: updateData,
        });

        // Audit log
        await tx.auditLog.create({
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
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const err = Errors.BAD_REQUEST({ errors: error.errors });
      return res.status(err.statusCode).json({
        code: 'BAD_REQUEST',
        message: err.message,
        details: err.details,
      });
    }
    logger.error('Update credentials error', { error: error.message });
    const err = Errors.INTERNAL_ERROR();
    res.status(err.statusCode).json({
      code: 'INTERNAL_ERROR',
      message: err.message,
      details: err.details,
    });
  }
});

// POST /api/settings/xtream-url/reveal
router.post('/xtream-url/reveal', verifyCsrf, async (req, res) => {
  try {
    const { password } = revealXtreamSchema.parse(req.body);

    return await withVendorContext(req.vendorId, async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { id: req.vendorId },
      });

      if (!vendor) {
        const err = Errors.NOT_FOUND();
        return res.status(err.statusCode).json({
          code: 'NOT_FOUND',
          message: err.message,
          details: err.details,
        });
      }

      // Verify password
      const passwordMatch = await bcrypt.compare(password, vendor.passwordHash);
      if (!passwordMatch) {
        logger.warn('Invalid password for xtream URL reveal', { vendorId: req.vendorId, ip: req.ip });
        const err = Errors.UNAUTHORIZED({ reason: 'Invalid password' });
        return res.status(err.statusCode).json({
          code: 'UNAUTHORIZED',
          message: err.message,
          details: err.details,
        });
      }

      // Check if xtream URL is configured
      if (!vendor.xtreamUrlEnc) {
        const err = Errors.NOT_FOUND({ reason: 'Xtream URL not configured' });
        return res.status(err.statusCode).json({
          code: 'NOT_FOUND',
          message: err.message,
          details: err.details,
        });
      }

      // Decrypt xtream URL
      let xtreamUrl;
      try {
        xtreamUrl = crypto.decryptFromString(vendor.xtreamUrlEnc);
      } catch (error) {
        logger.error('Xtream URL decryption failed', { error: error.message, vendorId: req.vendorId });
        const err = Errors.INTERNAL_ERROR();
        return res.status(err.statusCode).json({
          code: 'INTERNAL_ERROR',
          message: err.message,
          details: err.details,
        });
      }

      // Audit log
      await tx.auditLog.create({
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
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const err = Errors.BAD_REQUEST({ errors: error.errors });
      return res.status(err.statusCode).json({
        code: 'BAD_REQUEST',
        message: err.message,
        details: err.details,
      });
    }
    logger.error('Reveal xtream URL error', { error: error.message });
    const err = Errors.INTERNAL_ERROR();
    res.status(err.statusCode).json({
      code: 'INTERNAL_ERROR',
      message: err.message,
      details: err.details,
    });
  }
});

module.exports = router;
