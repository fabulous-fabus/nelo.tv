import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';

const STATUS_COLORS = {
  ACTIVE: 'bg-green-900 text-green-300',
  TRIAL: 'bg-blue-900 text-blue-300',
  PAST_DUE: 'bg-yellow-900 text-yellow-300',
  SUSPENDED: 'bg-gray-700 text-gray-300',
  CANCELED: 'bg-red-900 text-red-300'
};

function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
      <div className="bg-dark-surface border border-dark-border rounded-lg p-6 max-w-sm w-full mx-4">
        <p className="text-white mb-6">{message}</p>
        <div className="flex gap-3 justify-end">
          <button onClick={onCancel} className="px-4 py-2 text-sm text-gray-400 hover:text-white border border-dark-border rounded">
            Annuler
          </button>
          <button onClick={onConfirm} className="px-4 py-2 text-sm bg-danger hover:bg-red-700 text-white rounded">
            Confirmer
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VendorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(null); // { action, message }

  const { data, isLoading, error } = useQuery({
    queryKey: ['vendor', id],
    queryFn: () => api.get(`/api/vendors/${id}`).then(r => r.data)
  });

  const { data: plans } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get('/api/plans').then(r => r.data)
  });

  const mutation = useMutation({
    mutationFn: ({ action, body }) => api.post(`/api/vendors/${id}/${action}`, body || {}),
    onSuccess: () => {
      queryClient.invalidateQueries(['vendor', id]);
      queryClient.invalidateQueries(['vendors']);
      setConfirm(null);
    },
    onError: (err) => {
      alert(err.response?.data?.message || 'Erreur');
      setConfirm(null);
    }
  });

  const planMutation = useMutation({
    mutationFn: (planId) => api.patch(`/api/vendors/${id}/plan`, { planId }),
    onSuccess: () => queryClient.invalidateQueries(['vendor', id])
  });

  if (isLoading) return <div className="text-gray-400">Chargement...</div>;
  if (error) return <div className="text-danger">Erreur de chargement</div>;

  const { vendor, saasSubscription, clientCounts, paymentHistory } = data;
  const sub = saasSubscription;

  return (
    <div className="space-y-6 max-w-4xl">
      {confirm && (
        <ConfirmDialog
          message={confirm.message}
          onConfirm={() => mutation.mutate({ action: confirm.action, body: confirm.body })}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/vendors')} className="text-gray-400 hover:text-white text-sm">← Retour</button>
        <h2 className="text-xl font-bold text-white">{vendor.brandName}</h2>
        {sub && (
          <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COLORS[sub.status] || 'bg-gray-700 text-gray-300'}`}>
            {sub.status}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Vendor info */}
        <div className="bg-dark-surface border border-dark-border rounded-lg p-4 space-y-2">
          <h3 className="text-white font-medium mb-3">Informations</h3>
          <p className="text-sm"><span className="text-gray-400">Email:</span> <span className="text-white">{vendor.email}</span></p>
          <p className="text-sm"><span className="text-gray-400">Créé le:</span> <span className="text-white">{new Date(vendor.createdAt).toLocaleDateString('fr-FR')}</span></p>
          <p className="text-sm"><span className="text-gray-400">Actif:</span> <span className={vendor.isActive ? 'text-success' : 'text-danger'}>{vendor.isActive ? 'Oui' : 'Non'}</span></p>
        </div>

        {/* SaaS subscription */}
        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-white font-medium mb-3">Abonnement SaaS</h3>
          {sub ? (
            <div className="space-y-2 text-sm">
              <p><span className="text-gray-400">Plan:</span> <span className="text-white">{sub.plan?.displayName || '—'}</span></p>
              <p><span className="text-gray-400">Période:</span> <span className="text-white">{sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString('fr-FR') : '—'}</span></p>
              {/* Change plan */}
              <div className="mt-3">
                <label className="text-gray-400 text-xs block mb-1">Changer de plan</label>
                <select
                  defaultValue={sub.planId}
                  onChange={e => planMutation.mutate(e.target.value)}
                  className="bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-xs"
                >
                  {plans?.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
                </select>
              </div>
            </div>
          ) : (
            <p className="text-gray-400 text-sm">Aucun abonnement SaaS</p>
          )}
        </div>
      </div>

      {/* Client distribution */}
      {clientCounts?.length > 0 && (
        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-white font-medium mb-3">Clients actifs par durée</h3>
          <div className="flex gap-4 flex-wrap">
            {clientCounts.map(row => (
              <div key={row.durationDays} className="text-center">
                <p className="text-2xl font-bold text-accent">{row._count?.id || row.count || 0}</p>
                <p className="text-xs text-gray-400">{row.durationDays}j</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment history */}
      {paymentHistory?.length > 0 && (
        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-white font-medium mb-3">Historique paiements SaaS</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 text-xs uppercase border-b border-dark-border">
                <th className="text-left py-2">Date</th>
                <th className="text-left py-2">Montant</th>
                <th className="text-left py-2">Statut</th>
              </tr>
            </thead>
            <tbody>
              {paymentHistory.map(p => (
                <tr key={p.id} className="border-b border-dark-border">
                  <td className="py-2 text-gray-300">{p.paidAt ? new Date(p.paidAt).toLocaleDateString('fr-FR') : '—'}</td>
                  <td className="py-2 text-white">{p.amount} {p.currency}</td>
                  <td className="py-2">
                    <span className={`px-2 py-0.5 rounded text-xs ${p.status === 'PAID' ? 'bg-green-900 text-green-300' : p.status === 'FAILED' ? 'bg-red-900 text-red-300' : 'bg-gray-700 text-gray-300'}`}>
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Actions */}
      {sub && (
        <div className="flex gap-3 flex-wrap">
          {sub.status !== 'SUSPENDED' && sub.status !== 'CANCELED' && (
            <button
              onClick={() => setConfirm({ action: 'suspend', message: `Suspendre le compte de ${vendor.brandName} ?` })}
              className="px-4 py-2 text-sm bg-warning hover:bg-orange-600 text-white rounded"
            >
              Suspendre
            </button>
          )}
          {sub.status === 'SUSPENDED' && (
            <button
              onClick={() => mutation.mutate({ action: 'reinstate' })}
              className="px-4 py-2 text-sm bg-success hover:bg-green-600 text-white rounded"
            >
              Réactiver
            </button>
          )}
          {sub.status !== 'CANCELED' && (
            <button
              onClick={() => setConfirm({ action: 'cancel', message: `Résilier définitivement le compte de ${vendor.brandName} ? Cette action est irréversible.` })}
              className="px-4 py-2 text-sm bg-danger hover:bg-red-700 text-white rounded"
            >
              Résilier
            </button>
          )}
        </div>
      )}
    </div>
  );
}
