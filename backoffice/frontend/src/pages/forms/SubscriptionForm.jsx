import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import client from '../../api/client';

export default function SubscriptionForm() {
  const { clientId } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    clientId: clientId || '',
    durationDays: 30,
    priceAmount: 0
  });

  const mutation = useMutation({
    mutationFn: (data) => client.post('/api/subscriptions', data),
    onSuccess: () => navigate('/subscriptions')
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">New Subscription</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Duration (days)</label>
          <input
            type="number"
            min="1"
            value={formData.durationDays}
            onChange={(e) => setFormData({ ...formData, durationDays: parseInt(e.target.value) })}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Price</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={formData.priceAmount}
            onChange={(e) => setFormData({ ...formData, priceAmount: parseFloat(e.target.value) })}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
          />
        </div>
        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="px-6 py-2 bg-accent-primary text-black rounded font-medium disabled:opacity-50"
          >
            {mutation.isPending ? 'Creating...' : 'Create'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/subscriptions')}
            className="px-6 py-2 border border-dark-border rounded"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
