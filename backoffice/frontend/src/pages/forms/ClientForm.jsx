import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import client from '../../api/client';

export default function ClientForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [formData, setFormData] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  const [errors, setErrors] = useState({});

  const { data } = useQuery({
    queryKey: ['client', id],
    queryFn: () => client.get(`/api/clients/${id}`).then(r => r.data),
    enabled: !isNew,
    onSuccess: (data) => setFormData(data)
  });

  const mutation = useMutation({
    mutationFn: (data) =>
      isNew
        ? client.post('/api/clients', data)
        : client.patch(`/api/clients/${id}`, data),
    onSuccess: () => navigate('/clients')
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!formData.firstName) newErrors.firstName = 'Required';
    if (!formData.lastName) newErrors.lastName = 'Required';

    if (Object.keys(newErrors).length) {
      setErrors(newErrors);
      return;
    }

    mutation.mutate(formData);
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">{isNew ? 'New Client' : 'Edit Client'}</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">First Name *</label>
          <input
            type="text"
            value={formData.firstName}
            onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
          />
          {errors.firstName && <p className="text-red-400 text-sm mt-1">{errors.firstName}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Last Name *</label>
          <input
            type="text"
            value={formData.lastName}
            onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
          />
          {errors.lastName && <p className="text-red-400 text-sm mt-1">{errors.lastName}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Email</label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Phone</label>
          <input
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
          />
        </div>
        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="px-6 py-2 bg-accent-primary text-black rounded font-medium disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/clients')}
            className="px-6 py-2 border border-dark-border rounded"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
