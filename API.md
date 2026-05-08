# Nelo TV API Documentation

Complete API reference for the Nelo TV streaming backend service.

## Base URL

```
http://localhost:3000
```

For production, replace with your deployment URL. All requests should use HTTPS in production.

## Authentication

Most endpoints require Bearer token authentication via the `Authorization` header:

```
Authorization: Bearer <access_token>
```

The access token is obtained from the `/auth/login` endpoint and is valid for the duration of the user's subscription (default 30 days, configurable per user).

Token Format: JWT (JSON Web Token) with HS256 algorithm
- Header: `Authorization: Bearer <token>`
- Token claims include: `userId`, `type` (access/refresh), `iat` (issued at), `exp` (expiration)

## Authentication Endpoints

### POST /auth/login

Authenticate a user with username and password. Returns access and refresh tokens.

**Request:**

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d {
    "username": "user@example.com",
    "password": "SecurePassword123!",
    "device_id": "device-uuid-123",
    "platform": "android"
  }
```

**Body Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| username | string | Yes | User's username or email |
| password | string | Yes | User's password (plaintext, sent over HTTPS) |
| device_id | string | No | Unique device identifier for multi-device tracking |
| platform | string | No | Platform identifier (web, ios, android, smart_tv). Default: web |

**Response (200 OK):**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_at": "2026-06-08T23:35:00Z",
  "subscription_days": 30,
  "platform": "android"
}
```

**Response Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| access_token | string | JWT token for API requests. Valid for subscription duration. Include in Authorization header. |
| refresh_token | string | JWT token for refreshing access token. Keep secure. Valid for 30 days. |
| expires_at | ISO 8601 datetime | When the access token expires |
| subscription_days | number | Days until subscription expires |
| platform | string | Platform used for login |

**Error Responses:**

| Status | Code | Message | Description |
|--------|------|---------|-------------|
| 400 | BAD_REQUEST | Invalid request | Missing or invalid parameters |
| 401 | INVALID_CREDENTIALS | Invalid username or password | User not found or password incorrect |
| 403 | NO_SUBSCRIPTION | No active subscription found | User exists but has no subscription |
| 401 | SUBSCRIPTION_EXPIRED | Subscription has expired | User's subscription period ended |
| 403 | SUBSCRIPTION_SUSPENDED | Subscription is suspended | Subscription marked as inactive |
| 429 | RATE_LIMIT_EXCEEDED | Too many login attempts. Please try again in X seconds | Brute force protection triggered |
| 500 | INTERNAL_ERROR | Internal server error | Server error, check logs |

**Example Error Response:**

```json
{
  "code": "INVALID_CREDENTIALS",
  "message": "Invalid username or password"
}
```

**Security Notes:**
- Passwords must be sent over HTTPS only
- Failed login attempts are tracked per IP address
- After 5 failed attempts, the IP is blocked for 15 minutes
- Brute force protection uses Fibonacci backoff strategy
- All login attempts are logged with IP address and timestamp

---

### POST /auth/refresh

Refresh an expired or expiring access token using a refresh token. Supports automatic subscription renewal.

**Request:**

```bash
curl -X POST http://localhost:3000/auth/refresh \
  -H "Content-Type: application/json" \
  -d {
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
```

**Body Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| refresh_token | string | Yes | The refresh token from login response |

