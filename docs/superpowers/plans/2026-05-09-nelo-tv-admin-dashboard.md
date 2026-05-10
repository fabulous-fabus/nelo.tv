# Nelo.tv Admin Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a private admin dashboard for the Nelo.tv platform owner to supervise all vendors, SaaS revenue, logs, and plans.

**Architecture:** Separate Express app (`/nelo.tv/admin/`) with `admin` PostgreSQL schema (AdminUser, SaasPlan, VendorSubscription, PromoCode, AdminAuditLog) plus cross-schema reads from `backoffice` (Vendor, Client, Subscription, Payment) and `public` (Bridge User/Subscription). Stripe webhooks handle SaaS billing events. IP whitelist blocks all non-owner IPs.

**Tech Stack:** Node.js/Express, Prisma (multiSchema), PostgreSQL, Redis, Stripe SDK, nodemailer, React 18, Vite, Tailwind CSS, @tanstack/react-query, zustand, recharts

---

## Critical Differences from Backoffice

| Feature | Backoffice | Admin |
|---------|-----------|-------|
| Port | 3001 | 3003 |
| Frontend port | 5173 | 5174 |
| bcrypt rounds | 10 | **14** |
| Session | 8h sliding | **2h FIXED, no renewal** |
| 2FA | Optional | **Mandatory** |
| IP whitelist | No | **Yes (env var)** |
| Email alert | No | **Every login** |
| Xstream data | Masked | **Never returned** |
| Stripe | No | **Yes (webhooks)** |
| Schema | backoffice | admin |

---

## Integration Points (must match existing apps)

| What | Where | Admin must match |
|------|-------|-----------------|
| Backoffice vendors | `backoffice.vendors` | Read only (no writes) |
| Backoffice clients | `backoffice.clients` | Read only |
| Backoffice subscriptions | `backoffice.subscriptions` | Read only |
| Backoffice payments | `backoffice.payments` | Read only |
| Bridge users | `public."User"` | Read only |
| Redis session | same Redis instance | key prefix `admin:session:` |
| Redis brute force | same Redis | key prefix `admin:login:` |

---

## Phase 1 — Backend Foundation (Tasks 1–4)

### Task 1: Project setup

**Files to create:**
- `admin/backend/package.json`
- `admin/backend/.env.example`
- `admin/backend/Dockerfile`
- `admin/backend/.gitignore`
- `admin/docker-compose.yml`

**package.json dependencies:**
```json
{
  "dependencies": {
    "express": "^4.18.2",
    "@prisma/client": "^5.7.1",
    "redis": "^4.6.12",
    "jsonwebtoken": "^9.0.2",
    "bcryptjs": "^2.4.3",
    "zod": "^3.22.4",
    "speakeasy": "^2.0.0",
    "qrcode": "^1.5.3",
    "nodemailer": "^6.9.8",
    "stripe": "^14.12.0",
    "cookie-parser": "^1.4.6",
    "nanoid": "^3.3.7",
    "helmet": "^7.1.0",
    "cors": "^2.8.5",
    "express-rate-limit": "^7.1.5",
    "winston": "^3.11.0",
    "fast-csv": "^5.0.1"
  },
  "devDependencies": {
    "prisma": "^5.7.1",
    "nodemon": "^3.0.2",
    "jest": "^29.7.0",
    "supertest": "^6.3.4"
  },
  "scripts": {
    "start": "node src/index.js",
    "dev": "nodemon src/index.js",
    "test": "NODE_ENV=test jest --forceExit"
  }
}
```

**.env.example:**
```
PORT=3003
ADMIN_DATABASE_URL=postgresql://nelo_user:nelo_password@postgres:5432/nelo_db?schema=admin
BACKOFFICE_DATABASE_URL=postgresql://nelo_user:nelo_password@postgres:5432/nelo_db?schema=backoffice
BRIDGE_DATABASE_URL=postgresql://nelo_user:nelo_password@postgres:5432/nelo_db
REDIS_URL=redis://redis:6379
ADMIN_JWT_SECRET=
ADMIN_ENCRYPTION_KEY=
SESSION_DURATION_SECS=7200
ADMIN_WHITELIST_IPS=127.0.0.1,::1,::ffff:127.0.0.1
ADMIN_EMAIL=admin@nelo.tv
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM_EMAIL=no-reply@nelo.tv
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
CORS_ORIGINS=http://localhost:5174
LOG_LEVEL=info
```

