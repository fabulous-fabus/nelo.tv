const { PrismaClient } = require('@prisma/client');

let prisma;

const logLevel = process.env.NODE_ENV === 'test' ? [] : ['warn', 'error'];

if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient({ log: logLevel });
} else {
  if (!global.prisma) {
    global.prisma = new PrismaClient({
      log: logLevel,
    });
  }
  prisma = global.prisma;
}

const withVendorContext = async (vendorId, fn) => {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SET LOCAL app.settings.current_vendor_id = '${vendorId}'`);
    return fn(tx);
  });
};

module.exports = { prisma, withVendorContext };