**Response (200 OK):**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_at": "2026-06-08T23:35:00Z"
}
```

**Response Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| access_token | string | New JWT token for API requests |
| refresh_token | string | New refresh token (old one is blacklisted) |
| expires_at | ISO 8601 datetime | When the new access token expires |

**Auto-Renewal:**

If the subscription has expired, the endpoint will automatically attempt renewal:
- Calculates new expiration date by adding subscription duration to current date
- Updates subscription in database with `renewalAttempts` counter
- Issues new tokens with the renewed expiration date
- Logs the renewal event for audit purposes

This allows users to continue using the service seamlessly across subscription boundaries.

**Error Responses:**

| Status | Code | Message | Description |
|--------|------|---------|-------------|
| 400 | MISSING_TOKEN | Authorization token is missing | Refresh token not provided |
| 401 | INVALID_TOKEN | Invalid or expired token | Refresh token is malformed or expired |
| 401 | INVALID_TOKEN_TYPE | Token is not a refresh token | Used an access token instead of refresh token |
| 401 | TOKEN_BLACKLISTED | Token has been revoked | Token was previously revoked via logout |
| 403 | NO_SUBSCRIPTION | No active subscription found | User has no subscription |
| 401 | SUBSCRIPTION_EXPIRED | Subscription has expired | Subscription marked as expired (auto-renewal failed) |
| 403 | SUBSCRIPTION_SUSPENDED | Subscription is suspended | Subscription marked as inactive |
| 500 | INTERNAL_ERROR | Internal server error | Server error, check logs |

**Security Notes:**
- Old refresh token is automatically blacklisted after successful refresh
- Refresh token cannot be reused once a new one is issued
- Both tokens are JWT-signed and cannot be forged
- Token rotation helps prevent token hijacking attacks

---

### POST /auth/logout

Logout a user by blacklisting their current access token. Deletes the session from cache.

**Request:**

```bash
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer <access_token>"
```

**Headers:**

| Header | Value | Required | Description |
|--------|-------|----------|-------------|
| Authorization | Bearer <access_token> | Yes | Access token from login response |

**Response (200 OK):**

```json
{
  "code": "SUCCESS",
  "message": "Logged out successfully"
}
```

**Error Responses:**

| Status | Code | Message | Description |
|--------|------|---------|-------------|
| 401 | MISSING_TOKEN | Authorization token is missing | Authorization header not provided |
| 401 | INVALID_TOKEN | Invalid or expired token | Token is malformed or already expired |
| 500 | INTERNAL_ERROR | Internal server error | Server error, check logs |

**Security Notes:**
- Token is added to Redis blacklist with TTL matching token expiration
- Session data is deleted from Redis cache
- Token cannot be reused after logout
- Logout is logged with user ID and IP address
- Multiple simultaneous tokens can be logged out independently

---

## Content Endpoints

### GET /api/channels

Fetch the list of available channels for the authenticated user. Results are cached for 1 hour to reduce API load.

**Request:**

```bash
curl -X GET http://localhost:3000/api/channels \
  -H "Authorization: Bearer <access_token>"
```

**Response (200 OK):**

```json
[
  {
    "id": "1",
    "name": "Channel 1",
    "number": 1,
    "logo": "http://example.com/logo1.png",
    "category": "Movies"
  },
  {
    "id": "2",
    "name": "Channel 2",
    "number": 2,
    "logo": "http://example.com/logo2.png",
    "category": "Sports"
  }
]
```

**Response Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Unique channel identifier |
| name | string | Channel display name |
| number | number | Channel number |
| logo | string | Channel logo URL |
| category | string | Channel category (Movies, Sports, News, etc.) |

**Caching:**

- Results are cached in Redis for 1 hour (3600 seconds)
- First request fetches from Xtream API and caches result
- Subsequent requests within 1 hour are served from cache
- Cache is bypassed on authentication failure
- Log message indicates `cached` vs `fetched from Xtream`

**Error Responses:**

| Status | Code | Message | Description |
|--------|------|---------|-------------|
| 401 | MISSING_TOKEN | Authorization token is missing | Token not provided |
| 401 | INVALID_TOKEN | Invalid or expired token | Token expired or malformed |
| 404 | USER_NOT_FOUND | User not found | User ID from token not found in database |
| 500 | INTERNAL_ERROR | Internal server error | Failed to fetch channels from Xtream or Redis error |

**Security Notes:**
- Requires valid, non-expired access token
- User data is fetched from authenticated user ID in token
- Xtream credentials are decrypted on each request (not cached)
- Cache key includes user ID to prevent cross-user data leakage

---

### GET /api/stream/:channel_id

Get a signed stream URL for a specific channel. The URL is HMAC-signed and valid for 4 hours.

**Request:**

```bash
curl -X GET http://localhost:3000/api/stream/1 \
  -H "Authorization: Bearer <access_token>"
