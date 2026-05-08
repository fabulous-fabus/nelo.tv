# Nelo TV API

A robust, production-ready streaming service backend with enterprise-grade security, JWT authentication, subscription management, and Xtream proxy integration.

## Features

- **JWT Authentication**: Secure Bearer token-based authentication with access/refresh token flow
- **Subscription Management**: Complete subscription lifecycle with expiration tracking and auto-renewal
- **Token Blacklist**: Redis-backed token revocation system for secure logout
- **Rate Limiting**: Configurable per-IP rate limiting to prevent abuse (100 req/15 min default)
- **Brute Force Protection**: Fibonacci backoff strategy for login attempts (5 attempts, 15 min block)
- **Xtream Proxy**: Seamless integration with Xtream API for channel and stream management
- **HMAC-Signed URLs**: Cryptographically signed stream URLs with 4-hour expiration
- **AES-256-GCM Encryption**: End-to-end encryption for sensitive data at rest
- **Security Headers**: Helmet.js for HSTS, CSP, X-Frame-Options, and XSS protection
- **Comprehensive Logging**: Winston logger with debug, info, warn, and error levels
- **Health Checks**: Built-in health endpoints for Docker/Kubernetes orchestration

## Tech Stack

- **Runtime**: Node.js 18+ with Express.js
- **Database**: PostgreSQL 15 with Prisma ORM
- **Caching**: Redis 7 for sessions, channels, and token blacklist
- **Authentication**: JWT (jsonwebtoken) with HS256 algorithm
- **Encryption**: bcryptjs for password hashing, AES-256-GCM for data encryption
- **Security**: Helmet.js, express-rate-limit, express-brute with Redis store
- **HTTP Client**: Axios for Xtream API calls
- **Logging**: Winston logger
- **Testing**: Jest with Supertest
- **Container**: Docker with multi-stage builds, non-root user

## Quick Start

### Prerequisites

- Node.js 18 or higher
- npm 9 or higher
- Docker and Docker Compose (recommended)

### 1. Clone Repository

```bash
git clone <repository-url>
cd nelo-tv
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Setup

Copy the example environment file and configure:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Application
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://nelo_user:nelo_password@localhost:5432/nelo_db

# Redis
REDIS_URL=redis://localhost:6379

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET=your_jwt_secret_key_change_in_production
JWT_ALGORITHM=HS256

# Encryption (must be exactly 32 bytes, base64 or hex)
ENCRYPTION_KEY=your_encryption_key_32_bytes_long

# CORS Origins
CORS_ORIGINS=http://localhost:3000,http://localhost:3001

# Logging
LOG_LEVEL=info

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Brute Force Protection
BRUTE_FORCE_MAX_ATTEMPTS=5
BRUTE_FORCE_RESET_MS=900000

# Proxy
PROXY_BASE_URL=http://localhost:3000/proxy/stream
```

### 4. Database Setup with Docker Compose

The easiest way to get started is with Docker Compose, which spins up PostgreSQL, Redis, and the API server:

```bash
docker-compose up -d
```

This will:
- Start PostgreSQL on port 5432
- Start Redis on port 6379
- Start the API on port 3000

### 5. Run Migrations

Apply database schema:

```bash
npm run migrate
```

For development with automatic migration creation:

```bash
npm run migrate:dev
```

### 6. Seed Database (Optional)

Populate with test data:

```bash
npm run seed
```

### 7. Start Development Server

```bash
npm run dev
```

The API will be available at `http://localhost:3000`

### 8. Production Build

```bash
npm run build
npm start
```

## API Endpoints Summary

| Method | Endpoint | Authentication | Purpose |
|--------|----------|-----------------|---------|
| POST | `/auth/login` | No | User login with username/password |
| POST | `/auth/refresh` | No | Refresh access token |
| POST | `/auth/logout` | Yes | Logout and blacklist token |
| GET | `/api/channels` | Yes | Get list of channels (cached) |
| GET | `/api/stream/:channel_id` | Yes | Get HMAC-signed stream URL |
| GET | `/api/user_info` | Yes | Get subscription and account info |
| GET | `/api/health` | No | Health check endpoint |

See [API.md](./API.md) for complete endpoint documentation.

## Security Features Checklist

- [x] **HTTPS/TLS Ready**: Full Docker support for SSL/TLS termination via reverse proxy
- [x] **JWT Tokens**: Secure, stateless authentication with configurable expiration
- [x] **Token Blacklist**: Redis-backed revocation for logout and token refresh
- [x] **Password Hashing**: bcryptjs with automatic salt generation
- [x] **Encryption**: AES-256-GCM for sensitive data in database
- [x] **CORS Protection**: Whitelist-based origin validation
- [x] **Rate Limiting**: Per-IP request throttling (configurable)
- [x] **Brute Force Protection**: Exponential backoff on failed login attempts
- [x] **Security Headers**: HSTS, CSP, X-Frame-Options via Helmet.js
- [x] **Input Validation**: Comprehensive request validation in all endpoints
- [x] **SQL Injection Prevention**: Prisma ORM with parameterized queries
- [x] **XSS Protection**: JSON responses with proper Content-Type headers
- [x] **Audit Logging**: Detailed logging of all authentication events
- [x] **Non-Root Docker User**: Principle of least privilege in container

