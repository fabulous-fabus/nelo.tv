require('dotenv').config();

const app = require('./app');
const logger = require('./utils/logger');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Get PORT from environment
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Determine if HTTPS should be used
const certKeyPath = path.join(__dirname, '../certs/key.pem');
const certPath = path.join(__dirname, '../certs/cert.pem');
const useHttps = NODE_ENV === 'production' && fs.existsSync(certKeyPath) && fs.existsSync(certPath);

// Create server
let server;
if (useHttps) {
  const sslOptions = {
    key: fs.readFileSync(certKeyPath),
    cert: fs.readFileSync(certPath),
  };
  server = https.createServer(sslOptions, app);
  logger.info('Starting HTTPS server');
} else {
  server = http.createServer(app);
  logger.info('Starting HTTP server');
}

// Start server
server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT} [${NODE_ENV}]`);
});

// Handle SIGTERM signal for graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

module.exports = server;
