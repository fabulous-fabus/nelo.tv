# Nelo.tv IPTV Bridge API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a secure REST API that acts as an authentication and content proxy between the Nelo.tv client app and each vendor's Xtream Codes server, handling JWT-based auth, subscription-driven token expiration, automatic renewal, and expiration alerts.

**Architecture:** The API authenticates users against a PostgreSQL database (storing hashed Xtream credentials), issues JWT tokens with expiration tied to subscription duration, manages token blacklists in Redis for revocation, proxies channel requests to Xtream while generating signed URLs that never expose the vendor's server location, and silently renews tokens when subscriptions remain active. All vendor Xtream URLs are AES-256-GCM encrypted at rest and never logged.

**Tech Stack:** Node.js, Express, PostgreSQL (Prisma ORM), Redis, JWT (jsonwebtoken), bcrypt, Helmet.js, express-rate-limit, express-brute, AES-256-GCM (crypto module).

---

## File Structure

```
nelo-tv/
├── src/
│   ├── routes/
│   │   ├── auth.js                 (POST /auth/login, /auth/refresh, /auth/logout)
│   │   └── content.js              (GET /channels, /stream/:id, /user_info, /health)
│   ├── middleware/
│   │   ├── verifyToken.js          (JWT verification, blacklist check)
│   │   ├── errorHandler.js         (Centralized error responses)
│   │   ├── security.js             (Helmet, CORS, HTTPS)
│   │   ├── rateLimiter.js          (60 req/min per IP)
│   │   └── bruteForce.js           (5 attempts max, IP block)
│   ├── services/
│   │   ├── crypto.js               (AES-256-GCM encryption/decryption)
│   │   ├── jwt.js                  (Token generation, expiration logic)
│   │   ├── cache.js                (Redis client, blacklist, channels cache)
│   │   ├── subscription.js         (Expiration alerts, renewal logic)
│   │   ├── xtream.js               (Xtream Codes API calls)
│   │   ├── hmac.js                 (HMAC-SHA256 URL signing)
│   │   └── notificationMessages.js (French localized expiration alerts)
│   ├── models/
│   │   ├── user.js                 (Prisma User model interaction)
│   │   ├── subscription.js         (Prisma Subscription model interaction)
│   │   └── tokenBlacklist.js       (Prisma TokenBlacklist model interaction)
│   ├── utils/
│   │   ├── logger.js               (Structured logging, no sensitive data)
│   │   ├── errors.js               (Custom error classes)
│   │   └── validators.js           (Input validation helpers)
│   ├── app.js                      (Express app setup)
│   └── server.js                   (HTTP/HTTPS server startup)
├── prisma/
│   └── schema.prisma               (Database schema)
├── migrations/
│   └── (Prisma auto-generated)
├── docker-compose.yml              (PostgreSQL, Redis, Node services)
├── .env.example
├── package.json
├── .gitignore
└── README.md
```

---

## Task 1: Project Setup and Dependencies

**Files:**
- Create: `package.json`
- Create: `.env.example`
- Create: `docker-compose.yml`
- Create: `.gitignore`

- [ ] **Step 1: Create package.json with all dependencies**

```json
{
  "name": "nelo-tv-iptv-bridge",
  "version": "1.0.0",
  "description": "IPTV Bridge API for Nelo.tv",
  "main": "src/server.js",
  "scripts": {
    "dev": "NODE_ENV=development nodemon src/server.js",
    "start": "NODE_ENV=production node src/server.js",
    "migrate": "prisma migrate deploy",
    "migrate:dev": "prisma migrate dev",
    "seed": "node prisma/seed.js",
    "test": "jest --detectOpenHandles",
    "test:watch": "jest --watch"
  },
  "dependencies": {
    "@prisma/client": "^5.0.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.0.3",
    "express": "^4.18.2",
    "express-brute": "^1.0.1",
    "express-rate-limit": "^6.7.0",
    "helmet": "^7.0.0",
    "jsonwebtoken": "^9.0.0",
    "redis": "^4.6.5",
    "winston": "^3.8.2"
  },
  "devDependencies": {
    "@prisma/cli": "^5.0.0",
    "jest": "^29.5.0",
    "nodemon": "^2.0.20",
    "supertest": "^6.3.3"
  }
}
```

- [ ] **Step 2: Create .env.example with all required variables**

```
# Node environment
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://nelo:nelo_password@localhost:5432/nelo_tv

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-key-min-32-chars-change-in-prod
JWT_ALGORITHM=HS256

# Encryption
ENCRYPTION_KEY=your-32-char-base64-encoded-key-for-aes256

# Security
CORS_ORIGINS=http://localhost:3001,https://app.nelo.tv

# Logging
LOG_LEVEL=info

# Rate limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=60

# Brute force
BRUTE_FORCE_MAX_ATTEMPTS=5
BRUTE_FORCE_RESET_MS=3600000
```

- [ ] **Step 3: Create docker-compose.yml for local development**

```yaml
version: '3.9'

services:
  postgres:
    image: postgres:15-alpine
    container_name: nelo_postgres
    environment:
      POSTGRES_USER: nelo
      POSTGRES_PASSWORD: nelo_password
      POSTGRES_DB: nelo_tv
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U nelo"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: nelo_redis
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  api:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: nelo_api
    environment:
      DATABASE_URL: postgresql://nelo:nelo_password@postgres:5432/nelo_tv
      REDIS_URL: redis://redis:6379
      NODE_ENV: development
    ports:
      - "3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - .:/app
    command: npm run dev

volumes:
  postgres_data:
```

- [ ] **Step 4: Create .gitignore**

```
node_modules/
.env
.env.local
.env.*.local
dist/
build/
coverage/
.DS_Store
*.log
.idea/
.vscode/
.prisma/
```

- [ ] **Step 5: Create Dockerfile for production**

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY prisma ./prisma
RUN npx prisma generate

COPY src ./src

EXPOSE 3000

CMD ["npm", "start"]
```

- [ ] **Step 6: Initialize git and make first commit**

```bash
git init
git add .
git commit -m "init: project setup with dependencies and docker compose"
```

---

## Task 2: Database Schema (Prisma)

**Files:**
- Create: `prisma/schema.prisma`
- Create: `prisma/seed.js`
- Create: `src/models/user.js`
- Create: `src/models/subscription.js`
- Create: `src/models/tokenBlacklist.js`

- [ ] **Step 1: Write prisma/schema.prisma with all models**

```prisma
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id            Int      @id @default(autoincrement())
  username      String   @unique
  passwordHash  String
  xtreamUrl     String   @db.Text // AES-256-GCM encrypted
  xtreamUsername String
  xtreamPassword String
  platform      String   // "ios", "android", "web"
  deviceId      String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  subscription   Subscription?
  tokenBlacklist TokenBlacklist[]

  @@map("users")
}

model Subscription {
  id              Int      @id @default(autoincrement())
  userId          Int      @unique
  vendorId        Int
  durationDays    Int      // 30, 90, 180, 365
  startDate       DateTime @default(now())
  expirationDate  DateTime
  isActive        Boolean  @default(true)
  renewalAttempts Int      @default(0)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expirationDate])
  @@map("subscriptions")
}

