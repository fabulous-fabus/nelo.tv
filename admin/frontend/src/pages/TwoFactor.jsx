import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuthStore } from '../store/authStore';

export default function TwoFactor() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { setAdmin } = useAuthStore();
  const submitted = useRef(false);

  async function verify(value) {
    if (submitted.current) return;
    submitted.current = true;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/api/auth/2fa/verify', { code: value });
      setAdmin(data.admin, data.sessionExpiresAt);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Code invalide');
      setCode('');
      submitted.current = false;
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(val);
    if (val.length === 6) verify(val);
  }

  return (
    <div className="min-h-screen bg-dark-bg flex items-center justify-center">
      <div className="bg-dark-surface border border-dark-border rounded-lg p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold text-white mb-2">Authentification 2FA</h1>
        <p className="text-gray-400 text-sm mb-6">Entrez le code depuis votre application d'authentification</p>

        <input
          type="text"
          inputMode="numeric"
          value={code}
          onChange={handleChange}
          placeholder="000000"
          maxLength={6}
          autoFocus
          disabled={loading}
          className="w-full bg-dark-bg border border-dark-border rounded px-3 py-3 text-white text-center text-2xl tracking-widest focus:outline-none focus:border-accent disabled:opacity-50"
        />
        {error && <p className="text-danger text-sm mt-3">{error}</p>}
        {loading && <p className="text-gray-400 text-sm mt-3">Vérification...</p>}
      </div>
    </div>
  );
}