```

**URL Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| channel_id | string | Yes | The channel ID to stream (from /api/channels response) |

**Response (200 OK):**

```json
{
  "stream_url": "http://localhost:3000/proxy/stream/1?user_id=123&sig=abc123def456&exp=1717977600",
  "expires_in": 14400
}
```

**Response Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| stream_url | string | HMAC-signed URL to stream the channel |
| expires_in | number | Seconds until URL expires (4 hours = 14400 seconds) |

**Signed URL Format:**

The stream URL includes cryptographic signature to prevent tampering:

```
{PROXY_BASE_URL}/{channel_id}?user_id={USER_ID}&sig={HMAC_SIGNATURE}&exp={EXPIRATION_TIMESTAMP}
```

- `PROXY_BASE_URL`: Configured in environment (`PROXY_BASE_URL`)
- `user_id`: User ID from authentication token
- `sig`: HMAC-SHA256 signature of the URL
- `exp`: Unix timestamp when URL expires

**Signature Verification:**

The stream proxy endpoint verifies:
1. URL signature using HMAC-SHA256
2. Signature timestamp hasn't passed
3. User ID matches token claims (optional additional validation)

If any validation fails, the stream request is rejected with 401 Unauthorized.

**Error Responses:**

| Status | Code | Message | Description |
|--------|------|---------|-------------|
| 400 | INVALID_CHANNEL | Channel ID is required | Channel ID not provided in URL |
| 401 | MISSING_TOKEN | Authorization token is missing | Token not provided |
| 401 | INVALID_TOKEN | Invalid or expired token | Token expired or malformed |
| 404 | USER_NOT_FOUND | User not found | User ID from token not found in database |
| 500 | INTERNAL_ERROR | Internal server error | Failed to generate signed URL |

**Security Notes:**
- URLs are signed with HMAC-SHA256 using a secret key
- Signature prevents tampering with URL parameters
- 4-hour expiration limits window for URL reuse
- Each URL is unique per user and channel
- Direct Xtream URLs are never exposed to clients
- Proxy acts as intermediary for stream requests

---

### GET /api/user_info

Get current subscription and account information. Includes expiration alerts and renewal status.

**Request:**

```bash
curl -X GET http://localhost:3000/api/user_info \
  -H "Authorization: Bearer <access_token>"
```

**Response (200 OK - Active Subscription):**

```json
{
  "status": "active",
  "expiration_date": "2026-06-08T23:35:00Z",
  "days_remaining": 31,
  "subscription_days": 30,
  "active_connections": 1,
  "alert": false,
  "alert_message": null
}
```

**Response (200 OK - With Expiration Alert):**

```json
{
  "status": "active",
  "expiration_date": "2026-05-11T23:35:00Z",
  "days_remaining": 3,
  "subscription_days": 30,
  "active_connections": 1,
  "alert": true,
  "alert_message": "Your subscription expires in 3 day(s)"
}
```

**Response Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| status | string | Subscription status: "active" or "inactive" |
| expiration_date | ISO 8601 | When subscription expires |
| days_remaining | number | Days until expiration (rounded up) |
| subscription_days | number | Subscription duration in days |
| active_connections | number | Current active connections (reserved for future use) |
| alert | boolean | Whether expiration alert should be shown |
| alert_message | string or null | Localized alert message (French or English) |

**Expiration Alerts:**

Alerts are triggered based on subscription duration:

| Duration | Threshold | Alert Condition |
|----------|-----------|-----------------|
| 1-30 days | 3 days | Triggered when 3 or fewer days remain |
| 31-90 days | 7 days | Triggered when 7 or fewer days remain |
| 91-180 days | 7 days | Triggered when 7 or fewer days remain |
| 365 days | 14 days | Triggered when 14 or fewer days remain |

Alert messages are provided in both French and English:
- French: "Votre abonnement expire dans X jour(s)"
- English: "Your subscription expires in X day(s)"

For 365-day subscriptions with 7 or fewer days left:
- French: "Dernier rappel: Votre abonnement expire dans X jour(s)"
- English: "Final reminder: Your subscription expires in X day(s)"

**Error Responses:**

| Status | Code | Message | Description |
|--------|------|---------|-------------|
| 401 | MISSING_TOKEN | Authorization token is missing | Token not provided |
| 401 | INVALID_TOKEN | Invalid or expired token | Token expired or malformed |
| 404 | USER_NOT_FOUND | User not found | User ID from token not found in database |
| 404 | SUBSCRIPTION_NOT_FOUND | Subscription not found | User has no subscription record |
| 500 | INTERNAL_ERROR | Internal server error | Server error, check logs |

**Security Notes:**
- Only returns subscription information for authenticated user
- Alert information helps with user retention
- Subscription status can be used to trigger renewal flows
- Time-based alerts prevent surprise expirations

---

## Health Check Endpoint

### GET /api/health

Health check endpoint for monitoring and orchestration. No authentication required.

**Request:**

```bash
curl http://localhost:3000/api/health
```

**Response (200 OK):**

```json
{
  "status": "ok",
  "timestamp": "2026-05-08T23:35:00.000Z",
  "version": "1.0.0"
}
```

**Response Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| status | string | Service status: "ok" or "degraded" |
| timestamp | ISO 8601 | Server time (useful for time sync verification) |
| version | string | API version |

**Use Cases:**
- Docker Compose health checks
- Kubernetes liveness/readiness probes
- Load balancer health verification
- Monitoring and alerting systems

---

## Error Response Format

All error responses follow a consistent format:

```json
{
  "code": "ERROR_CODE",
  "message": "Human-readable error message"
}
```

**Common Error Codes:**

| Code | Status | Meaning |
|------|--------|---------|
| INVALID_CREDENTIALS | 401 | Username/password incorrect |
| SUBSCRIPTION_EXPIRED | 401 | User's subscription period ended |
| SUBSCRIPTION_SUSPENDED | 403 | Subscription is inactive |
| INVALID_TOKEN | 401 | Token is malformed or expired |
| TOKEN_BLACKLISTED | 401 | Token was revoked (logged out) |
| MISSING_TOKEN | 401 | Authorization header missing |
| RATE_LIMIT_EXCEEDED | 429 | Too many requests from IP |
| INVALID_CHANNEL | 400 | Channel ID invalid or missing |
| USER_NOT_FOUND | 404 | User not found in database |
| SUBSCRIPTION_NOT_FOUND | 404 | Subscription record not found |
| NOT_FOUND | 404 | Endpoint not found |
| INTERNAL_ERROR | 500 | Server error |

**Error Response Example:**

```bash
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "code": "SUBSCRIPTION_EXPIRED",
  "message": "Subscription has expired"
}
```

---

## Token Expiration Logic

Access tokens expire based on subscription duration:

1. **At Login**: Access token TTL = subscription duration (e.g., 30 days)
2. **Example Timeline**:
   - User logs in with 30-day subscription
   - Access token issued with 30-day expiration
   - Refresh token issued with 30-day expiration
   - After 25 days, user calls `/auth/refresh`
   - New access token issued with 30-day expiration
   - Old refresh token is blacklisted

3. **After Expiration**:
   - If subscription auto-renewal succeeds: user can call `/auth/refresh` to get new tokens
   - If subscription auto-renewal fails: `/auth/refresh` returns SUBSCRIPTION_EXPIRED error
   - User must log in again via `/auth/login`

4. **Token Claims** (decoded):
```json
{
  "userId": "user-123",
  "type": "access",
  "iat": 1715252100,
  "exp": 1717930500
}
```

---

## Rate Limiting

The API implements per-IP rate limiting to prevent abuse:

**Default Configuration:**
- **Window**: 15 minutes (900,000 ms)
- **Limit**: 100 requests per window
- **Per**: IP address

**Configuration:**
Set via environment variables:
```
RATE_LIMIT_WINDOW_MS=900000      # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100      # 100 requests
```

**Response When Limited:**
```json
HTTP/1.1 429 Too Many Requests