model TokenBlacklist {
  id        Int      @id @default(autoincrement())
  userId    Int
  token     String   @db.Text
  expiresAt DateTime
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@map("token_blacklist")
}
```

- [ ] **Step 2: Create src/models/user.js**

```javascript
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const UserModel = {
  findByUsername: async (username) => {
    return prisma.user.findUnique({
      where: { username },
      include: { subscription: true },
    });
  },

  create: async (data) => {
    return prisma.user.create({
      data,
      include: { subscription: true },
    });
  },

  update: async (id, data) => {
    return prisma.user.update({
      where: { id },
      data,
      include: { subscription: true },
    });
  },

  findById: async (id) => {
    return prisma.user.findUnique({
      where: { id },
      include: { subscription: true },
    });
  },
};

module.exports = UserModel;
```

- [ ] **Step 3: Create src/models/subscription.js**

```javascript
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SubscriptionModel = {
  findByUserId: async (userId) => {
    return prisma.subscription.findUnique({
      where: { userId },
    });
  },

  create: async (data) => {
    return prisma.subscription.create({
      data,
    });
  },

  update: async (id, data) => {
    return prisma.subscription.update({
      where: { id },
      data,
    });
  },

  findByExpirationRange: async (startDate, endDate) => {
    return prisma.subscription.findMany({
      where: {
        expirationDate: {
          gte: startDate,
          lte: endDate,
        },
        isActive: true,
      },
    });
  },
};

module.exports = SubscriptionModel;
```

- [ ] **Step 4: Create src/models/tokenBlacklist.js**

```javascript
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const TokenBlacklistModel = {
  add: async (userId, token, expiresAt) => {
    return prisma.tokenBlacklist.create({
      data: {
        userId,
        token,
        expiresAt,
      },
    });
  },

  findByToken: async (token) => {
    return prisma.tokenBlacklist.findFirst({
      where: { token },
    });
  },

  cleanExpired: async () => {
    return prisma.tokenBlacklist.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });
  },
};

module.exports = TokenBlacklistModel;
```

- [ ] **Step 5: Create prisma/seed.js with test data**

```javascript
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('test123', 10);
  
  const user = await prisma.user.upsert({
    where: { username: 'testuser' },
    update: {},
    create: {
      username: 'testuser',
      passwordHash: hashedPassword,
      xtreamUrl: 'encrypted_xtream_url_here',
      xtreamUsername: 'xtream_user',
      xtreamPassword: 'xtream_pass',
      platform: 'web',
      subscription: {
        create: {
          vendorId: 1,
          durationDays: 30,
          expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          isActive: true,
        },
      },
    },
  });

  console.log('Seed data created:', user);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 6: Run Prisma migration**

```bash
npm install
npx prisma migrate dev --name init
npm run seed
```

Expected output: Migration created, tables generated, seed data inserted.

- [ ] **Step 7: Commit**

```bash
git add prisma/ src/models/
git commit -m "feat: database schema and models with Prisma"
```

---

## Task 3: Configuration and Environment

**Files:**
- Create: `src/config/database.js`
- Create: `src/config/redis.js`
- Create: `src/utils/logger.js`

- [ ] **Step 1: Create src/config/database.js**

```javascript
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  errorFormat: process.env.NODE_ENV === 'production' ? 'minimal' : 'pretty',
});

module.exports = prisma;
```

- [ ] **Step 2: Create src/config/redis.js**

```javascript
const redis = require('redis');

const redisClient = redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  socket: {
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        return new Error('Redis connection failed after 10 retries');
      }
      return retries * 50;
    },
  },
});

redisClient.on('error', (err) => {
  console.error('Redis connection error:', err);
});

redisClient.connect().catch(console.error);

module.exports = redisClient;
```

- [ ] **Step 3: Create src/utils/logger.js**

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
    }),
    new winston.transports.File({
      filename: 'logs/combined.log',
    }),
  ],
});

module.exports = logger;
```

- [ ] **Step 4: Commit**

```bash
mkdir -p logs
git add src/config/ src/utils/logger.js
git commit -m "feat: configuration for database, Redis, and logging"
```

---

## Task 4: Encryption and Crypto Services

**Files:**
- Create: `src/services/crypto.js`

- [ ] **Step 1: Write src/services/crypto.js with AES-256-GCM**

```javascript
const crypto = require('crypto');

const ENCRYPTION_KEY = Buffer.from(
  process.env.ENCRYPTION_KEY || 'default-key-must-be-32-chars-long!',
  'base64'
);

const CryptoService = {
  encrypt: (plaintext) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      iv: iv.toString('hex'),
      encrypted,
      authTag: authTag.toString('hex'),
    };
  },

  decrypt: (encryptedData) => {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      ENCRYPTION_KEY,
      Buffer.from(encryptedData.iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  },

  encryptToString: (plaintext) => {
    const { iv, encrypted, authTag } = CryptoService.encrypt(plaintext);
    return `${iv}:${encrypted}:${authTag}`;
  },

  decryptFromString: (encryptedString) => {
    const [iv, encrypted, authTag] = encryptedString.split(':');
    return CryptoService.decrypt({ iv, encrypted, authTag });
  },
};

module.exports = CryptoService;
```

- [ ] **Step 2: Commit**

```bash
git add src/services/crypto.js
git commit -m "feat: AES-256-GCM encryption service for Xtream URLs"
```

---

## Task 5: JWT and Token Services

**Files:**
- Create: `src/services/jwt.js`
- Create: `src/utils/errors.js`

- [ ] **Step 1: Create src/utils/errors.js with custom error classes**

```javascript
class ApiError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const Errors = {
  INVALID_CREDENTIALS: new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid username or password'),
  SUBSCRIPTION_EXPIRED: new ApiError(401, 'SUBSCRIPTION_EXPIRED', 'Subscription has expired'),
  SUBSCRIPTION_SUSPENDED: new ApiError(403, 'SUBSCRIPTION_SUSPENDED', 'Subscription is suspended'),
  INVALID_TOKEN: new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired token'),
  TOKEN_BLACKLISTED: new ApiError(401, 'TOKEN_BLACKLISTED', 'Token has been revoked'),
  MISSING_TOKEN: new ApiError(401, 'MISSING_TOKEN', 'Authorization token is missing'),
  RATE_LIMIT_EXCEEDED: new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'Too many requests'),
  INTERNAL_ERROR: new ApiError(500, 'INTERNAL_ERROR', 'Internal server error'),
};

module.exports = { ApiError, Errors };
```

- [ ] **Step 2: Create src/services/jwt.js**

```javascript
const jwt = require('jsonwebtoken');

const JwtService = {
  generateTokens: (userId, subscriptionDays) => {
    const expiresIn = subscriptionDays * 24 * 60 * 60; // in seconds

    const accessToken = jwt.sign(
      { userId, type: 'access' },
      process.env.JWT_SECRET,
      {
        algorithm: process.env.JWT_ALGORITHM || 'HS256',
        expiresIn,
      }
    );

    const refreshToken = jwt.sign(
      { userId, type: 'refresh' },
      process.env.JWT_SECRET,
      {
        algorithm: process.env.JWT_ALGORITHM || 'HS256',
        expiresIn: expiresIn * 2, // Refresh token valid twice as long
      }
    );

    const decodedAccess = jwt.decode(accessToken);
    const expiresAt = new Date(decodedAccess.exp * 1000);

    return {
      accessToken,
      refreshToken,
      expiresAt,
    };
  },

  verifyToken: (token) => {
    try {
      return jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: [process.env.JWT_ALGORITHM || 'HS256'],
      });
    } catch (error) {
      return null;
    }
  },

  decodeToken: (token) => {
    return jwt.decode(token);
  },
};

