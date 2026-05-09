import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import client from '../api/client';
import StatCard from '../components/ui/StatCard';
import { Users, AlertTriangle, Clock, Euro, CheckCircle } from 'react-feather';

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: () => client.get('/api/dashboard/stats').then(r => r.data)
  });

  const { data: revenue, isLoading: revenueLoading } = useQuery({
    queryKey: ['dashboard', 'revenue'],
    queryFn: () => client.get('/api/dashboard/revenue').then(r => r.data)
  });

  const { data: activations, isLoading: activationsLoading } = useQuery({
    queryKey: ['dashboard', 'activations'],
    queryFn: () => client.get('/api/dashboard/activations').then(r => r.data)
  });

  if (statsLoading) return <div className="p-6">Loading...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={CheckCircle} label="Active" value={stats?.active || 0} />
        <StatCard icon={AlertTriangle} label="Expiring Soon" value={stats?.expiringSoon || 0} />
        <StatCard icon={Clock} label="Expired" value={stats?.expired || 0} />
        <StatCard icon={Euro} label="Unpaid" value={stats?.unpaid || 0} />
        <StatCard icon={Users} label="Total" value={stats?.total || 0} />
      </div>

      {/* Revenue Chart */}
      <div className="bg-dark-surface border border-dark-border rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">Monthly Revenue (Last 12 Months)</h2>
        {revenueLoading ? (
          <div>Loading...</div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={revenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="month" stroke="#999" />
              <YAxis stroke="#999" />
              <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
              <Legend />
              <Line type="monotone" dataKey="amount" stroke="#00B4D8" strokeWidth={2} name="Revenue (EUR)" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Activations Chart */}
      <div className="bg-dark-surface border border-dark-border rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">New Activations (Last 12 Months)</h2>
        {activationsLoading ? (
          <div>Loading...</div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={activations}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="month" stroke="#999" />
              <YAxis stroke="#999" />
              <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
              <Legend />
              <Bar dataKey="count" fill="#FF6B35" name="Activations" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
