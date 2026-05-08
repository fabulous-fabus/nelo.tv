const { PrismaClient } = require('@prisma/client');

let bridgePrisma;

if (process.env.NODE_ENV === 'production') {
  bridgePrisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.BRIDGE_DATABASE_URL,
      },
    },
  });
} else {
  if (!global.bridgePrisma) {
    global.bridgePrisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.BRIDGE_DATABASE_URL,
        },
      },
      log: ['warn', 'error'],
    });
  }
  bridgePrisma = global.bridgePrisma;
}

module.exports = bridgePrisma;
