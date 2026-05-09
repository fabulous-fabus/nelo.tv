import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import DataTable from '../components/ui/DataTable';

export default function Clients() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['clients', search],
    queryFn: () => client.get('/api/clients', { params: { q: search } }).then(r => r.data)
  });

  const columns = [
    { key: 'firstName', label: 'First Name', sortable: true },
    { key: 'lastName', label: 'Last Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'phone', label: 'Phone' },
    {
      key: 'subscriptions',
      label: 'Active Subs',
      render: (val) => val?.length || 0
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Clients</h1>
        <button
          onClick={() => navigate('/clients/new')}
          className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90"
        >
          New Client
        </button>
      </div>

      <input
        type="text"
        placeholder="Search clients..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
      />

      {isLoading ? (
        <div>Loading...</div>
      ) : (
        <DataTable
          columns={columns}
          data={data?.clients || []}
          onRowClick={(row) => navigate(`/clients/${row.id}`)}
        />
      )}
    </div>
  );
}
