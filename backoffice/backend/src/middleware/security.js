const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const corsOptions = {
  origin: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(','),
  credentials: true,
  optionsSuccessStatus: 200,
};

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP',
  skip: (req) => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test',
});

module.exports = {
  helmet: helmet(),
  cors: cors(corsOptions),
  limiter,
};
