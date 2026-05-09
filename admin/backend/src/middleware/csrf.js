const { Errors } = require('../utils/errors');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

module.exports = function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies?.csrf_token;
  if (!headerToken || !cookieToken || headerToken !== cookieToken) {
    const err = Errors.FORBIDDEN('Invalid CSRF token');
    return res.status(err.statusCode).json({ code: 'FORBIDDEN', message: err.message });
  }
  next();
};