**Dockerfile:** Node 18 alpine, dumb-init, non-root user (uid 1001), health check `/api/health`, EXPOSE 3003.

**docker-compose.yml:**
```yaml
version: '3.8'
services:
  admin-api:
    build: ./backend
    container_name: admin-api
    restart: unless-stopped
    env_file: ./backend/.env
    ports:
      - "3003:3003"
    networks:
      - nelo_network
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3003/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  admin-frontend:
    build: ./frontend
    container_name: admin-frontend
    restart: unless-stopped
    ports:
      - "5174:80"
    networks:
      - nelo_network
    depends_on:
      - admin-api

networks:
  nelo_network:
    external: true
```

---

### Task 2: Prisma schema + migrations

**File:** `admin/backend/prisma/schema.prisma`

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["multiSchema"]
}

datasource db {
  provider = "postgresql"
  url      = env("ADMIN_DATABASE_URL")
  schemas  = ["admin"]
}

model AdminUser {
  id            String          @id @default(cuid())
  email         String          @unique
  passwordHash  String
  totpSecretEnc String?
  isTotpEnabled Boolean         @default(false)
  lastLoginAt   DateTime?
  lastLoginIp   String?
  isActive      Boolean         @default(true)
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt
  auditLogs     AdminAuditLog[]
  @@map("admin_users")
  @@schema("admin")
}

model SaasPlan {
  id                  String               @id @default(cuid())
  name                String               @unique
  displayName         String
  priceMonthly        Decimal              @db.Decimal(10, 2)
  priceAnnual         Decimal?             @db.Decimal(10, 2)
  features            Json
  maxClients          Int
  isActive            Boolean              @default(true)
  createdAt           DateTime             @default(now())
  updatedAt           DateTime             @updatedAt
  vendorSubscriptions VendorSubscription[]
  @@map("saas_plans")
  @@schema("admin")
}

enum VendorSubscriptionStatus {
  TRIAL
  ACTIVE
  PAST_DUE
  CANCELED
  SUSPENDED
  @@schema("admin")
}

model VendorSubscription {
  id                   String                   @id @default(cuid())
  vendorId             String                   @unique
  planId               String?
  status               VendorSubscriptionStatus @default(TRIAL)
  stripeCustomerId     String?                  @unique
  stripeSubscriptionId String?                  @unique
  currentPeriodStart   DateTime?
  currentPeriodEnd     DateTime?
  trialEnd             DateTime?
  canceledAt           DateTime?
  suspendedAt          DateTime?
  suspendedByAdminId   String?
  createdAt            DateTime                 @default(now())
  updatedAt            DateTime                 @updatedAt
  plan                 SaasPlan?                @relation(fields: [planId], references: [id])
  payments             SaasPayment[]
  @@index([status])
  @@map("vendor_subscriptions")
  @@schema("admin")
}

enum SaasPaymentStatus {
  PAID
  FAILED
  REFUNDED
  @@schema("admin")
}

model SaasPayment {
  id                   String              @id @default(cuid())
  vendorSubscriptionId String
  stripeInvoiceId      String?             @unique
  amount               Decimal             @db.Decimal(10, 2)
  currency             String              @default("EUR")
  status               SaasPaymentStatus
  paidAt               DateTime?
  createdAt            DateTime            @default(now())
  vendorSubscription   VendorSubscription  @relation(fields: [vendorSubscriptionId], references: [id], onDelete: Cascade)
  @@index([vendorSubscriptionId])
  @@map("saas_payments")
  @@schema("admin")
}

model PromoCode {
  id              String    @id @default(cuid())
  code            String    @unique
  discountPercent Int
  maxUses         Int?
  usedCount       Int       @default(0)
  expiresAt       DateTime?
  isActive        Boolean   @default(true)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  @@map("promo_codes")
  @@schema("admin")
}

