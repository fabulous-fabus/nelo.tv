import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import client from '../../api/client';

export default function TwoFASetup({ qrDataUrl, secret, onSuccess, onClose }) {
  const [code, setCode] = useState('');

  const enableMutation = useMutation({
    mutationFn: (code) => client.post('/api/auth/2fa/enable', { code }),
    onSuccess: () => {
      setCode('');
      onSuccess();
    }
  });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-dark-surface border border-dark-border rounded-lg p-6 max-w-md w-full mx-4">
        <h2 className="text-xl font-bold mb-4">Set Up Two-Factor Authentication</h2>

        {qrDataUrl && (
          <div className="mb-6 flex justify-center">
            <img src={qrDataUrl} alt="2FA QR Code" className="w-48 h-48 border border-dark-border rounded" />
          </div>
        )}

        <div className="mb-6 space-y-4">
          <p className="text-gray-400 text-sm">
            Scan this QR code with your authenticator app (Google Authenticator, Microsoft Authenticator, Authy, etc.)
          </p>

          {secret && (
            <div>
              <p className="text-gray-400 text-sm mb-2">Or enter this code manually:</p>
              <div className="bg-dark-bg border border-dark-border rounded p-3 font-mono text-sm text-center text-accent-primary">
                {secret}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <label className="block text-sm text-gray-400">
            Enter the 6-digit code from your authenticator app:
          </label>
          <input
            type="text"
            placeholder="000000"
            maxLength="6"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full text-4xl text-center font-mono px-4 py-3 bg-dark-bg border-2 border-dark-border rounded focus:outline-none focus:border-accent-primary tracking-widest"
            autoFocus
          />
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            disabled={enableMutation.isPending}
            className="flex-1 px-4 py-2 border border-dark-border rounded hover:bg-dark-bg disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => enableMutation.mutate(code)}
            disabled={code.length !== 6 || enableMutation.isPending}
            className="flex-1 px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90 disabled:opacity-50"
          >
            {enableMutation.isPending ? 'Verifying...' : 'Verify & Enable'}
          </button>
        </div>

        {enableMutation.isError && (
          <p className="text-red-400 text-sm mt-4 text-center">
            Invalid code. Please try again.
          </p>
        )}
      </div>
    </div>
  );
}
