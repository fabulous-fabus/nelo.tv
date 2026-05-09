import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuthStore } from '../store/authStore';

export default function TwoFactorSetup() {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState('loading'); // loading | scan | verify
  const navigate = useNavigate();
  const { setAdmin } = useAuthStore();

  useEffect(() => {
    const email = sessionStorage.getItem('setupEmail');
    const password = sessionStorage.getItem('setupPassword');
    if (!email || !password) {
      navigate('/login');
      return;
    }
    api.post('/api/auth/2fa/setup', { email, password })
      .then(({ data }) => {
        setQrDataUrl(data.qrDataUrl);
        setStep('scan');
      })
      .catch(() => navigate('/login'));
  }, [navigate]);

  async function handleVerify(val) {
    setError('');
    try {
      await api.post('/api/auth/2fa/enable', { code: val });
      sessionStorage.removeItem('setupEmail');
      sessionStorage.removeItem('setupPassword');
      // Now login again to get full session
      navigate('/2fa');
    } catch (err) {
      setError(err.response?.data?.message || 'Code invalide');
      setCode('');
    }
  }

  function handleChange(e) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(val);
    if (val.length === 6) handleVerify(val);
  }

  if (step === 'loading') {
    return (
      <div className="min-h-screen bg-dark-bg flex items-center justify-center">
        <p className="text-gray-400">Génération du QR code...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-bg flex items-center justify-center">
      <div className="bg-dark-surface border border-dark-border rounded-lg p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold text-white mb-2">Configuration 2FA</h1>
        <p className="text-gray-400 text-sm mb-4">Scannez ce QR code avec votre application d'authentification (Google Authenticator, Authy...)</p>

        {qrDataUrl && (
          <div className="flex justify-center mb-6">
            <img src={qrDataUrl} alt="QR Code 2FA" className="w-48 h-48 rounded" />
          </div>
        )}

        <p className="text-gray-400 text-sm mb-2">Entrez le code pour confirmer</p>
        <input
          type="text"
          inputMode="numeric"
          value={code}
          onChange={handleChange}
          placeholder="000000"
          maxLength={6}
          autoFocus
          className="w-full bg-dark-bg border border-dark-border rounded px-3 py-3 text-white text-center text-2xl tracking-widest focus:outline-none focus:border-accent"
        />
        {error && <p className="text-danger text-sm mt-3">{error}</p>}
      </div>
    </div>
  );
}