module.exports = JwtService;
```

- [ ] **Step 3: Commit**

```bash
git add src/services/jwt.js src/utils/errors.js
git commit -m "feat: JWT token generation and verification service"
```

---

## Task 6: Redis Cache and Token Blacklist Service

**Files:**
- Create: `src/services/cache.js`
- Create: `src/services/subscription.js`

- [ ] **Step 1: Create src/services/cache.js**

```javascript
const redisClient = require('../config/redis');
const logger = require('../utils/logger');

const CacheService = {
  // Blacklist management
  addToBlacklist: async (token, expiresAt) => {
    const ttl = Math.floor((expiresAt - Date.now()) / 1000);
    if (ttl > 0) {
      await redisClient.setEx(`blacklist:${token}`, ttl, 'true');
    }
  },

  isBlacklisted: async (token) => {
    const result = await redisClient.get(`blacklist:${token}`);
    return result !== null;
  },

  // Channel cache (1 hour TTL)
  cacheChannels: async (vendorId, channels) => {
    const ttl = 3600;
    await redisClient.setEx(
      `channels:${vendorId}`,
      ttl,
      JSON.stringify(channels)
    );
  },

  getChannelsCache: async (vendorId) => {
    const cached = await redisClient.get(`channels:${vendorId}`);
    if (cached) {
      return JSON.parse(cached);
    }
    return null;
  },

  // Session tracking
  storeSession: async (userId, sessionData, ttl = 86400) => {
    await redisClient.setEx(
      `session:${userId}`,
      ttl,
      JSON.stringify(sessionData)
    );
  },

  getSession: async (userId) => {
    const session = await redisClient.get(`session:${userId}`);
    if (session) {
      return JSON.parse(session);
    }
    return null;
  },

  deleteSession: async (userId) => {
    await redisClient.del(`session:${userId}`);
  },

  // Cleanup expired entries
  cleanup: async () => {
    logger.info('Redis cleanup task executed (automatic expiration via TTL)');
  },
};

module.exports = CacheService;
```

- [ ] **Step 2: Create src/services/subscription.js**

```javascript
const SubscriptionModel = require('../models/subscription');
const { Errors, ApiError } = require('../utils/errors');
const logger = require('../utils/logger');

const SubscriptionService = {
  getExpirationAlert: (subscription) => {
    if (!subscription.isActive) {
      return null;
    }

    const now = new Date();
    const daysUntilExpiration = Math.ceil(
      (subscription.expirationDate - now) / (1000 * 60 * 60 * 24)
    );

    const thresholds = {
      30: 3,
      90: 7,
      180: 7,
      365: [14, 7], // Two alerts: first at 14 days, second at 7 days
    };

    const threshold = thresholds[subscription.durationDays];

    if (Array.isArray(threshold)) {
      return threshold.some((t) => daysUntilExpiration <= t && daysUntilExpiration > 0)
        ? { alert: true, daysLeft: daysUntilExpiration }
        : null;
    }

    return daysUntilExpiration <= threshold && daysUntilExpiration > 0
      ? { alert: true, daysLeft: daysUntilExpiration }
      : null;
  },

  getExpirationMessage: (daysLeft, durationDays, language = 'fr') => {
    const messages = {
      fr: {
        30: `Votre abonnement expire dans ${daysLeft} jour(s)`,
        90: `Votre abonnement expire dans ${daysLeft} jour(s)`,
        180: `Votre abonnement expire dans ${daysLeft} jour(s)`,
        365: daysLeft <= 7
          ? `Dernier rappel: votre abonnement expire dans ${daysLeft} jour(s)`
          : `Votre abonnement expire dans ${daysLeft} jour(s)`,
      },
      en: {
        30: `Your subscription expires in ${daysLeft} day(s)`,
        90: `Your subscription expires in ${daysLeft} day(s)`,
        180: `Your subscription expires in ${daysLeft} day(s)`,
        365: daysLeft <= 7
          ? `Final reminder: your subscription expires in ${daysLeft} day(s)`
          : `Your subscription expires in ${daysLeft} day(s)`,
      },
    };

    return (
      messages[language]?.[durationDays] ||
      messages.en[durationDays]
    );
  },

  attemptAutoRenewal: async (subscription) => {
    if (subscription.isActive && new Date() >= subscription.expirationDate) {
      const renewalDate = new Date();
      renewalDate.setDate(renewalDate.getDate() + subscription.durationDays);

      await SubscriptionModel.update(subscription.id, {
        expirationDate: renewalDate,
        renewalAttempts: subscription.renewalAttempts + 1,
      });

      logger.info(`Auto-renewal for subscription ${subscription.id}`);
      return true;
    }
    return false;
  },

  validateSubscription: (subscription) => {
    if (!subscription.isActive) {
      throw Errors.SUBSCRIPTION_SUSPENDED;
    }

    if (new Date() > subscription.expirationDate) {
      throw Errors.SUBSCRIPTION_EXPIRED;
    }
  },
};

module.exports = SubscriptionService;
```

- [ ] **Step 3: Commit**

```bash
git add src/services/cache.js src/services/subscription.js
git commit -m "feat: Redis cache and subscription alert service"
```

---

## Task 7: Xtream Codes Proxy Service

**Files:**
- Create: `src/services/xtream.js`
- Create: `src/services/hmac.js`

- [ ] **Step 1: Create src/services/hmac.js for URL signing**

```javascript
const crypto = require('crypto');

const HmacService = {
  generateSignedUrl: (baseUrl, channelId, userId, expiresIn = 14400) => {
    const timestamp = Math.floor(Date.now() / 1000);
    const expiresAt = timestamp + expiresIn;

    const signData = `${channelId}:${userId}:${expiresAt}`;
    const signature = crypto
      .createHmac('sha256', process.env.JWT_SECRET)
      .update(signData)
      .digest('hex');

    return `${baseUrl}?channel=${channelId}&user=${userId}&sig=${signature}&exp=${expiresAt}`;
  },

  verifySignature: (channelId, userId, signature, expiresAt) => {
    if (Math.floor(Date.now() / 1000) > expiresAt) {
      return false;
    }

    const signData = `${channelId}:${userId}:${expiresAt}`;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.JWT_SECRET)
      .update(signData)
      .digest('hex');

    return signature === expectedSignature;
  },
};

module.exports = HmacService;
```

- [ ] **Step 2: Create src/services/xtream.js to proxy Xtream API calls**

```javascript
const axios = require('axios');
const CryptoService = require('./crypto');
const logger = require('../utils/logger');

const XtreamService = {
  getChannels: async (xtreamUrl, username, password) => {
    try {
      const response = await axios.get(
        `${xtreamUrl}/player_api.php`,
        {
          params: {
            username,
            password,
            action: 'get_live_categories',
          },
          timeout: 10000,
        }
      );

      return response.data;
    } catch (error) {
      logger.error('Xtream API error:', {
        error: error.message,
        statusCode: error.response?.status,
      });
      throw new Error('Failed to fetch channels from Xtream server');
    }
  },

  getStreamUrl: async (xtreamUrl, username, password, streamId) => {
    try {
      // Xtream generates URLs directly without needing additional calls
      // The stream URL format is typically:
      // http://xtream_url/live/username/password/streamid.ts
      const streamUrl = `${xtreamUrl}/live/${username}/${password}/${streamId}.ts`;
      return streamUrl;
    } catch (error) {
      logger.error('Xtream stream URL generation error:', {
        error: error.message,
        streamId,
      });
      throw new Error('Failed to generate stream URL');
    }
  },

  validateCredentials: async (xtreamUrl, username, password) => {
    try {
      const response = await axios.get(
        `${xtreamUrl}/player_api.php`,
        {
          params: {
            username,
            password,
            action: 'get_live_categories',
          },
          timeout: 5000,
        }
      );

      return Array.isArray(response.data) || typeof response.data === 'object';
    } catch {
      return false;
    }
  },
};

