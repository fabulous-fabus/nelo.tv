const { PrismaClient } = require('@prisma/client');

let bridgePrisma;

const logLevel = process.env.NODE_ENV === 'test' ? [] : ['warn', 'error'];

if (process.env.NODE_ENV === 'production') {
  bridgePrisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.BRIDGE_DATABASE_URL,
      },
    },
    log: logLevel,
  });
} else {
  if (!global.bridgePrisma) {
    global.bridgePrisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.BRIDGE_DATABASE_URL,
        },
      },
      log: logLevel,
    });
  }
  bridgePrisma = global.bridgePrisma;
}

module.exports = bridgePrisma;
