const { PrismaClient } = require('@prisma/client');

let bridgePrisma;

try {
  bridgePrisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.BRIDGE_DATABASE_URL,
      },
    },
  });
} catch (error) {
  console.error('Failed to initialize Bridge PrismaClient:', error);
  throw error;
}

module.exports = bridgePrisma;
