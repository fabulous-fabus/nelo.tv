import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

const TABS = [
  { key: 'activations', label: 'Activations' },
  { key: 'tokens', label: 'Tokens' },
  { key: 'renewals', label: "Renouvellements du jour" },
  { key: 'revocations', label: 'Révocations du jour' },
  { key: 'audit', label: 'Audit' },
  { key: 'payment-alerts', label: 'Alertes paiement' }
];

export default function Logs() {
  const [tab, setTab] = useState('activations');
  const [page, setPage] = useState(1);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white">Logs & Monitoring</h2>

      {/* Tabs */}
      <div className="flex gap-1 flex-wrap border-b border-dark-border">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setPage(1); }}
            className={`px-4 py-2 text-sm transition-colors ${tab === t.key ? 'text-accent border-b-2 border-accent' : 'text-gray-400 hover:text-white'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'activations' && <ActivationsTab page={page} setPage={setPage} />}
      {tab === 'tokens' && <TokensTab />}
      {tab === 'renewals' && <RenewalsTab />}
      {tab === 'revocations' && <RevocationsTab />}
      {tab === 'audit' && <AuditTab page={page} setPage={setPage} />}
      {tab === 'payment-alerts' && <PaymentAlertsTab />}
    </div>
  );
}

function ActivationsTab({ page, setPage }) {
  const { data, isLoading } = useQuery({
    queryKey: ['logs-activations', page],
    queryFn: () => api.get('/api/logs/activations', { params: { page, limit: 20 } }).then(r => r.data)
  });
  return (
    <div>
      <div className="bg-dark-surface border border-dark-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-dark-border text-gray-400 text-xs uppercase">
              <th className="text-left px-4 py-3">Client</th>
              <th className="text-left px-4 py-3">Vendeur</th>
              <th className="text-left px-4 py-3">Username Xtream</th>
              <th className="text-left px-4 py-3">Durée</th>
              <th className="text-left px-4 py-3">Créé</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">Chargement...</td></tr>
            ) : data?.activations?.map(s => (
              <tr key={s.id} className="border-b border-dark-border hover:bg-dark-bg">
                <td className="px-4 py-3 text-white">{s.client?.firstName} {s.client?.lastName}</td>
                <td className="px-4 py-3 text-gray-300 text-xs">{s.vendorBrandName}</td>
                <td className="px-4 py-3 text-gray-400 font-mono text-xs">{s.xtreamUsername}</td>
                <td className="px-4 py-3 text-gray-300">{s.durationDays}j</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{new Date(s.createdAt).toLocaleDateString('fr-FR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <div className="flex gap-3 mt-3 text-sm text-gray-400">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="disabled:opacity-40 hover:text-white">← Précédent</button>
          <span>{data.total} activations</span>
          <button onClick={() => setPage(p => p + 1)} disabled={page * 20 >= data.total} className="disabled:opacity-40 hover:text-white">Suivant →</button>
        </div>
      )}
    </div>
  );
}

function TokensTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['logs-tokens'],
    queryFn: () => api.get('/api/logs/tokens').then(r => r.data)
  });
  const buckets = [30, 90, 180, 365, 'other'];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {isLoading ? <p className="text-gray-400 col-span-5">Chargement...</p> :
        buckets.map(b => (
          <div key={b} className="bg-dark-surface border border-dark-border rounded-lg p-5 text-center">
            <p className="text-3xl font-bold text-accent">{data?.[String(b)] || 0}</p>
            <p className="text-xs text-gray-400 mt-1">{b === 'other' ? 'Autre' : `${b} jours`}</p>
          </div>
        ))
      }
    </div>
  );
}

function RenewalsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['logs-renewals'],
    queryFn: () => api.get('/api/logs/renewals').then(r => r.data)
  });
  return (
    <div className="text-sm">
      {isLoading ? <p className="text-gray-400">Chargement...</p> : (
        <p className="text-gray-400 mb-3">{data?.total || 0} renouvellement(s) aujourd'hui</p>
      )}
      {data?.renewals?.map(s => (
        <div key={s.id} className="bg-dark-surface border border-dark-border rounded px-4 py-3 mb-2">
          <span className="text-white">{s.client?.firstName} {s.client?.lastName}</span>
          <span className="text-gray-400 ml-3 text-xs">{s.durationDays}j · expire {new Date(s.expirationDate).toLocaleDateString('fr-FR')}</span>
        </div>
      ))}
    </div>
  );
}

function RevocationsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['logs-revocations'],
    queryFn: () => api.get('/api/logs/revocations').then(r => r.data)
  });
  return (
    <div className="text-sm">
      {isLoading ? <p className="text-gray-400">Chargement...</p> : (
        <p className="text-gray-400 mb-3">{data?.total || 0} révocation(s) aujourd'hui</p>
      )}
      {data?.revocations?.map(s => (
        <div key={s.id} className="bg-dark-surface border border-dark-border rounded px-4 py-3 mb-2">
          <span className="text-white">{s.client?.firstName} {s.client?.lastName}</span>
          <span className="text-gray-400 ml-3 text-xs">{s.durationDays}j · révoqué {new Date(s.updatedAt).toLocaleDateString('fr-FR')}</span>
        </div>
      ))}
    </div>
  );
}

function AuditTab({ page, setPage }) {
  const { data, isLoading } = useQuery({
    queryKey: ['logs-audit', page],
    queryFn: () => api.get('/api/logs/audit', { params: { page, limit: 50 } }).then(r => r.data)
  });
  return (
    <div>
      <div className="bg-dark-surface border border-dark-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-dark-border text-gray-400 text-xs uppercase">
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Action</th>
              <th className="text-left px-4 py-3">Entité</th>
              <th className="text-left px-4 py-3">IP</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">Chargement...</td></tr>
            ) : data?.logs?.map(l => (
              <tr key={l.id} className="border-b border-dark-border hover:bg-dark-bg">
                <td className="px-4 py-2 text-gray-400 text-xs">{new Date(l.createdAt).toLocaleString('fr-FR')}</td>
                <td className="px-4 py-2 text-accent font-mono text-xs">{l.action}</td>
                <td className="px-4 py-2 text-gray-300 text-xs">{l.entityType} {l.entityId?.slice(0, 8)}</td>
                <td className="px-4 py-2 text-gray-400 text-xs">{l.ipAddress || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <div className="flex gap-3 mt-3 text-sm text-gray-400">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="disabled:opacity-40 hover:text-white">← Précédent</button>
          <span>{data.total} entrées</span>
          <button onClick={() => setPage(p => p + 1)} disabled={page * 50 >= data.total} className="disabled:opacity-40 hover:text-white">Suivant →</button>
        </div>
      )}
    </div>
  );
}

function PaymentAlertsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['logs-payment-alerts'],
    queryFn: () => api.get('/api/logs/payment-alerts').then(r => r.data)
  });
  return (
    <div className="space-y-2">
      {isLoading ? <p className="text-gray-400">Chargement...</p> : (
        data?.alerts?.length === 0
          ? <p className="text-success text-sm">Aucune alerte paiement</p>
          : data?.alerts?.map(a => (
            <div key={a.vendorId} className="bg-dark-surface border border-warning border-opacity-50 rounded px-4 py-3">
              <p className="text-warning font-medium text-sm">{a.brandName}</p>
              <p className="text-gray-400 text-xs">{a.email} · Période terminée: {a.currentPeriodEnd ? new Date(a.currentPeriodEnd).toLocaleDateString('fr-FR') : '—'}</p>
            </div>
          ))
      )}
    </div>
  );
}
