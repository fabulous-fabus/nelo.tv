import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';

export default function Plans() {
  const queryClient = useQueryClient();
  const [newPromo, setNewPromo] = useState({ code: '', discountPercent: '', maxUses: '', expiresAt: '' });
  const [promoError, setPromoError] = useState('');

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get('/api/plans').then(r => r.data)
  });

  const { data: promos, isLoading: promosLoading } = useQuery({
    queryKey: ['promo-codes'],
    queryFn: () => api.get('/api/plans/promo-codes').then(r => r.data)
  });

  const patchPlan = useMutation({
    mutationFn: ({ id, data }) => api.patch(`/api/plans/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries(['plans'])
  });

  const createPromo = useMutation({
    mutationFn: (data) => api.post('/api/plans/promo-codes', data),
    onSuccess: () => {
      queryClient.invalidateQueries(['promo-codes']);
      setNewPromo({ code: '', discountPercent: '', maxUses: '', expiresAt: '' });
      setPromoError('');
    },
    onError: (err) => setPromoError(err.response?.data?.message || 'Erreur')
  });

  const deletePromo = useMutation({
    mutationFn: (id) => api.delete(`/api/plans/promo-codes/${id}`),
    onSuccess: () => queryClient.invalidateQueries(['promo-codes'])
  });

  function handlePromoSubmit(e) {
    e.preventDefault();
    setPromoError('');
    createPromo.mutate({
      code: newPromo.code,
      discountPercent: parseInt(newPromo.discountPercent),
      maxUses: newPromo.maxUses ? parseInt(newPromo.maxUses) : undefined,
      expiresAt: newPromo.expiresAt || undefined
    });
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-white mb-4">Plans SaaS</h2>
        {plansLoading ? <p className="text-gray-400">Chargement...</p> : (
          <div className="space-y-3">
            {plans?.map(plan => (
              <div key={plan.id} className="bg-dark-surface border border-dark-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-white font-medium">{plan.displayName}</h3>
                  <span className={`text-xs px-2 py-1 rounded ${plan.isActive ? 'bg-green-900 text-green-300' : 'bg-gray-700 text-gray-400'}`}>
                    {plan.isActive ? 'Actif' : 'Inactif'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <label className="text-gray-400 text-xs block mb-1">Prix mensuel (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      defaultValue={plan.priceMonthly}
                      onBlur={e => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val) && val !== parseFloat(plan.priceMonthly)) {
                          patchPlan.mutate({ id: plan.id, data: { priceMonthly: val } });
                        }
                      }}
                      className="bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-sm w-full focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-gray-400 text-xs block mb-1">Max clients</label>
                    <input
                      type="number"
                      defaultValue={plan.maxClients || ''}
                      onBlur={e => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val)) patchPlan.mutate({ id: plan.id, data: { maxClients: val } });
                      }}
                      className="bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-sm w-full focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-xl font-bold text-white mb-4">Codes promo</h2>

        {/* New promo form */}
        <form onSubmit={handlePromoSubmit} className="bg-dark-surface border border-dark-border rounded-lg p-4 mb-4 space-y-3">
          <h3 className="text-white font-medium text-sm">Nouveau code promo</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-gray-400 text-xs block mb-1">Code</label>
              <input
                type="text"
                value={newPromo.code}
                onChange={e => setNewPromo(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="PROMO20"
                required
                className="w-full bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1">Réduction (%)</label>
              <input
                type="number"
                value={newPromo.discountPercent}
                onChange={e => setNewPromo(p => ({ ...p, discountPercent: e.target.value }))}
                min={1} max={100}
                required
                className="w-full bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1">Utilisations max (optionnel)</label>
              <input
                type="number"
                value={newPromo.maxUses}
                onChange={e => setNewPromo(p => ({ ...p, maxUses: e.target.value }))}
                min={1}
                className="w-full bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1">Expire le (optionnel)</label>
              <input
                type="datetime-local"
                value={newPromo.expiresAt}
                onChange={e => setNewPromo(p => ({ ...p, expiresAt: e.target.value }))}
                className="w-full bg-dark-bg border border-dark-border rounded px-2 py-1 text-white text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>
          {promoError && <p className="text-danger text-xs">{promoError}</p>}
          <button type="submit" disabled={createPromo.isPending} className="px-4 py-2 text-sm bg-accent hover:bg-accent-hover disabled:opacity-50 text-white rounded">
            {createPromo.isPending ? 'Création...' : 'Créer le code'}
          </button>
        </form>

        {/* Promo table */}
        {promosLoading ? <p className="text-gray-400">Chargement...</p> : (
          <div className="bg-dark-surface border border-dark-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-dark-border text-gray-400 text-xs uppercase">
                  <th className="text-left px-4 py-3">Code</th>
                  <th className="text-left px-4 py-3">Réduction</th>
                  <th className="text-left px-4 py-3">Utilisations</th>
                  <th className="text-left px-4 py-3">Expire</th>
                  <th className="text-left px-4 py-3">Statut</th>
                  <th className="text-left px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {promos?.map(promo => (
                  <tr key={promo.id} className="border-b border-dark-border hover:bg-dark-bg">
                    <td className="px-4 py-3 text-white font-mono">{promo.code}</td>
                    <td className="px-4 py-3 text-accent">{promo.discountPercent}%</td>
                    <td className="px-4 py-3 text-gray-300">{promo.usedCount}{promo.maxUses ? `/${promo.maxUses}` : ''}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{promo.expiresAt ? new Date(promo.expiresAt).toLocaleDateString('fr-FR') : '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs ${promo.isActive ? 'bg-green-900 text-green-300' : 'bg-gray-700 text-gray-400'}`}>
                        {promo.isActive ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {promo.isActive && (
                        <button
                          onClick={() => deletePromo.mutate(promo.id)}
                          className="text-danger hover:text-red-400 text-xs"
                        >
                          Désactiver
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
