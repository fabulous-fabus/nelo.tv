const { Errors } = require('../utils/errors');

const verifyCsrf = (req, res, next) => {
  // Skip for GET requests
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const csrfToken = req.headers['x-csrf-token'] || req.body._csrf;
  const cookieToken = req.cookies.csrf_token;

  if (!csrfToken || !cookieToken || csrfToken !== cookieToken) {
    return res.status(403).json(Errors.FORBIDDEN({ reason: 'CSRF token invalid' }).details);
  }

  next();
};

module.exports = { verifyCsrf };
