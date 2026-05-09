import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

const STATUS_COLORS = {
  ACTIVE: 'bg-green-900 text-green-300',
  TRIAL: 'bg-blue-900 text-blue-300',
  PAST_DUE: 'bg-yellow-900 text-yellow-300',
  SUSPENDED: 'bg-gray-700 text-gray-300',
  CANCELED: 'bg-red-900 text-red-300'
};

export default function Vendors() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['vendors', search, status, page],
    queryFn: () => api.get('/api/vendors', {
      params: { search: search || undefined, status: status || undefined, page, limit: 20 }
    }).then(r => r.data)
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white">Vendeurs</h2>

      {/* Filters */}
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Rechercher (email, marque)..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="bg-dark-bg border border-dark-border rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-accent w-64"
        />
        <select
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1); }}
          className="bg-dark-bg border border-dark-border rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-accent"
        >
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">Actif</option>
          <option value="TRIAL">Essai</option>
          <option value="PAST_DUE">En retard</option>
          <option value="SUSPENDED">Suspendu</option>
          <option value="CANCELED">Résilié</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-dark-surface border border-dark-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-dark-border text-gray-400 text-xs uppercase">
              <th className="text-left px-4 py-3">Marque</th>
              <th className="text-left px-4 py-3">Email</th>
              <th className="text-left px-4 py-3">Statut SaaS</th>
              <th className="text-left px-4 py-3">Plan</th>
              <th className="text-left px-4 py-3">Créé le</th>
              <th className="text-left px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : data?.vendors?.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Aucun vendeur trouvé</td></tr>
            ) : data?.vendors?.map(v => (
              <tr key={v.id} className="border-b border-dark-border hover:bg-dark-bg transition-colors">
                <td className="px-4 py-3 text-white font-medium">{v.brandName}</td>
                <td className="px-4 py-3 text-gray-300">{v.email}</td>
                <td className="px-4 py-3">
                  {v.saasSubscription ? (
                    <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COLORS[v.saasSubscription.status] || 'bg-gray-700 text-gray-300'}`}>
                      {v.saasSubscription.status}
                    </span>
                  ) : (
                    <span className="text-gray-500 text-xs">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-300 text-xs">{v.saasSubscription?.plan?.displayName || '—'}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{new Date(v.createdAt).toLocaleDateString('fr-FR')}</td>
                <td className="px-4 py-3">
                  <Link to={`/vendors/${v.id}`} className="text-accent hover:underline text-xs">Détails →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {data && (
        <div className="flex items-center gap-3 text-sm text-gray-400">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="disabled:opacity-40 hover:text-white">← Précédent</button>
          <span>Page {page} — {data.total} vendeur{data.total !== 1 ? 's' : ''}</span>
          <button onClick={() => setPage(p => p + 1)} disabled={page * 20 >= data.total} className="disabled:opacity-40 hover:text-white">Suivant →</button>
        </div>
      )}
    </div>
  );
}
