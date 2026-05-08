const jwt = require('jsonwebtoken');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const verifyAuth = (req, res, next) => {
  try {
    const token = req.cookies.access_token;
    if (!token) {
      return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'No token provided' }).details);
    }

    const decoded = jwt.verify(token, process.env.BACKOFFICE_JWT_SECRET);
    req.vendorId = decoded.vendorId;
    req.token = token;
    next();
  } catch (error) {
    logger.warn('Auth verification failed', { error: error.message });
    return res.status(401).json(Errors.UNAUTHORIZED({ reason: 'Invalid token' }).details);
  }
};

module.exports = { verifyAuth };