model AdminAuditLog {
  id         String    @id @default(cuid())
  adminId    String
  action     String
  entityType String
  entityId   String
  metadata   Json?
  ipAddress  String?
  createdAt  DateTime  @default(now())
  admin      AdminUser @relation(fields: [adminId], references: [id])
  @@index([adminId])
  @@index([createdAt])
  @@map("admin_audit_logs")
  @@schema("admin")
}
```

**Migration:** Run `npx prisma migrate dev --name init`

**RLS file:** `admin/backend/prisma/migrations/001_enable_rls.sql`
- Enable RLS on all admin tables
- Policies: admin users can access all rows (no vendor isolation needed — single admin)
- Use `SET LOCAL app.settings.admin_id = <id>` pattern for audit trail

---

### Task 3: Config, utils, middleware

**Files:**

`src/config/prisma.js` — AdminUser schema PrismaClient singleton

`src/config/backoffice.prisma.js` — Backoffice schema PrismaClient (read-only access)
```javascript
const { PrismaClient } = require('@prisma/client');
const backoffice = new PrismaClient({
  datasources: { db: { url: process.env.BACKOFFICE_DATABASE_URL } }
});
module.exports = { backoffice };
```

`src/config/redis.js` — same pattern as backoffice (connect(), client export)

`src/config/stripe.js`:
```javascript
const Stripe = require('stripe');
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
module.exports = stripe;
```

`src/utils/logger.js` — Winston (same as backoffice)

`src/utils/errors.js` — ApiError + Errors dict (same as backoffice)

`src/utils/crypto.js` — AES-256-GCM, reads `ADMIN_ENCRYPTION_KEY` (same iv:enc:tag format)

`src/middleware/ipWhitelist.js`:
```javascript
const WHITELIST = (process.env.ADMIN_WHITELIST_IPS || '')
  .split(',').map(s => s.trim()).filter(Boolean);

module.exports = function ipWhitelist(req, res, next) {
  if (!WHITELIST.length) return next(); // dev mode: no restriction
  const ip = req.ip;
  if (!WHITELIST.includes(ip)) {
    return res.status(403).json({ code: 'FORBIDDEN', message: 'Access denied from this IP' });
  }
  next();
};
```

`src/middleware/security.js` — helmet, CORS (CORS_ORIGINS), rate limit 60 req/15min

`src/middleware/bruteForce.js` — Redis key `admin:login:attempts:<ip>`, 3 attempts/15min

`src/middleware/auth.js`:
```javascript
// Reads access_token httpOnly cookie
// Verifies JWT with ADMIN_JWT_SECRET
// Checks exp (2h, FIXED — no sliding)
// Sets req.adminId
// 401 on missing/invalid/expired token
```

`src/middleware/csrf.js` — X-CSRF-Token header vs csrf_token cookie (same as backoffice)

---

### Task 4: Auth service + TOTP + routes

**`src/services/auth.js`:**
- `issueSession(res, admin)`:
  - JWT exp = 2h FIXED (`expiresIn: '2h'`)
  - NO sliding window, NO refresh token
  - Sets httpOnly `access_token` cookie (SameSite=Strict)
  - Sets non-httpOnly `csrf_token` cookie
  - Writes Redis `admin:session:<sessionId>` with 2h TTL (no lastActivity update)
  - Returns `{ csrfToken, sessionExpiresAt }`
- `revokeSession(req, res)`:
  - Blacklists token in Redis `admin:blacklist:<token>` with remaining TTL
  - Clears cookies, deletes session
- `issuePendingSession(res, adminId)`: 2-min cookie for TOTP step

**`src/services/totp.js`:** Same as backoffice (generateSecret, verifyToken)

**`src/services/email.js`:**
```javascript
const nodemailer = require('nodemailer');

async function sendLoginAlert({ adminEmail, ip, userAgent, timestamp }) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT),
    secure: parseInt(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM_EMAIL,
    to: adminEmail,
    subject: 'Nelo.tv Admin: Connexion détectée',
    html: `<p>Connexion admin détectée le ${timestamp} depuis IP: ${ip}.</p>
           <p>Si ce n'est pas vous, changez immédiatement votre mot de passe.</p>`
  });
}