{
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "Too many requests, please try again later"
}
```

**Exceptions:**
- `/api/health` endpoint is excluded from rate limiting
- Health checks can run without triggering limits

**Brute Force Protection:**
Login endpoint has additional protection:
- **Max Attempts**: 5 failed attempts
- **Reset Window**: 15 minutes
- **Backoff Strategy**: Fibonacci (1s, 2s, 3s, 5s, 8s, ...)
- **Max Wait**: 1 hour

```json
HTTP/1.1 429 Too Many Requests

{
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "Too many login attempts. Please try again in 28 seconds"
}
```

---

## Security Notes

### HTTPS/TLS
- All production endpoints must use HTTPS
- API can be deployed behind a reverse proxy (nginx, HAProxy)
- Use proper SSL/TLS certificates (Let's Encrypt recommended)

### Authentication
- Always include `Authorization: Bearer <token>` header
- Never expose tokens in logs or error messages
- Tokens should be stored securely on clients (encrypted storage on mobile)
- Refresh tokens should never be exposed to frontend

### Data Protection
- Sensitive data (Xtream credentials) encrypted with AES-256-GCM
- Passwords hashed with bcryptjs (10+ rounds)
- All data in transit uses HTTPS
- Redis cache uses no persistence by default (volatile)

### CORS
- CORS enabled with whitelist-based origin validation
- Configure `CORS_ORIGINS` for your frontend domains
- Wildcard CORS (`*`) should never be used in production

### Logging
- All authentication events logged (login, refresh, logout)
- Failed attempts logged with IP address
- Sensitive data (passwords, tokens) never logged
- Logs retained per your compliance requirements

### Encryption Keys
- Keep `JWT_SECRET` secure (minimum 32 bytes)
- Keep `ENCRYPTION_KEY` secure (exactly 32 bytes)
- Rotate keys periodically in production
- Never commit secrets to version control (use .env files)
