// This seed script uses SQL directly to avoid Prisma client generation issues
require('dotenv').config();
const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function main() {
  console.log('Starting database seed...');

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await client.connect();

  try {
    // Hash password
    const passwordHash = bcrypt.hashSync('test123', 10);
    const userId = 'user_' + Date.now();
    const subscriptionId = 'sub_' + Date.now();

    // Delete existing test user if present
    await client.query('DELETE FROM "User" WHERE username = $1', ['testuser']);

    // Create test user
    await client.query(
      `INSERT INTO "User" (id, username, "passwordHash", "xtreamUrl", "xtreamUsername", "xtreamPassword", platform, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
      [
        userId,
        'testuser',
        passwordHash,
        'encrypted_xtream_url_here',
        'xtream_user',
        'xtream_pass',
        'web',
      ]
    );

    // Create subscription
    await client.query(
      `INSERT INTO "Subscription" (id, "userId", "vendorId", "durationDays", "startDate", "expirationDate", "isActive", "renewalAttempts", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, NOW(), NOW() + INTERVAL '30 days', true, 0, NOW(), NOW())`,
      [subscriptionId, userId, 'vendor-001', 30]
    );

    // Verify
    const result = await client.query('SELECT * FROM "User" WHERE username = $1', [
      'testuser',
    ]);

    console.log('Test user created:', result.rows[0]);
    console.log('Seed completed successfully!');
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error('Seed failed:', e);
  process.exit(1);
});