module.exports = { sendLoginAlert };
```

**`src/routes/auth.js`:**
- `POST /api/auth/login`:
  1. ipWhitelist (applied at app level)
  2. bruteForceGuard middleware
  3. Zod: `{ email: z.string().email(), password: z.string() }`
  4. Find admin by email (404 → generic "Invalid credentials" to avoid enumeration)
  5. bcrypt.compare(password, passwordHash) — salt 14
  6. If mismatch: increment brute force, 401
  7. If `!isTotpEnabled`: return 200 `{ requireTotpSetup: true }` (must set up 2FA)
  8. If `isTotpEnabled`: `issuePendingSession()`, return 200 `{ requireTotp: true }`
  9. NEVER issue full session without TOTP verified
- `POST /api/auth/2fa/verify`:
  1. Read pending_token cookie → verify → get adminId
  2. Fetch admin with totpSecretEnc
  3. speakeasy.totp.verify(decrypted secret, token, window:1)
  4. On success: `issueSession()`, `sendLoginAlert()`, update lastLoginAt/lastLoginIp, clear pending
  5. Return 200 `{ admin: { email }, sessionExpiresAt, csrfToken }`
- `POST /api/auth/2fa/setup`: Generate secret, return QR only (not plaintext)
- `POST /api/auth/2fa/enable`: verifyAuth + verifyCsrf → speakeasy verify → set isTotpEnabled=true
- `POST /api/auth/logout`: verifyAuth + verifyCsrf → revokeSession + audit log
- `GET /api/auth/me`: verifyAuth → return admin safe data

---

## Phase 2 — Business Logic (Tasks 5–9)

### Task 5: Dashboard routes

**`src/services/metrics.js`:**
```javascript
async function computeVendorStats() {
  // Count VendorSubscription by status
  // Returns: { active, trial, pastDue, canceled, suspended, total }
  // Cache Redis: admin:stats with 5min TTL
}

async function computeMRR() {
  // JOIN VendorSubscription + SaasPlan
  // SUM priceMonthly WHERE status IN [ACTIVE, PAST_DUE]
  // Cache Redis: admin:mrr with 5min TTL
  // Returns: { mrr, currency: 'EUR' }
}
```

**`src/routes/dashboard.js`:**
- `GET /api/dashboard/stats`:
  - vendorStats: active/trial/churned/total counts
  - mrr: current MRR
  - monthlyRevenue: 12 months of SaasPayment sums (status=PAID, grouped by month)
  - Response: `{ vendorStats, mrr, monthlyRevenue }`

- `GET /api/dashboard/revenue`:
  - Last 12 months SaasPayment grouped by month
  - SQL: `DATE_TRUNC('month', paidAt)`, sum amounts

- `GET /api/dashboard/activations`:
  - Query `backoffice.subscriptions` (via backoffice PrismaClient)
  - Count new subscriptions per month, last 12 months
  - Group by durationDays (30, 90, 180, 365)

- `GET /api/dashboard/sub-distribution`:
  - Query `backoffice.subscriptions` WHERE status='ACTIVE'
  - Count by durationDays buckets: 30, 90, 180, 365, other
  - Returns pie chart data

All routes: verifyAuth middleware

---

### Task 6: Vendor management routes

**`src/routes/vendors.js`:**

- `GET /api/vendors`:
  - Query `backoffice.vendors` (via backoffice PrismaClient)
  - JOIN with admin.vendor_subscriptions
  - Filters: status (ACTIVE/TRIAL/SUSPENDED/CANCELED), search (email/brandName)
  - Pagination: page, limit
  - **NEVER return**: xtreamUrlEnc, totpSecretEnc
  - Returns: `{ vendors: [...], total, page }`

- `GET /api/vendors/:id`:
  - Fetch from backoffice: vendor + client counts grouped by subscription duration
  - Fetch from admin: VendorSubscription + SaasPayment history
  - Client counts query: `COUNT(*) GROUP BY durationDays WHERE status='ACTIVE'`
  - **NEVER return**: xtreamUrlEnc, xtreamPassword, xtreamUsername, totpSecretEnc, bridgeToken
  - Returns full vendor profile (safe fields only)

- `POST /api/vendors/:id/suspend`:
  - verifyAuth + verifyCsrf
  - Zod: `{ reason: z.string().max(500).optional() }`
  - Update admin.VendorSubscription status=SUSPENDED, suspendedAt=now(), suspendedByAdminId
  - Update backoffice.vendor isActive=false (write to backoffice schema!)
  - Audit log
  - Return 200

- `POST /api/vendors/:id/reinstate`:
  - Reverse of suspend
  - Update status back to ACTIVE
  - Update backoffice.vendor isActive=true
  - Audit log

- `POST /api/vendors/:id/cancel`:
  - Update VendorSubscription status=CANCELED, canceledAt=now()
  - Update backoffice.vendor isActive=false
  - Cancel Stripe subscription if stripeSubscriptionId exists: `stripe.subscriptions.cancel(id)`
  - Audit log

- `PATCH /api/vendors/:id/plan`:
  - Zod: `{ planId: z.string() }`
  - Update VendorSubscription planId
  - If stripeSubscriptionId: update Stripe subscription plan
  - Audit log

---

### Task 7: Billing routes + Stripe webhook handler

**`src/routes/billing.js`:**

- `GET /api/billing/payments`:
  - List SaasPayment with VendorSubscription include (vendorId)
  - Filters: status, vendorId, dateFrom, dateTo
  - Pagination

- `GET /api/billing/export`:
  - Stream CSV of all SaasPayments
  - Columns: vendorId, vendorEmail, planName, amount, currency, status, paidAt, stripeInvoiceId
  - Uses fast-csv

**`src/routes/webhooks.js`:**
```javascript
const express = require('express');
const stripe = require('../config/stripe');
const router = express.Router();

