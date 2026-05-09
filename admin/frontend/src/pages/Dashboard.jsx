import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import api from '../api/client';
import KPICard from '../components/ui/KPICard';

const PIE_COLORS = ['#00B4D8', '#FF6B35', '#22c55e', '#a855f7', '#6b7280'];

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const [stats, activations, subDist] = await Promise.all([
        api.get('/api/dashboard/stats').then(r => r.data),
        api.get('/api/dashboard/activations').then(r => r.data),
        api.get('/api/dashboard/sub-distribution').then(r => r.data)
      ]);
      return { stats, activations, subDist };
    },
    staleTime: 5 * 60 * 1000
  });

  if (isLoading) return <div className="text-gray-400">Chargement...</div>;
  if (error) return <div className="text-danger">Erreur de chargement</div>;

  const { stats, activations, subDist } = data;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">Tableau de bord</h2>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard label="Actifs" value={stats.vendorStats.active} color="text-success" />
        <KPICard label="Essai" value={stats.vendorStats.trial} color="text-accent" />
        <KPICard label="Résiliés" value={stats.vendorStats.canceled} color="text-danger" />
        <KPICard label="MRR" value={stats.mrr.mrr} unit="€" color="text-accent" />
        <KPICard label="Total vendeurs" value={stats.vendorStats.total} />
      </div>

      {/* Revenue chart */}
      <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
        <h3 className="text-white font-medium mb-4">Revenus mensuels (€)</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={stats.monthlyRevenue}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
            <XAxis dataKey="month" tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #2a2a2a', color: '#fff' }} />
            <Line type="monotone" dataKey="revenue" stroke="#00B4D8" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Activations + Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-white font-medium mb-4">Activations mensuelles</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={activations}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
              <XAxis dataKey="month" tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #2a2a2a', color: '#fff' }} />
              <Bar dataKey="30" stackId="a" fill="#00B4D8" name="30j" />
              <Bar dataKey="90" stackId="a" fill="#FF6B35" name="90j" />
              <Bar dataKey="180" stackId="a" fill="#22c55e" name="180j" />
              <Bar dataKey="365" stackId="a" fill="#a855f7" name="365j" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-white font-medium mb-4">Distribution abonnements actifs</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={subDist} dataKey="count" nameKey="duration" cx="50%" cy="50%" outerRadius={80} label={({ duration, percent }) => `${duration}j ${(percent * 100).toFixed(0)}%`}>
                {subDist.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #2a2a2a', color: '#fff' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
