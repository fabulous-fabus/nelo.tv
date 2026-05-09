import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import client from '../api/client';
import Badge from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';

export default function SubscriptionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['subscription', id],
    queryFn: () => client.get(`/api/subscriptions/${id}`).then(r => r.data)
  });

  const revokeMutation = useMutation({
    mutationFn: () => client.post(`/api/subscriptions/${id}/revoke`),
    onSuccess: () => {
      setConfirmRevoke(false);
      refetch();
    }
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">{data.xtreamUsername}</h1>
        <Badge status={data.status} />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
          <div>
            <label className="text-gray-400 text-sm">Client</label>
            <p className="text-white">
              {data.client.firstName} {data.client.lastName}
            </p>
          </div>
          <div>
            <label className="text-gray-400 text-sm">Username</label>
            <p className="text-white font-mono">{data.xtreamUsername}</p>
          </div>
          <div>
            <label className="text-gray-400 text-sm">Expires</label>
            <p className="text-white">{new Date(data.expirationDate).toLocaleDateString()}</p>
          </div>
          <div>
            <label className="text-gray-400 text-sm">Price</label>
            <p className="text-white">
              {data.priceAmount} {data.currency}
            </p>
          </div>
        </div>

        <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
          <h2 className="font-bold">Actions</h2>
          <button className="w-full px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90">
            Renew
          </button>
          <button className="w-full px-4 py-2 bg-yellow-900 text-yellow-200 rounded font-medium hover:bg-opacity-90">
            Suspend
          </button>
          <button
            onClick={() => setConfirmRevoke(true)}
            className="w-full px-4 py-2 bg-red-900 text-red-200 rounded font-medium hover:bg-opacity-90"
          >
            Revoke
          </button>
        </div>
      </div>

      {data.payments?.length > 0 && (
        <div className="bg-dark-surface border border-dark-border rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">Payment History</h2>
          <div className="space-y-2">
            {data.payments.map((payment) => (
              <div key={payment.id} className="flex justify-between items-center pb-2 border-b border-dark-border">
                <div>
                  <p>
                    {payment.amount} {payment.currency}
                  </p>
                  <p className="text-sm text-gray-400">{new Date(payment.createdAt).toLocaleDateString()}</p>
                </div>
                <Badge status={payment.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmRevoke}
        title="Revoke Subscription"
        message="This will immediately cut off access. Are you sure?"
        confirmText="Revoke"
        onConfirm={() => revokeMutation.mutate()}
        onCancel={() => setConfirmRevoke(false)}
        isLoading={revokeMutation.isPending}
      />
    </div>
  );
}