// IMPORTANT: This route must use express.raw(), NOT express.json()
// Registered in app.js BEFORE the global express.json() middleware

router.post('/webhooks/stripe',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      return res.status(400).json({ error: `Webhook signature verification failed` });
    }

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        // Upsert VendorSubscription by stripeCustomerId
        // Update status, currentPeriodStart/End
        break;
      case 'customer.subscription.deleted':
        // Update status=CANCELED
        break;
      case 'invoice.payment_succeeded':
        // Create SaasPayment with status=PAID
        break;
      case 'invoice.payment_failed':
        // Create SaasPayment with status=FAILED
        // Update VendorSubscription status=PAST_DUE
        break;
    }

    res.json({ received: true });
  }
);
```

---

### Task 8: Logs & monitoring routes

**`src/routes/logs.js`:**

- `GET /api/logs/activations`:
  - Query backoffice.subscriptions WHERE status='ACTIVE' ORDER BY createdAt DESC
  - Include: client.firstName, client.lastName, vendor.brandName, xtreamUsername (NO password)
  - Pagination + filters: vendorId, dateFrom, dateTo

- `GET /api/logs/tokens`:
  - Count backoffice.subscriptions grouped by durationDays
  - Filters: status, dateFrom, dateTo
  - Returns: `{ '30': count, '90': count, '180': count, '365': count, 'other': count }`

- `GET /api/logs/renewals`:
  - Query backoffice.subscriptions WHERE updatedAt >= today AND status='ACTIVE' AND startDate != createdAt (renewed)
  - Returns today's renewals

- `GET /api/logs/revocations`:
  - Query backoffice.subscriptions WHERE status='ARCHIVED' AND updatedAt >= today
  - Returns today's revocations

- `GET /api/logs/audit`:
  - Query admin.admin_audit_logs
  - Pagination + filters: action, dateFrom, dateTo
  - Returns full audit trail

- `GET /api/logs/payment-alerts`:
  - Query vendors with VendorSubscription status=PAST_DUE
  - Join with backoffice.vendors for email/brandName
  - Returns vendors with overdue payments

All routes: verifyAuth

---

### Task 9: Plans & promo codes routes

**`src/routes/plans.js`:**

- `GET /api/plans`:
  - List all SaasPlans (active + inactive)

- `PATCH /api/plans/:id`:
  - verifyAuth + verifyCsrf
  - Zod: `{ priceMonthly: z.number().positive().optional(), priceAnnual: z.number().positive().optional(), displayName: z.string().optional(), maxClients: z.number().int().positive().optional(), isActive: z.boolean().optional() }`
  - Update SaasPlan
  - Audit log: action='plan_updated'

- `GET /api/plans/promo-codes`:
  - List all PromoCodes

- `POST /api/plans/promo-codes`:
  - Zod: `{ code: z.string().min(3).max(20).toUpperCase(), discountPercent: z.number().min(1).max(100), maxUses: z.number().int().positive().optional(), expiresAt: z.string().datetime().optional() }`
  - Create PromoCode
  - Audit log

- `DELETE /api/plans/promo-codes/:id`:
  - Soft delete: isActive=false
  - Audit log

---

## Phase 3 — Express App + Server (Task 10)

### Task 10: Express app + server

**`src/app.js` middleware order (CRITICAL):**
```javascript
// 1. cookieParser (must be first)
app.use(cookieParser());