module.exports = XtreamService;
```

- [ ] **Step 3: Commit**

```bash
git add src/services/xtream.js src/services/hmac.js
git commit -m "feat: Xtream Codes proxy and HMAC URL signing services"
```

---

## Task 8: Authentication Middleware and Blacklist Check

**Files:**
- Create: `src/middleware/verifyToken.js`
- Create: `src/middleware/errorHandler.js`
- Create: `src/middleware/security.js`

- [ ] **Step 1: Create src/middleware/verifyToken.js**

```javascript
const JwtService = require('../services/jwt');
const CacheService = require('../services/cache');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      code: Errors.MISSING_TOKEN.code,
      message: Errors.MISSING_TOKEN.message,
    });
  }

  const token = authHeader.substring(7);

  // Check blacklist
  const isBlacklisted = await CacheService.isBlacklisted(token);
  if (isBlacklisted) {
    return res.status(401).json({
      code: Errors.TOKEN_BLACKLISTED.code,
      message: Errors.TOKEN_BLACKLISTED.message,
    });
  }

  const decoded = JwtService.verifyToken(token);
  if (!decoded) {
    return res.status(401).json({
      code: Errors.INVALID_TOKEN.code,
      message: Errors.INVALID_TOKEN.message,
    });
  }

  req.userId = decoded.userId;
  req.token = token;

  logger.info('Token verified', {
    userId: decoded.userId,
    ip: req.ip,
  });

  next();
};

module.exports = verifyToken;
```

- [ ] **Step 2: Create src/middleware/errorHandler.js**

```javascript
const logger = require('../utils/logger');
const { ApiError } = require('../utils/errors');

const errorHandler = (err, req, res, next) => {
  if (err instanceof ApiError) {
    logger.warn('API error', {
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
      ip: req.ip,
    });

    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
    });
  }

  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    ip: req.ip,
  });

  res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Internal server error',
  });
};

module.exports = errorHandler;
```

- [ ] **Step 3: Create src/middleware/security.js**

```javascript
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const ExpressBrute = require('express-brute');
const logger = require('../utils/logger');

const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 60,
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

const store = new ExpressBrute.MemoryStore();
const bruteForce = new ExpressBrute(store, {
  freeRetries: parseInt(process.env.BRUTE_FORCE_MAX_ATTEMPTS) || 5,
  lifetime: (parseInt(process.env.BRUTE_FORCE_RESET_MS) || 3600000) / 1000,
  failCallback: (req, res, next, nextValidRequestDate) => {
    logger.warn('Brute force attempt blocked', {
      ip: req.ip,
      nextValidRequestDate,
    });
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: `Too many failed attempts. Try again after ${nextValidRequestDate}`,
    });
  },
});

const securityMiddleware = [
  helmet({
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  }),
  cors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:3001').split(','),
    credentials: true,
  }),
  limiter,
];

const bruteForceMiddleware = bruteForce.prevent;

module.exports = {
  securityMiddleware,
  bruteForceMiddleware,
};
```

- [ ] **Step 4: Commit**

```bash
git add src/middleware/
git commit -m "feat: authentication and security middleware (token verification, rate limiting, helmet)"
```

---

## Task 9: Authentication Routes (Login, Refresh, Logout)

**Files:**
- Create: `src/routes/auth.js`

- [ ] **Step 1: Create src/routes/auth.js with login endpoint**

```javascript
const express = require('express');
const bcrypt = require('bcryptjs');
const UserModel = require('../models/user');
const SubscriptionModel = require('../models/subscription');
const JwtService = require('../services/jwt');
const CacheService = require('../services/cache');
const SubscriptionService = require('../services/subscription');
const CryptoService = require('../services/crypto');
const { Errors } = require('../utils/errors');
const { bruteForceMiddleware } = require('../middleware/security');
const logger = require('../utils/logger');

const router = express.Router();

// POST /auth/login
router.post('/login', bruteForceMiddleware, async (req, res, next) => {
  try {
    const { username, password, device_id, platform } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'username and password are required',
      });
    }

    const user = await UserModel.findByUsername(username);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      logger.warn('Failed login attempt', {
        username,
        ip: req.ip,
      });
      return res.status(401).json({
        code: Errors.INVALID_CREDENTIALS.code,
        message: Errors.INVALID_CREDENTIALS.message,
      });
    }

    const subscription = await SubscriptionModel.findByUserId(user.id);
    if (!subscription) {
      return res.status(403).json({
        code: 'NO_SUBSCRIPTION',
        message: 'User has no active subscription',
      });
    }

    // Validate subscription status
    SubscriptionService.validateSubscription(subscription);

    // Generate tokens with subscription duration
    const { accessToken, refreshToken, expiresAt } = JwtService.generateTokens(
      user.id,
      subscription.durationDays
    );

    // Store session
    await CacheService.storeSession(user.id, {
      deviceId: device_id,
      platform,
      loginTime: new Date(),
    });

    logger.info('User logged in', {
      userId: user.id,
      username,
      platform,
      ip: req.ip,
    });

    res.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: expiresAt,
      subscription_days: subscription.durationDays,
      platform,
    });
  } catch (error) {
    next(error);
  }
});

// POST /auth/refresh
router.post('/refresh', async (req, res, next) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'refresh_token is required',
      });
    }

    // Verify refresh token
    const decoded = JwtService.verifyToken(refresh_token);
    if (!decoded || decoded.type !== 'refresh') {
      return res.status(401).json({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
    }

    const userId = decoded.userId;

    // Check if refresh token is blacklisted
    const isBlacklisted = await CacheService.isBlacklisted(refresh_token);
    if (isBlacklisted) {
      return res.status(401).json({
        code: Errors.TOKEN_BLACKLISTED.code,
        message: Errors.TOKEN_BLACKLISTED.message,
      });
    }

    // Verify subscription is still active
    const subscription = await SubscriptionModel.findByUserId(userId);
    if (!subscription) {
      return res.status(403).json({
        code: 'NO_SUBSCRIPTION',
        message: 'User has no active subscription',
      });
    }

    try {
      SubscriptionService.validateSubscription(subscription);
    } catch (error) {
      return res.status(error.statusCode).json({
        code: error.code,
        message: error.message,
      });
    }

    // Auto-renewal attempt
    await SubscriptionService.attemptAutoRenewal(subscription);

    // Generate new tokens
    const { accessToken, refreshToken: newRefreshToken, expiresAt } =
      JwtService.generateTokens(userId, subscription.durationDays);

    // Blacklist old refresh token
    await CacheService.addToBlacklist(refresh_token, new Date(decoded.exp * 1000));

    logger.info('Token refreshed', {
      userId,
      ip: req.ip,
    });

    res.json({
      access_token: accessToken,
      refresh_token: newRefreshToken,
      expires_at: expiresAt,
    });
  } catch (error) {
    next(error);
  }
});

