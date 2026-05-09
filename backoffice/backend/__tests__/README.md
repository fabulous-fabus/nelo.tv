# Integration Tests

This directory contains integration tests for the Nelo TV Backoffice API using Jest and Supertest.

## Setup Requirements

### 1. Test Database

Create a test database:

```bash
createdb nelo_test_db
psql nelo_test_db < schema.sql  # Apply migrations
```

Or using PostgreSQL connection string directly:

```bash
psql postgresql://nelo_user:nelo_password@localhost:5432/postgres
CREATE DATABASE nelo_test_db;
```

Then run migrations:

```bash
BACKOFFICE_DATABASE_URL=postgresql://nelo_user:nelo_password@localhost:5432/nelo_test_db?schema=backoffice \
BRIDGE_DATABASE_URL=postgresql://nelo_user:nelo_password@localhost:5432/nelo_test_db \
npx prisma migrate deploy
```

### 2. Redis

Ensure Redis is running on localhost:6379. Tests use database slot 1 (configured in .env.test):

```bash
redis-cli
> SELECT 1
> FLUSHDB  # Clean before tests
```

### 3. Environment Configuration

The `.env.test` file contains all test-specific configurations:

```env
NODE_ENV=test
BACKOFFICE_DATABASE_URL=postgresql://...nelo_test_db?schema=backoffice
BRIDGE_DATABASE_URL=postgresql://...nelo_test_db
REDIS_URL=redis://localhost:6379/1
BACKOFFICE_JWT_SECRET=test_secret_key_123_for_backoffice_tests
# ... other test configs
```

## Running Tests

### Run All Tests

```bash
npm test
```

### Run Tests in Watch Mode

```bash
npm run test:watch
```

### Run Specific Test File

```bash
NODE_ENV=test jest __tests__/auth.test.js
```

### Run Tests with Coverage

```bash
NODE_ENV=test jest --coverage
```

## Test Structure

### `auth.test.js`

Tests authentication flows:

- **POST /auth/login**
  - Valid credentials → 200 + httpOnly cookie
  - Invalid password → 401
  - Non-existent email → 401
  - 2FA enabled vendor → 200 + requireTotp=true
  - Inactive vendor → 403
  - Invalid email format → 400
  - Missing password → 400

- **POST /auth/2fa/verify**
  - Invalid token format → 400
  - Non-numeric token → 400
  - Invalid 2FA code → 401
  - Missing pending token → 401

- **GET /auth/me**
  - Valid token → 200 + vendor data (sensitive fields excluded)
  - No token → 401
  - Invalid token → 401
  - Deleted vendor → 404

- **POST /auth/logout**
  - Valid token + CSRF → 200 + session cleared
  - No token → 401
  - No CSRF token → 403
  - Invalid CSRF token → 403
  - Token blacklisted after logout

- **Session Security**
  - HttpOnly cookie flags set
  - Token invalid after logout
  - Multiple sessions allowed (stateless JWT)

### `subscriptions.test.js`

Tests subscription CRUD and revocation:

- **GET /api/subscriptions**
  - List with pagination (page, limit)
  - Enforce limit maximum (100)
  - Default pagination values
  - 401 without auth

- **POST /api/subscriptions**
  - Create with full data → 201
  - Create with minimal data → 201
  - Invalid client ID → 4xx
  - Invalid URL → 400
  - Negative duration → 400
  - No CSRF token → 403
  - No auth token → 401

- **GET /api/subscriptions/:id**
  - Get subscription details → 200
  - Include client and payments
  - Non-existent ID → 404
  - No auth → 401

- **PATCH /api/subscriptions/:id**
  - Modify price → 200
  - Modify currency → 200
  - Modify duration → 200
  - Modify multiple fields → 200
  - Invalid duration → 400
  - No CSRF → 403
  - Non-existent ID → 404

- **POST /api/subscriptions/:id/suspend**
  - Suspend subscription → 200 + status=SUSPENDED
  - No CSRF → 403
  - Non-existent ID → 404

- **POST /api/subscriptions/:id/revoke**
  - Revoke subscription → 200 + status=ARCHIVED
  - **Redis Verification**: Blacklist token with TTL matching subscription expiration
  - No CSRF → 403
  - Non-existent ID → 404

- **Vendor Isolation**
  - Vendors cannot see other vendors' subscriptions
  - Row-level security enforced via Prisma context
  - List queries filtered by vendor

## Key Testing Patterns

### Session Management

```javascript
const loginRes = await request(app)
  .post('/auth/login')
  .send({ email, password });

const meRes = await request(app)
  .get('/auth/me')
  .set('Cookie', loginRes.headers['set-cookie']);
```

### CSRF Protection

```javascript
const csrfToken = loginRes.body.csrfToken;

await request(app)
  .post('/api/subscriptions')
  .set('X-CSRF-Token', csrfToken)
  .set('Cookie', loginRes.headers['set-cookie']);
```

### Redis Verification

```javascript
const blacklisted = await redis.get(`blacklist:${token}`);
expect(blacklisted).toBe('true');
```

## Database Cleanup

Tests automatically clean up after themselves using `afterAll` hooks:

```javascript
afterAll(async () => {
  await prisma.vendor.deleteMany();
  await prisma.$disconnect();
  await redis.flushDb();
  await redis.quit();
});
```

## Troubleshooting

### Connection Refused

Ensure PostgreSQL and Redis are running:

```bash
psql --version  # Check PostgreSQL
redis-cli ping  # Should return PONG
```

### Test Timeout

Increase timeout in jest.config.js if tests take longer:

```javascript
testTimeout: 15000  // 15 seconds
```

### Redis Key Conflicts

Tests flush Redis DB 1 at startup. Ensure you're using correct Redis database in .env.test:

```env
REDIS_URL=redis://localhost:6379/1  # Must be different from dev (slot 0)
```

### Prisma Schema Mismatch

Ensure test database has latest schema:

```bash
npm run migrate
```

## Performance Notes

- Auth tests: ~50-100ms each
- Subscription tests: ~100-200ms each (due to Bridge client calls)
- Total test suite: ~2-3 seconds
- Redis blacklist verification: <100ms (critical for revocation)

## CI/CD Integration

To run in CI/CD pipeline:

```bash
# Ensure test DB exists
createdb nelo_test_db 2>/dev/null || true

# Run migrations
NODE_ENV=test npx prisma migrate deploy

# Run tests
npm test
```

Example GitHub Actions:

```yaml
- name: Run Integration Tests
  run: |
    npm install
    npm test
```
