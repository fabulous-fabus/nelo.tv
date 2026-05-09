const jwt = require('jsonwebtoken');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

module.exports = function verifyAuth(req, res, next) {
  const token = req.cookies?.access_token;
  if (!token) {
    const err = Errors.UNAUTHORIZED('Authentication required');
    return res.status(err.statusCode).json({ code: 'UNAUTHORIZED', message: err.message });
  }

  try {
    const payload = jwt.verify(token, process.env.ADMIN_JWT_SECRET);
    req.adminId = payload.adminId;
    req.sessionId = payload.sessionId;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ code: 'SESSION_EXPIRED', message: 'Session expired. Please log in again.' });
    }
    logger.warn('Invalid admin token', { error: error.message });
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid token' });
  }
};
