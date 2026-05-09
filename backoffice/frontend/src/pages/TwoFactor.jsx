import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import client from '../api/client';

export default function TwoFactor() {
  const navigate = useNavigate();
  const setVendor = useAuthStore((s) => s.setVendor);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCodeChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);

    if (value.length === 6) {
      submitCode(value);
    }
  };

  const submitCode = async (verifyCode) => {
    setError('');
    setLoading(true);

    try {
      const res = await client.post('/api/auth/2fa/verify', {
        token: verifyCode,
      });

      setVendor(res.data.vendor);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.details?.message || 'Invalid code');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-bg flex items-center justify-center p-4">
      <div className="bg-dark-surface border border-dark-border rounded-lg p-8 max-w-sm w-full">
        <h1 className="text-2xl font-bold text-accent-primary mb-2">Two-Factor Authentication</h1>
        <p className="text-gray-400 mb-6">Enter the 6-digit code from your authenticator app</p>

        {error && <div className="bg-red-900 text-red-200 p-3 rounded mb-4 text-sm">{error}</div>}

        <input
          type="text"
          value={code}
          onChange={handleCodeChange}
          placeholder="000000"
          maxLength="6"
          autoFocus
          disabled={loading}
          className="w-full text-4xl text-center font-mono px-4 py-3 bg-dark-bg border-2 border-dark-border rounded focus:outline-none focus:border-accent-primary tracking-widest text-white"
        />
        <p className="text-gray-400 text-sm mt-4">Code will submit automatically when complete</p>
      </div>
    </div>
  );
}