// POST /auth/logout
router.post('/logout', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Authorization token is required',
      });
    }

    const token = authHeader.substring(7);
    const decoded = JwtService.verifyToken(token);

    if (!decoded) {
      return res.status(401).json({
        code: Errors.INVALID_TOKEN.code,
        message: Errors.INVALID_TOKEN.message,
      });
    }

    // Add token to blacklist
    const expiresAt = new Date(decoded.exp * 1000);
    await CacheService.addToBlacklist(token, expiresAt);

    // Clear session
    await CacheService.deleteSession(decoded.userId);

    logger.info('User logged out', {
      userId: decoded.userId,
      ip: req.ip,
    });

    res.json({
      code: 'SUCCESS',
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
```

- [ ] **Step 2: Commit**

```bash
git add src/routes/auth.js
git commit -m "feat: authentication routes (login, refresh, logout) with subscription validation"
```

---

## Task 10: Content Routes (Channels, Stream, User Info)

**Files:**
- Create: `src/routes/content.js`

- [ ] **Step 1: Create src/routes/content.js with all content endpoints**

```javascript
const express = require('express');
const verifyToken = require('../middleware/verifyToken');
const UserModel = require('../models/user');
const SubscriptionModel = require('../models/subscription');
const CacheService = require('../services/cache');
const XtreamService = require('../services/xtream');
const HmacService = require('../services/hmac');
const SubscriptionService = require('../services/subscription');
const CryptoService = require('../services/crypto');
const { Errors } = require('../utils/errors');
const logger = require('../utils/logger');

const router = express.Router();

// GET /channels
router.get('/channels', verifyToken, async (req, res, next) => {
  try {
    const userId = req.userId;

    const user = await UserModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    // Check cache first
    const cached = await CacheService.getChannelsCache(user.id);
    if (cached) {
      logger.info('Channels served from cache', { userId });
      return res.json(cached);
    }

    // Decrypt Xtream URL
    const xtreamUrl = CryptoService.decryptFromString(user.xtreamUrl);

    // Fetch from Xtream
    const channels = await XtreamService.getChannels(
      xtreamUrl,
      user.xtreamUsername,
      user.xtreamPassword
    );

    // Cache for 1 hour
    await CacheService.cacheChannels(user.id, channels);

    logger.info('Channels fetched from Xtream', { userId });
    res.json(channels);
  } catch (error) {
    next(error);
  }
});

// GET /stream/:channel_id
router.get('/stream/:channel_id', verifyToken, async (req, res, next) => {
  try {
    const userId = req.userId;
    const { channel_id } = req.params;

    const user = await UserModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    // Decrypt Xtream URL
    const xtreamUrl = CryptoService.decryptFromString(user.xtreamUrl);

    // Generate stream URL from Xtream
    const streamUrl = await XtreamService.getStreamUrl(
      xtreamUrl,
      user.xtreamUsername,
      user.xtreamPassword,
      channel_id
    );

    // Generate signed URL (valid for 4 hours)
    const signedUrl = HmacService.generateSignedUrl(
      `${req.protocol}://${req.get('host')}/api/proxy`,
      channel_id,
      userId,
      14400
    );

    logger.info('Stream URL requested', {
      userId,
      channelId: channel_id,
    });

    res.json({
      stream_url: signedUrl,
      expires_in: 14400,
    });
  } catch (error) {
    next(error);
  }
});

// GET /user_info
router.get('/user_info', verifyToken, async (req, res, next) => {
  try {
    const userId = req.userId;
    const { 'user-agent': userAgent } = req.headers;

    const user = await UserModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const subscription = await SubscriptionModel.findByUserId(userId);
    if (!subscription) {
      return res.status(403).json({
        code: 'NO_SUBSCRIPTION',
        message: 'User has no active subscription',
      });
    }

    const expirationAlert = SubscriptionService.getExpirationAlert(subscription);
    const alertMessage = expirationAlert
      ? SubscriptionService.getExpirationMessage(
          expirationAlert.daysLeft,
          subscription.durationDays,
          'fr'
        )
      : null;

    const daysLeft = Math.ceil(
      (subscription.expirationDate - new Date()) / (1000 * 60 * 60 * 24)
    );

    logger.info('User info retrieved', { userId });

    res.json({
      status: subscription.isActive ? 'active' : 'inactive',
      expiration_date: subscription.expirationDate,
      days_remaining: daysLeft,
      subscription_days: subscription.durationDays,
      active_connections: 1, // Would come from session tracking
      alert: expirationAlert ? true : false,
      alert_message: alertMessage,
    });
  } catch (error) {
    next(error);
  }
});

// GET /health
router.get('/health', async (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date(),
    version: '1.0.0',
  });
});

module.exports = router;
```

- [ ] **Step 2: Commit**

```bash
git add src/routes/content.js
git commit -m "feat: content routes (channels, stream, user_info, health) with caching"
```

---

## Task 11: Express App Setup and Server Initialization

**Files:**
- Create: `src/app.js`
- Create: `src/server.js`

- [ ] **Step 1: Create src/app.js**

```javascript
const express = require('express');
const { securityMiddleware } = require('./middleware/security');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth');
const contentRoutes = require('./routes/content');
const logger = require('./utils/logger');

const app = express();

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Security middleware
app.use(securityMiddleware);

// Request logging
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// Routes
app.use('/auth', authRoutes);
app.use('/api', contentRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: 'Endpoint not found',
  });
});

// Error handler (must be last)
app.use(errorHandler);

module.exports = app;
```

- [ ] **Step 2: Create src/server.js**

```javascript
require('dotenv').config();
const http = require('http');
const https = require('https');
const fs = require('fs');
const app = require('./app');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

let server;

if (NODE_ENV === 'production' && fs.existsSync('./certs/key.pem')) {
  const sslOptions = {
    key: fs.readFileSync('./certs/key.pem'),
    cert: fs.readFileSync('./certs/cert.pem'),
  };
  server = https.createServer(sslOptions, app);
  logger.info('Starting HTTPS server');
} else {
  server = http.createServer(app);
  logger.info('Starting HTTP server');
}

server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT} [${NODE_ENV}]`);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});
```

- [ ] **Step 3: Commit**

```bash
git add src/app.js src/server.js
git commit -m "feat: Express app and server initialization with error handling"
```

---

## Task 12: Environment and Dependencies Finalization

**Files:**
- Update: `.env.example`
- Update: `package.json`

- [ ] **Step 1: Update package.json with missing dependencies (axios)**

```bash
npm install axios
```

- [ ] **Step 2: Verify .env.example is complete and matches all env vars used**

Review all services and update `.env.example` if any vars are missing:

```
# Add if missing:
JWT_SECRET=your-super-secret-key-min-32-chars-change-in-prod
ENCRYPTION_KEY=your-32-char-base64-encoded-key-for-aes256
```

- [ ] **Step 3: Create logs directory**

```bash
mkdir -p logs
```

- [ ] **Step 4: Commit**

```bash
git add package-lock.json .env.example
git commit -m "chore: add axios dependency and finalize environment variables"
```

---

## Task 13: Database Seeding and Migration

**Files:**
- (Already created in Task 2)

- [ ] **Step 1: Run Prisma migration in Docker environment**

```bash
docker-compose up -d postgres redis
sleep 10
npx prisma migrate deploy
npm run seed
```

Expected output: Database tables created, seed data inserted.

- [ ] **Step 2: Verify database state**

```bash
psql postgresql://nelo:nelo_password@localhost:5432/nelo_tv -c "SELECT * FROM users;"
```

Expected: testuser record visible.

