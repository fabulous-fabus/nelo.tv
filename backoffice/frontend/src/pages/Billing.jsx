import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import client from '../api/client';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';

export default function Billing() {
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['payments', statusFilter],
    queryFn: () => client.get('/api/payments', { params: { status: statusFilter } }).then(r => r.data)
  });

  const markPaidMutation = useMutation({
    mutationFn: (id) => client.patch(`/api/payments/${id}`, { status: 'PAID' }),
    onSuccess: () => refetch()
  });

  const markUnpaidMutation = useMutation({
    mutationFn: (id) => client.patch(`/api/payments/${id}`, { status: 'UNPAID' }),
    onSuccess: () => refetch()
  });

  const exportCSV = async () => {
    try {
      const res = await client.get('/api/billing/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `billing-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const columns = [
    {
      key: 'subscription',
      label: 'Subscription',
      render: (_, row) => row.subscription?.xtreamUsername || '—'
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (val, row) => `${val} ${row.currency || 'USD'}`
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => <Badge status={val} />
    },
    {
      key: 'paidAt',
      label: 'Paid',
      render: (val) => val ? new Date(val).toLocaleDateString() : '—'
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div className="flex gap-2 text-sm">
          {row.status === 'UNPAID' && (
            <button
              onClick={() => markPaidMutation.mutate(row.id)}
              disabled={markPaidMutation.isPending}
              className="text-green-400 hover:text-green-300 disabled:opacity-50"
            >
              {markPaidMutation.isPending ? 'Marking...' : 'Mark Paid'}
            </button>
          )}
          {row.status === 'PAID' && (
            <button
              onClick={() => markUnpaidMutation.mutate(row.id)}
              disabled={markUnpaidMutation.isPending}
              className="text-yellow-400 hover:text-yellow-300 disabled:opacity-50"
            >
              {markUnpaidMutation.isPending ? 'Marking...' : 'Mark Unpaid'}
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Billing</h1>
        <button
          onClick={exportCSV}
          className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90"
        >
          Export CSV
        </button>
      </div>

      <div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
        >
          <option value="">All Statuses</option>
          <option value="PAID">Paid</option>
          <option value="UNPAID">Unpaid</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </div>

      {isLoading ? (
        <div className="text-center py-8">Loading...</div>
      ) : (
        <DataTable columns={columns} data={data?.payments || []} />
      )}
    </div>
  );
}
