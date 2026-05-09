const { PrismaClient } = require('@prisma/client');

const globalForPrisma = global;
const backoffice = globalForPrisma.backofficePrisma ?? new PrismaClient({
  datasources: {
    db: { url: process.env.BACKOFFICE_DATABASE_URL }
  },
  log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error']
});
if (process.env.NODE_ENV !== 'production') globalForPrisma.backofficePrisma = backoffice;

module.exports = { backoffice };