// 2. IP whitelist (SECOND — block non-whitelisted before anything)
app.use(ipWhitelist);

// 3. Stripe webhook (BEFORE json parser — needs raw body)
app.use('/webhooks', webhookRouter);

// 4. JSON parser (after webhook)
app.use(express.json({ limit: '10kb' }));

// 5. Security (helmet, cors, rate limit)
app.use(security);

// 6. Health check (no auth)
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// 7. Routes (auth routes don't need verifyAuth, others do)
app.use('/api/auth', authRouter);
app.use('/api/dashboard', verifyAuth, dashboardRouter);
app.use('/api/vendors', verifyAuth, vendorsRouter);
app.use('/api/billing', verifyAuth, billingRouter);
app.use('/api/logs', verifyAuth, logsRouter);
app.use('/api/plans', verifyAuth, plansRouter);

// 8. 404
// 9. Error handler
```

**`src/index.js`:**
```javascript
async function start() {
  await redis.connect();
  const PORT = process.env.PORT || 3003;
  app.listen(PORT, () => logger.info(`Admin API running on port ${PORT}`));
}
start();
```

---

## Phase 4 — Frontend (Tasks 11–14)

### Task 11: Frontend project setup

- Vite + React 18 + Tailwind CSS + dark theme
- Same colors as backoffice: bg `#0f0f0f`, surface `#1a1a1a`, accent `#00B4D8`, warning `#FF6B35`
- Port 5174 (not 5173 — avoids conflict with backoffice)
- `vite.config.js`: proxy `/api` + `/webhooks` → `http://localhost:3003`
- `src/api/client.js`: axios, withCredentials, CSRF interceptor, 401 → /login
- `src/store/authStore.js`: Zustand with admin, sessionExpiresAt, setAdmin, logout
- `src/hooks/useSessionTimer.js`: 2h FIXED countdown. NO renewal. Auto-logout at 0. Warning at 10min.
- Layout: Sidebar + TopBar with session countdown (shows remaining minutes, no extension button)

**Sidebar navigation links:**
- Dashboard (`/`)
- Vendors (`/vendors`)
- Billing (`/billing`)
- Logs (`/logs`)
- Plans (`/plans`)

---

### Task 12: Auth pages + Dashboard

**`Login.jsx`:**
- Email + password form
- POST `/api/auth/login`
- Handle 3 cases:
  1. `requireTotpSetup: true` → redirect to `/2fa-setup`
  2. `requireTotp: true` → redirect to `/2fa`
  3. Error → show message

**`TwoFactor.jsx`:**
- 6-digit input, auto-submit on 6 digits
- POST `/api/auth/2fa/verify`

**`TwoFactorSetup.jsx`:**
- Fetch QR code from GET `/api/auth/2fa/setup`
- Display QR code image
- 6-digit input to verify and enable