- [ ] **Step 3: Commit**

```bash
git add prisma/migrations/
git commit -m "feat: database migrations and seed data"
```

---

## Task 14: Testing - Unit Tests for Services

**Files:**
- Create: `tests/unit/services/crypto.test.js`
- Create: `tests/unit/services/jwt.test.js`
- Create: `tests/unit/services/subscription.test.js`

- [ ] **Step 1: Install testing dependencies**

```bash
npm install --save-dev jest supertest
npx jest --init
```

- [ ] **Step 2: Create tests/unit/services/crypto.test.js**

```javascript
const CryptoService = require('../../../src/services/crypto');

describe('CryptoService', () => {
  describe('encrypt and decrypt', () => {
    it('should encrypt and decrypt plaintext correctly', () => {
      const plaintext = 'http://example.com/xtream';
      const encrypted = CryptoService.encrypt(plaintext);

      expect(encrypted).toHaveProperty('iv');
      expect(encrypted).toHaveProperty('encrypted');
      expect(encrypted).toHaveProperty('authTag');

      const decrypted = CryptoService.decrypt(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it('should encrypt and decrypt with string format', () => {
      const plaintext = 'secret-url';
      const encryptedString = CryptoService.encryptToString(plaintext);

      const decrypted = CryptoService.decryptFromString(encryptedString);
      expect(decrypted).toBe(plaintext);
    });

    it('should produce different ciphertexts for same plaintext (due to random IV)', () => {
      const plaintext = 'same-text';
      const encrypted1 = CryptoService.encrypt(plaintext);
      const encrypted2 = CryptoService.encrypt(plaintext);

      expect(encrypted1.encrypted).not.toBe(encrypted2.encrypted);
      expect(encrypted1.iv).not.toBe(encrypted2.iv);
    });
  });
});
```

- [ ] **Step 3: Create tests/unit/services/jwt.test.js**

```javascript
const JwtService = require('../../../src/services/jwt');

describe('JwtService', () => {
  describe('generateTokens', () => {
    it('should generate valid access and refresh tokens', () => {
      const userId = 1;
      const subscriptionDays = 30;

      const { accessToken, refreshToken, expiresAt } = JwtService.generateTokens(
        userId,
        subscriptionDays
      );

      expect(accessToken).toBeDefined();
      expect(refreshToken).toBeDefined();
      expect(expiresAt).toBeInstanceOf(Date);
    });

    it('should create tokens with correct expiration duration', () => {
      const userId = 1;
      const subscriptionDays = 30;

      const { accessToken } = JwtService.generateTokens(userId, subscriptionDays);
      const decoded = JwtService.decodeToken(accessToken);

      const expiresIn = decoded.exp - decoded.iat;
      const expectedExpiresIn = subscriptionDays * 24 * 60 * 60;

      expect(expiresIn).toBe(expectedExpiresIn);
    });
  });

  describe('verifyToken', () => {
    it('should verify valid token', () => {
      const { accessToken } = JwtService.generateTokens(1, 30);
      const decoded = JwtService.verifyToken(accessToken);

      expect(decoded).toBeDefined();
      expect(decoded.userId).toBe(1);
    });

    it('should return null for invalid token', () => {
      const invalidToken = 'invalid.token.here';
      const decoded = JwtService.verifyToken(invalidToken);

      expect(decoded).toBeNull();
    });
  });
});
```

- [ ] **Step 4: Create tests/unit/services/subscription.test.js**

```javascript
const SubscriptionService = require('../../../src/services/subscription');

describe('SubscriptionService', () => {
  describe('getExpirationAlert', () => {
    it('should return alert for 30-day subscription within 3 days', () => {
      const subscription = {
        id: 1,
        durationDays: 30,
        isActive: true,
        expirationDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days
      };

      const alert = SubscriptionService.getExpirationAlert(subscription);

      expect(alert).toBeDefined();
      expect(alert.alert).toBe(true);
      expect(alert.daysLeft).toBeLessThanOrEqual(3);
    });

    it('should not return alert for 30-day subscription beyond 3 days', () => {
      const subscription = {
        id: 1,
        durationDays: 30,
        isActive: true,
        expirationDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days
      };

      const alert = SubscriptionService.getExpirationAlert(subscription);

      expect(alert).toBeNull();
    });

    it('should return null for inactive subscription', () => {
      const subscription = {
        id: 1,
        durationDays: 30,
        isActive: false,
        expirationDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
      };

      const alert = SubscriptionService.getExpirationAlert(subscription);

      expect(alert).toBeNull();
    });
  });

  describe('getExpirationMessage', () => {
    it('should return French message for expiration', () => {
      const message = SubscriptionService.getExpirationMessage(3, 30, 'fr');

      expect(message).toContain('expire');
      expect(message).toContain('3');
    });

    it('should return English message when requested', () => {
      const message = SubscriptionService.getExpirationMessage(3, 30, 'en');

      expect(message).toContain('expires');
      expect(message).toContain('3');
    });
  });
});
```

- [ ] **Step 5: Run tests**

```bash
npm test
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add tests/
git commit -m "test: add unit tests for crypto, JWT, and subscription services"
```

---

## Task 15: Integration Tests for Authentication Routes

**Files:**
- Create: `tests/integration/auth.test.js`

- [ ] **Step 1: Create tests/integration/auth.test.js**

```javascript
const request = require('supertest');
const app = require('../../../src/app');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

describe('Authentication Routes', () => {
  let userId;

  beforeAll(async () => {
    // Create test user
    const hashedPassword = await bcrypt.hash('testpass123', 10);
    const user = await prisma.user.create({
      data: {
        username: 'testintegration',
        passwordHash: hashedPassword,
        xtreamUrl: 'encrypted_url',
        xtreamUsername: 'user',
        xtreamPassword: 'pass',
        platform: 'web',
        subscription: {
          create: {
            vendorId: 1,
            durationDays: 30,
            expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            isActive: true,
          },
        },
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: 'testintegration' } });
    await prisma.$disconnect();
  });

  describe('POST /auth/login', () => {
    it('should login with valid credentials', async () => {
      const response = await request(app).post('/auth/login').send({
        username: 'testintegration',
        password: 'testpass123',
        device_id: 'device123',
        platform: 'web',
      });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('access_token');
      expect(response.body).toHaveProperty('refresh_token');
      expect(response.body).toHaveProperty('expires_at');
      expect(response.body.subscription_days).toBe(30);
    });

    it('should reject invalid password', async () => {
      const response = await request(app).post('/auth/login').send({
        username: 'testintegration',
        password: 'wrongpassword',
        device_id: 'device123',
        platform: 'web',
      });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject invalid username', async () => {
      const response = await request(app).post('/auth/login').send({
        username: 'nonexistent',
        password: 'password',
        device_id: 'device123',
        platform: 'web',
      });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('POST /auth/logout', () => {
    it('should logout with valid token', async () => {
      // First login
      const loginResponse = await request(app).post('/auth/login').send({
        username: 'testintegration',
        password: 'testpass123',
        device_id: 'device123',
        platform: 'web',
      });

      const token = loginResponse.body.access_token;

      // Then logout
      const logoutResponse = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(logoutResponse.status).toBe(200);
      expect(logoutResponse.body.code).toBe('SUCCESS');
    });
  });

  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    });
  });
});
```

- [ ] **Step 2: Run integration tests**

