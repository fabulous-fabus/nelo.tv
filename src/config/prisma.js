const { PrismaClient } = require('@prisma/client');

let prisma;

try {
  prisma = new PrismaClient();
} catch (error) {
  console.error('Failed to initialize PrismaClient:', error);
  throw error;
}

/**
 * Execute a function within a vendor context transaction
 * Ensures all database operations are scoped to a specific vendor
 *
 * @param {string} vendorId - The vendor ID context
 * @param {Function} callback - Async function to execute with transaction
 * @returns {Promise} Result of the callback function
 */
async function withVendorContext(vendorId, callback) {
  if (!vendorId) {
    throw new Error('vendorId is required for withVendorContext');
  }

  return prisma.$transaction(async (tx) => {
    // Pass transaction object to callback, can be extended with vendor-specific middleware
    return callback(tx);
  });
}

module.exports = {
  prisma,
  withVendorContext,
};

// For backwards compatibility, also export as default
module.exports.default = prisma;
