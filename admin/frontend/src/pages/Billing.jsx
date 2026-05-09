import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

const STATUS_COLORS = {
  PAID: 'bg-green-900 text-green-300',
  FAILED: 'bg-red-900 text-red-300',
  REFUNDED: 'bg-gray-700 text-gray-300'
};

export default function Billing() {
  const [status, setStatus] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['billing', status, vendorId, page],
    queryFn: () => api.get('/api/billing/payments', {
      params: { status: status || undefined, vendorId: vendorId || undefined, page, limit: 20 }
    }).then(r => r.data)
  });

  async function handleExport() {
    setExporting(true);
    try {
      const response = await api.get('/api/billing/export', { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `billing-export-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Erreur lors de l\'export');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Facturation</h2>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="px-4 py-2 text-sm bg-accent hover:bg-accent-hover disabled:opacity-50 text-white rounded"
        >
          {exporting ? 'Export...' : 'Exporter CSV'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1); }}
          className="bg-dark-bg border border-dark-border rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-accent"
        >
          <option value="">Tous les statuts</option>
          <option value="PAID">Payé</option>
          <option value="FAILED">Échoué</option>
          <option value="REFUNDED">Remboursé</option>
        </select>
        <input
          type="text"
          placeholder="ID vendeur..."
          value={vendorId}
          onChange={e => { setVendorId(e.target.value); setPage(1); }}
          className="bg-dark-bg border border-dark-border rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-accent w-48"
        />
      </div>

      {/* Table */}
      <div className="bg-dark-surface border border-dark-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-dark-border text-gray-400 text-xs uppercase">
              <th className="text-left px-4 py-3">Vendeur</th>
              <th className="text-left px-4 py-3">Plan</th>
              <th className="text-left px-4 py-3">Montant</th>
              <th className="text-left px-4 py-3">Statut</th>
              <th className="text-left px-4 py-3">Date</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : data?.payments?.map(p => (
              <tr key={p.id} className="border-b border-dark-border hover:bg-dark-bg">
                <td className="px-4 py-3 text-gray-300 text-xs">{p.vendorSubscription?.vendorId?.slice(0, 12)}...</td>
                <td className="px-4 py-3 text-gray-300">{p.vendorSubscription?.plan?.displayName || '—'}</td>
                <td className="px-4 py-3 text-white">{p.amount} {p.currency}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COLORS[p.status] || 'bg-gray-700 text-gray-300'}`}>{p.status}</span>
                </td>
                <td className="px-4 py-3 text-gray-400 text-xs">{p.paidAt ? new Date(p.paidAt).toLocaleDateString('fr-FR') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && (
        <div className="flex items-center gap-3 text-sm text-gray-400">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="disabled:opacity-40 hover:text-white">← Précédent</button>
          <span>Page {page} — {data.total} paiements</span>
          <button onClick={() => setPage(p => p + 1)} disabled={page * 20 >= data.total} className="disabled:opacity-40 hover:text-white">Suivant →</button>
        </div>
      )}
    </div>
  );
}
