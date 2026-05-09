const { prisma } = require('../config/prisma');
const { client: redis } = require('../config/redis');
const { backofficePrisma } = require('../config/backoffice.prisma');
const logger = require('../utils/logger');

const STATS_CACHE_TTL = 300; // 5 minutes
const MRR_CACHE_TTL = 300;

async function computeVendorStats() {
  const cached = await redis.get('admin:stats');
  if (cached) return JSON.parse(cached);

  const counts = await prisma.vendorSubscription.groupBy({
    by: ['status'],
    _count: { id: true }
  });

  const stats = { active: 0, trial: 0, pastDue: 0, canceled: 0, suspended: 0, total: 0 };
  for (const row of counts) {
    const count = row._count.id;
    stats.total += count;
    if (row.status === 'ACTIVE') stats.active = count;
    else if (row.status === 'TRIAL') stats.trial = count;
    else if (row.status === 'PAST_DUE') stats.pastDue = count;
    else if (row.status === 'CANCELED') stats.canceled = count;
    else if (row.status === 'SUSPENDED') stats.suspended = count;
  }

  await redis.setEx('admin:stats', STATS_CACHE_TTL, JSON.stringify(stats));
  return stats;
}

async function computeMRR() {
  const cached = await redis.get('admin:mrr');
  if (cached) return JSON.parse(cached);

  const subs = await prisma.vendorSubscription.findMany({
    where: { status: { in: ['ACTIVE', 'PAST_DUE'] } },
    include: { plan: { select: { priceMonthly: true } } }
  });

  const mrr = subs.reduce((sum, sub) => {
    return sum + parseFloat(sub.plan?.priceMonthly || 0);
  }, 0);

  const result = { mrr: parseFloat(mrr.toFixed(2)), currency: 'EUR' };
  await redis.setEx('admin:mrr', MRR_CACHE_TTL, JSON.stringify(result));
  return result;
}

module.exports = { computeVendorStats, computeMRR };
