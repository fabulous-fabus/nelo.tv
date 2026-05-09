const { PrismaClient } = require('@prisma/client');

const backoffice = new PrismaClient({
  datasources: {
    db: { url: process.env.BACKOFFICE_DATABASE_URL }
  },
  log: process.env.NODE_ENV === 'development' ? ['error'] : ['error']
});

module.exports = { backoffice };