**`Dashboard.jsx`:**
- Top: 5 KPI cards (Active Vendors, Trial, Churned, MRR, Monthly Revenue)
- Middle: Line chart — 12-month revenue (Recharts, stroke `#00B4D8`)
- Middle: Bar chart — 12-month activations (Recharts, fill `#FF6B35`)
- Bottom: Pie chart — subscription distribution by duration (30/90/180/365 days)
- React Query: `queryKey: ['dashboard']`, staleTime: 5min

**`KPICard.jsx`:**
```javascript
export default function KPICard({ label, value, unit, subtext, color = 'text-white' }) {
  return (
    <div className="bg-dark-surface border border-dark-border rounded-lg p-6">
      <p className="text-gray-400 text-sm">{label}</p>
      <p className={`text-3xl font-bold mt-2 ${color}`}>
        {unit && <span className="text-lg mr-1">{unit}</span>}
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {subtext && <p className="text-gray-500 text-xs mt-1">{subtext}</p>}
    </div>
  );
}
```

---

### Task 13: Vendor pages

**`Vendors.jsx`:**
- Search (email/brandName) + status filter (ACTIVE/TRIAL/SUSPENDED/CANCELED/PAST_DUE)
- DataTable: brandName, email, status Badge, plan, activeClients count, action buttons
- Link to `/vendors/:id`

**`VendorDetail.jsx`:**
- Top: vendor info (brandName, email, createdAt) — NO xtreamUrl
- Left: SaaS subscription card (plan, status, billing dates)
- Right: Client distribution table (count per duration: 30/90/180/365 days)
- Bottom: SaaS payment history table
- Action buttons: Suspend / Reinstate / Cancel / Change Plan (ConfirmDialog for destructive actions)

---

### Task 14: Billing + Logs + Plans pages

**`Billing.jsx`:**
- Payment table: vendorEmail, plan, amount, currency, status Badge, paidAt
- Status filter + date range filter
- CSV export button (GET `/api/billing/export`, blob download)

**`Logs.jsx`:**
- Tabs: Activations | Tokens | Today's Renewals | Today's Revocations | Audit | Payment Alerts
- Activations tab: DataTable of recent subscription activations (no Xtream passwords)
- Tokens tab: Count cards by duration (30/90/180/365 days)
- Renewals/Revocations: today's activity
- Audit tab: full admin audit trail (paginated)
- Payment Alerts tab: vendors with PAST_DUE status

**`Plans.jsx`:**
- Plans section: cards showing each plan with edit-in-place price inputs
- Promo codes section: DataTable + "New Promo Code" form

---

## Phase 5 — Docker + Verification (Task 15)

### Task 15: Docker + final verification

**`admin/frontend/Dockerfile`:** Multi-stage (Node 18 build → nginx:alpine serve)

**`admin/frontend/nginx.conf`:**
- SPA fallback (`try_files $uri /index.html`)
- Proxy `/api/` → `http://admin-api:3003`
- Proxy `/webhooks/` → `http://admin-api:3003`
- Static assets: 1y cache, immutable

**Verification checklist:**
1. `docker-compose up -d` (root stack) + `cd admin && docker-compose up -d`
2. Login → 403 from non-whitelisted IP (security check)
3. Login from whitelisted IP → 200 + requireTotp
4. 2FA verify → full session (2h)
5. GET /api/dashboard/stats → vendor counts
6. GET /api/vendors → list (no xtreamUrl in response)
7. POST /api/vendors/:id/suspend → 200, vendor isActive=false in backoffice
8. Stripe webhook: `stripe listen --forward-to localhost:3003/webhooks/stripe`
9. Session expiry: wait 2h or set JWT exp short for testing → auto-logout
10. Audit log: check every action recorded

---

## Execution

Suggested grouping:
- **Group A** (Tasks 1–4): Backend foundation — sequential
- **Group B** (Tasks 5–9): Business routes — parallelize 5+6 and 7+8+9
- **Group C** (Task 10): Express app wiring — after Group B
- **Group D** (Tasks 11–14): Frontend — after Task 10
- **Group E** (Task 15): Docker + verification — last
