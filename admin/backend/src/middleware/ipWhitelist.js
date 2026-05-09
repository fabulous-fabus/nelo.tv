const logger = require('../utils/logger');

const WHITELIST = (process.env.ADMIN_WHITELIST_IPS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

module.exports = function ipWhitelist(req, res, next) {
  if (WHITELIST.length === 0) return next(); // dev mode: no restriction
  const ip = req.ip || req.connection.remoteAddress;
  if (!WHITELIST.includes(ip)) {
    logger.warn('Blocked request from non-whitelisted IP', { ip });
    return res.status(403).json({ code: 'FORBIDDEN', message: 'Access denied from this IP' });
  }
  next();
};