## Deployment

### Docker Deployment

The application includes a production-ready Dockerfile with:
- Multi-stage builds for minimal image size
- Non-root user (nodejs:1001) for security
- Health checks for orchestration
- dumb-init for proper signal handling

Build the image:

```bash
docker build -t nelo-tv-api:1.0.0 .
```

### Environment Variables for Production

For production deployment, ensure these environment variables are properly configured:

```bash
# Generate secure JWT secret
JWT_SECRET=$(openssl rand -base64 32)

# Generate secure encryption key (32 bytes)
ENCRYPTION_KEY=$(openssl rand -hex 32)

# Use proper database URL for production
DATABASE_URL=postgresql://prod_user:secure_password@db.example.com:5432/nelo_prod

# Use production Redis instance
REDIS_URL=redis://redis.example.com:6379

# Set CORS to your frontend domains
CORS_ORIGINS=https://app.example.com,https://admin.example.com

# Increase rate limits for production
RATE_LIMIT_MAX_REQUESTS=200
```

### SSL/TLS Configuration

For production, use a reverse proxy (nginx, HAProxy, or AWS ALB) to handle SSL/TLS:

```nginx
# Example nginx configuration
server {
    listen 443 ssl http2;
    server_name api.example.com;

    ssl_certificate /etc/ssl/certs/certificate.pem;
    ssl_certificate_key /etc/ssl/private/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Testing

Run the test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Tests use Jest with Supertest for HTTP assertions. Test files are located in the `tests/` directory.

## Logging

The application uses Winston logger with configurable levels:

```javascript
// In your code
const logger = require('./utils/logger');

logger.debug('Debug message');
logger.info('Info message');
logger.warn('Warning message');
logger.error('Error message');
```

Logs are output to:
- **Console**: All levels in development
- **File**: `logs/` directory with daily rotation (production)
- **Format**: JSON with timestamp, level, message, and metadata

Configure log level via environment:

```bash
LOG_LEVEL=debug    # Most verbose
LOG_LEVEL=info     # Standard
LOG_LEVEL=warn     # Warnings and errors only
LOG_LEVEL=error    # Errors only
```

## Subscription Expiration Alerts

The API includes intelligent subscription expiration alerts based on subscription duration:

| Duration | Alert Threshold | Purpose |
|----------|-----------------|---------|
| 1-30 days | 3 days before | Short-term reminder |
| 31-90 days | 7 days before | Reasonable notice |
| 91-180 days | 7 days before | Reasonable notice |
| 365 days | 14 days before | Annual subscription reminder |

When an alert is active, the `/api/user_info` endpoint returns:

```json
{
  "alert": true,
  "alert_message": "Your subscription expires in 3 day(s)",
  "days_remaining": 3
}
```

The alert system supports both English and French messages.

## Project Structure

```
nelo-tv/
├── src/
│   ├── index.js                 # Entry point
│   ├── app.js                   # Express app setup
│   ├── server.js                # Server initialization
│   ├── routes/
│   │   ├── auth.js              # Authentication endpoints
│   │   └── content.js           # Content/stream endpoints
│   ├── middleware/
│   │   ├── security.js          # Security middleware (Helmet, CORS, rate limit)
│   │   ├── verifyToken.js       # JWT token verification
│   │   ├── errorHandler.js      # Global error handler
│   │   └── bruteForce.js        # Brute force protection
│   ├── services/
│   │   ├── jwt.js               # JWT token generation/verification
│   │   ├── subscription.js      # Subscription management
│   │   ├── cache.js             # Redis cache operations
│   │   ├── crypto.js            # AES-256-GCM encryption
│   │   ├── xtream.js            # Xtream API integration
│   │   └── hmac.js              # HMAC URL signing
│   ├── models/
│   │   ├── user.js              # User model
│   │   └── subscription.js      # Subscription model
│   ├── config/
│   │   ├── database.js          # Prisma client
│   │   └── redis.js             # Redis client
│   └── utils/
│       ├── logger.js            # Winston logger
│       └── errors.js            # Error definitions
├── prisma/
│   ├── schema.prisma            # Database schema
│   └── seed.js                  # Database seed script
├── tests/                       # Jest test files
├── Dockerfile                   # Production Docker image
├── docker-compose.yml           # Local development stack
├── package.json                 # Dependencies
└── README.md                    # This file
```

## License

MIT License - See LICENSE file for details

## Support

For issues, feature requests, or questions:
1. Check existing issues on the repository
2. Create a detailed issue with reproduction steps
3. Include logs and relevant environment information
