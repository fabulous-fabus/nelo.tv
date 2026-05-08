const { PrismaClient } = require('@prisma/client');

let prisma;

try {
  prisma = new PrismaClient();
} catch (error) {
  console.error('Failed to initialize PrismaClient:', error);
  throw error;
}

module.exports = prisma;
