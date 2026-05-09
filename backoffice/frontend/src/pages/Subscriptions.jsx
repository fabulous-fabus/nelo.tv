import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';

export default function Subscriptions() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('');
  const [confirmRevoke, setConfirmRevoke] = useState(null);
  const [revokeCountdown, setRevokeCountdown] = useState(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['subscriptions', statusFilter],
    queryFn: () => client.get('/api/subscriptions', { params: { status: statusFilter } }).then(r => r.data)
  });

  const revokeMutation = useMutation({
    mutationFn: (id) => client.post(`/api/subscriptions/${id}/revoke`),
    onSuccess: () => {
      setRevokeCountdown(5);
      const timer = setInterval(() => {
        setRevokeCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setConfirmRevoke(null);
            refetch();
          }
          return prev - 1;
        });
      }, 1000);
    }
  });

  const columns = [
    {
      key: 'client',
      label: 'Client',
      render: (_, row) => `${row.client.firstName} ${row.client.lastName}`
    },
    { key: 'xtreamUsername', label: 'Username', sortable: true },
    {
      key: 'expirationDate',
      label: 'Expires',
      render: (val) => new Date(val).toLocaleDateString()
    },
    { key: 'status', label: 'Status', render: (val) => <Badge status={val} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div className="flex gap-2 text-sm">
          <button onClick={() => navigate(`/subscriptions/${row.id}`)} className="text-accent-primary">
            View
          </button>
          <button onClick={() => setConfirmRevoke(row.id)} className="text-red-400">
            Revoke
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Subscriptions</h1>

      <div className="flex gap-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="EXPIRING_SOON">Expiring Soon</option>
          <option value="EXPIRED">Expired</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="UNPAID">Unpaid</option>
        </select>
      </div>

      {isLoading ? <div>Loading...</div> : <DataTable columns={columns} data={data?.subscriptions || []} />}

      <ConfirmDialog
        isOpen={!!confirmRevoke}
        title="Revoke Subscription"
        message="This will immediately cut off access. Are you sure?"
        confirmText={revokeCountdown ? `Revoking (${revokeCountdown}s)` : 'Revoke'}
        onConfirm={() => revokeMutation.mutate(confirmRevoke)}
        onCancel={() => setConfirmRevoke(null)}
        isLoading={revokeMutation.isPending || !!revokeCountdown}
      />
    </div>
  );
}
