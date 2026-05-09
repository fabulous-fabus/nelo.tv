export default function Badge({ status }) {
  const statusColors = {
    ACTIVE: 'bg-green-900 text-green-200',
    EXPIRING_SOON: 'bg-orange-900 text-orange-200',
    EXPIRED: 'bg-red-900 text-red-200',
    SUSPENDED: 'bg-gray-700 text-gray-200',
    UNPAID: 'bg-yellow-900 text-yellow-200',
    ARCHIVED: 'bg-slate-800 text-slate-400',
    PAID: 'bg-green-900 text-green-200',
    REFUNDED: 'bg-blue-900 text-blue-200'
  };

  return (
    <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColors[status] || 'bg-gray-700'}`}>
      {status}
    </span>
  );
}