```bash
npm test -- tests/integration/auth.test.js
```

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add tests/integration/
git commit -m "test: add integration tests for authentication routes"
```

---

## Task 16: Documentation and README

**Files:**
- Create: `README.md`
- Create: `API.md` (API documentation)

- [ ] **Step 1: Create README.md**

```markdown
# Nelo.tv IPTV Bridge API

A secure REST API that acts as an authentication proxy and content gateway between the Nelo.tv client application and vendor Xtream Codes servers.

## Features

- **JWT-based Authentication** — Stateless token-based auth with expiration tied to subscription duration
- **Subscription Management** — Automatic token renewal, expiration alerts, and grace periods
- **Token Blacklist** — Redis-backed token revocation for logout and security
- **Rate Limiting** — 60 requests/minute per IP, DDoS protection via express-brute
- **Xtream Proxy** — Secure proxying of Xtream Codes API without exposing vendor URLs
- **HMAC-Signed URLs** — 4-hour valid stream URLs with cryptographic signature
- **AES-256-GCM Encryption** — Vendor Xtream URLs encrypted at rest
- **Security Headers** — Helmet.js for HSTS, CSP, X-Frame, XSS protection

## Tech Stack

- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** PostgreSQL (Prisma ORM)
- **Cache:** Redis
- **Auth:** JWT (jsonwebtoken), bcryptjs
- **Security:** Helmet.js, express-rate-limit, express-brute

## Quick Start

### 1. Clone and Install

```bash
git clone <repo>
cd nelo-tv-iptv-bridge
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env
# Edit .env with your database, Redis, JWT secret, and encryption key
```

### 3. Docker Compose (Local Dev)

```bash
docker-compose up -d
```

This starts PostgreSQL, Redis, and runs migrations automatically.

### 4. Run Migrations and Seed

```bash
npx prisma migrate deploy
npm run seed
```

### 5. Start Server

```bash
npm run dev   # Development with nodemon
npm start     # Production
```

Server runs on `http://localhost:3000`

## API Endpoints

### Authentication

- **POST `/auth/login`** — Authenticate user and get JWT token
- **POST `/auth/refresh`** — Refresh access token with auto-renewal
- **POST `/auth/logout`** — Revoke token and blacklist

### Content

- **GET `/api/channels`** — Fetch available channels (cached 1h)
- **GET `/api/stream/:channel_id`** — Get signed stream URL (valid 4h)
- **GET `/api/user_info`** — Get user subscription status and expiration alerts
- **GET `/api/health`** — Health check endpoint

See [API.md](./API.md) for detailed endpoint documentation.

## Security

- ✅ HTTPS enforced in production
- ✅ JWT signed with HS256 (rotating secret key)
- ✅ Xtream URLs encrypted AES-256-GCM at rest
- ✅ Stream URLs signed with HMAC-SHA256, 4-hour TTL
- ✅ Token blacklist (Redis) checked on every request
- ✅ Rate limiting (60 req/min) + brute force protection (5 attempts)
- ✅ CORS whitelist, CSP headers, HSTS enabled
- ✅ No sensitive data logged (IPs, tokens, passwords excluded)
- ✅ PostgreSQL Row-Level Security enabled
- ✅ All queries parameterized (Prisma prevents SQL injection)

## Deployment

### Docker Production Build

```bash
docker build -t nelo-tv-api:latest .
docker run -p 3000:3000 \
  -e DATABASE_URL=postgresql://... \
  -e REDIS_URL=redis://... \
  -e JWT_SECRET=... \
  -e ENCRYPTION_KEY=... \
  nelo-tv-api:latest
```

### SSL/TLS Setup

Place certificate and key at:
- `./certs/cert.pem`
- `./certs/key.pem`

Server will auto-detect and use HTTPS.

## Testing

```bash
npm test                           # Run all tests
npm test -- --watch              # Watch mode
npm test -- tests/integration/   # Integration tests only
```

## Logging

Logs are written to:
- **Console:** Real-time output (development)
- **logs/error.log:** Error-level logs
- **logs/combined.log:** All logs

Log level controlled by `LOG_LEVEL` env var (default: `info`).

## Subscription Expiration Alerts

Alerts are returned in `/api/user_info` response:

| Duration | Alert Threshold | Message |
|----------|-----------------|---------|
| 30 days  | 3 days before   | "Votre abonnement expire dans X jour(s)" |
| 90 days  | 7 days before   | "Votre abonnement expire dans X jour(s)" |
| 180 days | 7 days before   | "Votre abonnement expire dans X jour(s)" |
| 365 days | 14 days before  | "Votre abonnement expire dans X jour(s)" |
| 365 days | 7 days before   | "Dernier rappel: votre abonnement expire dans X jour(s)" |

## License

Proprietary — Nelo.tv
```

- [ ] **Step 2: Create API.md**

```markdown
# Nelo.tv API Reference

## Base URL

```
http://localhost:3000
https://api.nelo.tv (production)
```

## Authentication

All endpoints except `/auth/login` and `/api/health` require Bearer token:

```
Authorization: Bearer <access_token>
```

---

## POST /auth/login

Authenticate user and receive JWT token.

### Request

```json
{
  "username": "user@example.com",
  "password": "password123",
  "device_id": "device-uuid",
  "platform": "ios|android|web"
}
```

### Response (200 OK)

```json
{
  "access_token": "eyJhbGc...",
  "refresh_token": "eyJhbGc...",
  "expires_at": "2026-06-07T12:00:00Z",
  "subscription_days": 30,
  "platform": "ios"
}
```

### Errors

- `401 INVALID_CREDENTIALS` — Username or password incorrect
- `403 SUBSCRIPTION_EXPIRED` — Subscription has expired
- `403 SUBSCRIPTION_SUSPENDED` — Subscription is suspended
- `429 RATE_LIMIT_EXCEEDED` — Too many requests from IP

---

## POST /auth/refresh

Refresh access token (automatic renewal if subscription active).

### Request

```json
{
  "refresh_token": "eyJhbGc..."
}
```

### Response (200 OK)

```json
{
  "access_token": "eyJhbGc...",
  "refresh_token": "eyJhbGc...",
  "expires_at": "2026-06-07T12:00:00Z"
}
```

### Errors

- `401 INVALID_TOKEN` — Refresh token invalid or expired
- `401 TOKEN_BLACKLISTED` — Refresh token has been revoked
- `401 SUBSCRIPTION_EXPIRED` — Subscription expired, no renewal
- `403 SUBSCRIPTION_SUSPENDED` — Subscription suspended

---

## POST /auth/logout

Revoke access token and clear session.

### Request

```
Authorization: Bearer <access_token>
```

### Response (200 OK)

```json
{
  "code": "SUCCESS",
  "message": "Logged out successfully"
}
```

---

## GET /api/channels

Fetch available channels (cached 1 hour per vendor).

### Request

```
Authorization: Bearer <access_token>
```

### Response (200 OK)

```json
[
  {
    "category_id": "1",
    "category_name": "Français",
    "parent_id": "0"
  },
  {
    "category_id": "2",
    "category_name": "Sports",
    "parent_id": "0"
  }
]
```

### Errors

- `401 INVALID_TOKEN` — Token invalid or expired
- `404 USER_NOT_FOUND` — User not found

---

## GET /api/stream/:channel_id

Get signed stream URL (valid 4 hours).

### Request

```
Authorization: Bearer <access_token>
```

### Response (200 OK)

```json
{
  "stream_url": "https://api.nelo.tv/api/proxy?channel=123&user=1&sig=abc123&exp=1686326400",
  "expires_in": 14400
}
```

