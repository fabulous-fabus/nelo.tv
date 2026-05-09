export default function StatCard({ icon: Icon, label, value, trend }) {
  return (
    <div className="bg-dark-surface border border-dark-border rounded-lg p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-400 text-sm">{label}</p>
          <p className="text-3xl font-bold text-white mt-2">{value.toLocaleString()}</p>
          {trend && <p className={`text-sm mt-1 ${trend > 0 ? 'text-green-400' : 'text-red-400'}`}>
            {trend > 0 ? '+' : ''}{trend}% vs last month
          </p>}
        </div>
        {Icon && <Icon className="w-12 h-12 text-accent-primary" />}
      </div>
    </div>
  );
}
