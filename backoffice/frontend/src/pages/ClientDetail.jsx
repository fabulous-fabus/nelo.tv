import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import client from '../api/client';
import Badge from '../components/ui/Badge';

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['client', id],
    queryFn: () => client.get(`/api/clients/${id}`).then(r => r.data),
    onSuccess: (data) => setNotes(data.notes || '')
  });

  const updateMutation = useMutation({
    mutationFn: (notes) => client.patch(`/api/clients/${id}`, { notes }),
    onSuccess: () => {
      setEditing(false);
      refetch();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: () => client.delete(`/api/clients/${id}`),
    onSuccess: () => navigate('/clients')
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">{data.firstName} {data.lastName}</h1>
        <button
          onClick={() => deleteMutation.mutate()}
          className="px-4 py-2 bg-red-900 text-red-200 rounded hover:bg-red-800"
        >
          Archive
        </button>
      </div>

      <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
        <div>
          <label className="text-gray-400 text-sm">Email</label>
          <p className="text-white">{data.email || '—'}</p>
        </div>
        <div>
          <label className="text-gray-400 text-sm">Phone</label>
          <p className="text-white">{data.phone || '—'}</p>
        </div>
        <div>
          <label className="text-gray-400 text-sm flex justify-between">
            Notes
            {!editing && (
              <button onClick={() => setEditing(true)} className="text-accent-primary">
                Edit
              </button>
            )}
          </label>
          {editing ? (
            <div className="space-y-2 mt-2">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
                rows="3"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => updateMutation.mutate(notes)}
                  disabled={updateMutation.isPending}
                  className="px-4 py-2 bg-accent-primary text-black rounded disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 border border-dark-border rounded"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-gray-300 mt-2">{data.notes || '—'}</p>
          )}
        </div>
      </div>

      {data.subscriptions?.length > 0 && (
        <div className="bg-dark-surface border border-dark-border rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">Subscriptions</h2>
          <div className="space-y-3">
            {data.subscriptions.map((sub) => (
              <div key={sub.id} className="flex justify-between items-center pb-3 border-b border-dark-border">
                <div>
                  <p className="font-medium">{sub.xtreamUsername}</p>
                  <p className="text-sm text-gray-400">Expires {new Date(sub.expirationDate).toLocaleDateString()}</p>
                </div>
                <Badge status={sub.status} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