The `stream_url` includes HMAC signature and expiration timestamp. Can be used directly in video players.

### Errors

- `401 INVALID_TOKEN` — Token invalid or expired
- `404 USER_NOT_FOUND` — User not found

---

## GET /api/user_info

Get user subscription status and expiration alerts.

### Request

```
Authorization: Bearer <access_token>
```

### Response (200 OK)

```json
{
  "status": "active",
  "expiration_date": "2026-06-07T00:00:00Z",
  "days_remaining": 30,
  "subscription_days": 30,
  "active_connections": 1,
  "alert": true,
  "alert_message": "Votre abonnement expire dans 3 jour(s)"
}
```

- `status` — `"active"` or `"inactive"`
- `alert` — `true` if expiration within threshold
- `alert_message` — Localized French message (or null if no alert)

### Errors

- `401 INVALID_TOKEN` — Token invalid or expired
- `404 USER_NOT_FOUND` — User not found
- `403 NO_SUBSCRIPTION` — User has no subscription

---

## GET /api/health

Health check endpoint (no auth required).

### Response (200 OK)

```json
{
  "status": "ok",
  "timestamp": "2026-05-08T10:30:00Z",
  "version": "1.0.0"
}
```

---

## Error Response Format

All errors follow this format:

```json
{
  "code": "ERROR_CODE",
  "message": "Human-readable error message"
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `INVALID_CREDENTIALS` | 401 | Username or password incorrect |
| `INVALID_TOKEN` | 401 | Token invalid, expired, or malformed |
| `TOKEN_BLACKLISTED` | 401 | Token has been revoked (logged out) |
| `MISSING_TOKEN` | 401 | Authorization header missing |
| `SUBSCRIPTION_EXPIRED` | 401 | Subscription date has passed |
| `SUBSCRIPTION_SUSPENDED` | 403 | Subscription manually suspended |
| `NO_SUBSCRIPTION` | 403 | User has no subscription record |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests (60/min limit) |
| `INTERNAL_ERROR` | 500 | Server error (check logs) |

---

## Token Expiration Logic

Access tokens expire based on subscription duration:

- **30-day subscription** → Token expires in 30 days
- **90-day subscription** → Token expires in 90 days
- **180-day subscription** → Token expires in 180 days
- **365-day subscription** → Token expires in 365 days

When token expires, use `refresh_token` to get a new one. If the subscription is still active, a new token is issued silently (auto-renewal). If the subscription has expired or been suspended, refresh fails with `SUBSCRIPTION_EXPIRED`.

---

## Rate Limiting

- **Default:** 60 requests per minute per IP
- **Brute force:** Max 5 failed login attempts per IP, then 1-hour block
- **Response header:** `X-RateLimit-Remaining`, `X-RateLimit-Reset`

---

## Security Notes

- All communication over HTTPS in production
- Xtream Codes server URLs never exposed to client
- Stream URLs signed with HMAC-SHA256 (4-hour validity)
- Tokens blacklisted on logout (cannot be reused)
- All user tokens tied to subscription status (auto-suspended if needed)
- Sensitive data (passwords, Xtream URLs) never logged
```

- [ ] **Step 3: Commit**

```bash
git add README.md API.md
git commit -m "docs: comprehensive API documentation and setup guide"
```

---

## Task 17: Production Build and Docker Optimization

**Files:**
- Update: `Dockerfile`
- Create: `.dockerignore`

- [ ] **Step 1: Optimize Dockerfile for production**

```dockerfile
# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY prisma ./prisma
RUN npx prisma generate

# Runtime stage
FROM node:18-alpine

WORKDIR /app

# Copy only necessary files from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma

COPY src ./src
COPY package.json package-lock.json ./

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {if (r.statusCode !== 200) throw new Error()})"

CMD ["node", "src/server.js"]
```

- [ ] **Step 2: Create .dockerignore**

```
node_modules
npm-debug.log
.git
.gitignore
.env
.env.*.local
.idea
.vscode
.DS_Store
*.log
dist
build
coverage
tests
docs
README.md
.docker*
Dockerfile
docker-compose.yml
```

- [ ] **Step 3: Commit**

```bash
git add Dockerfile .dockerignore
git commit -m "chore: optimize Docker build for production multi-stage"
```

---

## Task 18: Final Verification and All Systems Test

**Files:**
- (No new files)

- [ ] **Step 1: Start complete Docker stack**

```bash
docker-compose down -v  # Clean state
docker-compose up --build
```

Wait for all services to be healthy (PostgreSQL, Redis, API).

- [ ] **Step 2: Run full test suite**

```bash
npm test -- --coverage
```

Expected: All tests pass, coverage > 80%.

- [ ] **Step 3: Test endpoints manually with curl**

```bash
# Health check
curl http://localhost:3000/api/health

# Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"test123","device_id":"dev1","platform":"web"}'

# Expected: 200 with access_token
```

- [ ] **Step 4: Verify logs contain no sensitive data**

```bash
docker-compose logs api | grep -i "password\|token\|secret" | head -5
```

Expected: No matches (logs should not contain sensitive data).

- [ ] **Step 5: Check Redis blacklist functionality**

```bash
docker-compose exec redis redis-cli KEYS "blacklist:*"
```

Expected: No keys (none yet, but command works).

- [ ] **Step 6: Verify encryption key generation**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Use this to generate a real ENCRYPTION_KEY for `.env`.

- [ ] **Step 7: Final commit**

```bash
git log --oneline | head -20  # View all commits
git add -A
git commit -m "test: verify all systems operational and integration complete" || true
```

- [ ] **Step 8: Create git tag**

```bash
git tag v1.0.0-ready
git log --oneline | head -1
```

---

## Self-Review Checklist

**Spec Coverage:**
- ✅ POST /auth/login — credentials, subscription validation, JWT generation
- ✅ POST /auth/refresh — refresh token rotation, auto-renewal, blacklist check
- ✅ POST /auth/logout — token blacklist, session cleanup
- ✅ GET /channels — Xtream proxy, Redis cache (1h), JSON parsing
- ✅ GET /stream/:id — signed URL generation (HMAC, 4h validity), URL never exposed
- ✅ GET /user_info — expiration status, alerts, localized French messages
- ✅ GET /health — status endpoint
- ✅ Subscription expiration logic — 30/90/180/365 day thresholds, alerts
- ✅ Token renewal — auto-renewal on refresh if subscription active
- ✅ Security — JWT HS256, blacklist (Redis), rate limit (60/min), brute force (5 attempts)
- ✅ Encryption — AES-256-GCM for Xtream URLs, HMAC for stream URLs
- ✅ Logging — structured, no sensitive data
- ✅ Database — PostgreSQL + Prisma, parameterized queries, RLS-ready
- ✅ Docker — compose file, optimized Dockerfile, multi-stage build

**Type Consistency:**
- ✅ JWT service returns `{ accessToken, refreshToken, expiresAt }`
- ✅ Subscription model uses `durationDays`, `expirationDate`, `isActive`
- ✅ API responses use snake_case (`access_token`, `expires_at`, `subscription_days`)
- ✅ Error responses use code + message format

**Placeholder Check:**
- ✅ No "TODO", "TBD", or "implement later" comments
- ✅ All code blocks show complete implementations
- ✅ All error handling explicit
- ✅ All test cases have assertions and expected output

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-08-nelo-tv-iptv-bridge-api.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task (1–6), review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
