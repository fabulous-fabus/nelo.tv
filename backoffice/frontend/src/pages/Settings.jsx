import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import client from '../api/client';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TwoFASetup from '../components/ui/TwoFASetup';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('brand');
  const [editingBrand, setEditingBrand] = useState(false);
  const [brandData, setBrandData] = useState({ brandName: '', logoUrl: '' });
  const [confirmPassword, setConfirmPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [xtreamUrl, setXtreamUrl] = useState('');

  // Credentials form state
  const [twilioData, setTwilioData] = useState({
    twilioAccountSid: '',
    twilioAuthToken: '',
    twilioFromNumber: ''
  });
  const [smtpData, setSmtpData] = useState({
    smtpHost: '',
    smtpPort: '',
    smtpUsername: '',
    smtpPassword: ''
  });

  // Templates form state
  const [templatesData, setTemplatesData] = useState({
    smsTemplate: '',
    emailSubject: '',
    emailBody: ''
  });

  // 2FA modal state
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [twoFAData, setTwoFAData] = useState({ qrDataUrl: null, secret: null });

  const { data: settings, isLoading, refetch } = useQuery({
    queryKey: ['settings'],
    queryFn: () => client.get('/api/settings').then(r => r.data),
    onSuccess: (data) => {
      setBrandData({
        brandName: data.brandName || '',
        logoUrl: data.logoUrl || ''
      });
      setTwilioData({
        twilioAccountSid: data.twilioAccountSid || '',
        twilioAuthToken: data.twilioAuthToken || '',
        twilioFromNumber: data.twilioFromNumber || ''
      });
      setSmtpData({
        smtpHost: data.smtpHost || '',
        smtpPort: data.smtpPort || '',
        smtpUsername: data.smtpUsername || '',
        smtpPassword: data.smtpPassword || ''
      });
      setTemplatesData({
        smsTemplate: data.smsTemplate || '',
        emailSubject: data.emailSubject || '',
        emailBody: data.emailBody || ''
      });
    }
  });

  const updateBrandMutation = useMutation({
    mutationFn: (data) => client.patch('/api/settings', data),
    onSuccess: () => {
      setEditingBrand(false);
      refetch();
    }
  });

  const revealXtreamMutation = useMutation({
    mutationFn: (pwd) => client.post('/api/settings/xtream-url/reveal', { password: pwd }),
    onSuccess: (res) => {
      setXtreamUrl(res.data.xtreamUrl);
      setPassword('');
      setConfirmPassword(false);
    }
  });

  const updateCredentialsMutation = useMutation({
    mutationFn: (data) => client.patch('/api/settings/credentials', data),
    onSuccess: () => {
      refetch();
      setTwilioData(prev => ({ ...prev, twilioAuthToken: '' }));
      setSmtpData(prev => ({ ...prev, smtpPassword: '' }));
    }
  });

  const updateTemplatesMutation = useMutation({
    mutationFn: (data) => client.patch('/api/settings/templates', data),
    onSuccess: () => refetch()
  });

  const enable2FAMutation = useMutation({
    mutationFn: () => client.post('/api/auth/2fa/setup'),
    onSuccess: (res) => {
      setTwoFAData({
        qrDataUrl: res.data.qrDataUrl,
        secret: res.data.secret
      });
      setShow2FAModal(true);
    }
  });

  const disable2FAMutation = useMutation({
    mutationFn: (password) => client.post('/api/auth/2fa/disable', { password }),
    onSuccess: () => {
      refetch();
      setPassword('');
      setConfirmPassword(false);
    }
  });

  if (isLoading) return <div className="text-center py-8">Loading...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-dark-border overflow-x-auto">
        {[
          { id: 'brand', label: 'Brand' },
          { id: 'credentials', label: 'Credentials' },
          { id: 'templates', label: 'Templates' },
          { id: '2fa', label: '2FA' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 whitespace-nowrap capitalize border-b-2 transition ${
              activeTab === tab.id
                ? 'border-accent-primary text-accent-primary'
                : 'border-transparent text-gray-400 hover:text-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Brand Settings */}
      {activeTab === 'brand' && (
        <div className="space-y-6">
          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="text-lg font-bold">Brand Configuration</h2>
            {!editingBrand ? (
              <>
                <div>
                  <label className="text-gray-400 text-sm block mb-1">Brand Name</label>
                  <p className="text-white text-lg">{settings?.brandName || '—'}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-sm block mb-1">Logo URL</label>
                  <p className="text-white text-sm">{settings?.logoUrl || '—'}</p>
                </div>
                <button
                  onClick={() => setEditingBrand(true)}
                  className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90"
                >
                  Edit
                </button>
              </>
            ) : (
              <>
                <div>
                  <label className="text-gray-400 text-sm block mb-2">Brand Name</label>
                  <input
                    type="text"
                    placeholder="Brand Name"
                    value={brandData.brandName}
                    onChange={(e) => setBrandData({ ...brandData, brandName: e.target.value })}
                    className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="text-gray-400 text-sm block mb-2">Logo URL</label>
                  <input
                    type="url"
                    placeholder="https://example.com/logo.png"
                    value={brandData.logoUrl}
                    onChange={(e) => setBrandData({ ...brandData, logoUrl: e.target.value })}
                    className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateBrandMutation.mutate(brandData)}
                    disabled={updateBrandMutation.isPending}
                    className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90 disabled:opacity-50"
                  >
                    {updateBrandMutation.isPending ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={() => setEditingBrand(false)}
                    className="px-4 py-2 border border-dark-border rounded hover:bg-dark-bg"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Xtream URL Reveal */}
          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="font-bold">Xtream Server URL</h2>
            {xtreamUrl ? (
              <div className="bg-dark-bg p-4 rounded font-mono text-sm break-all text-accent-primary">
                {xtreamUrl}
              </div>
            ) : (
              <button
                onClick={() => setConfirmPassword(true)}
                className="px-4 py-2 bg-accent-warning text-black rounded font-medium hover:bg-opacity-90"
              >
                Reveal URL
              </button>
            )}
          </div>
        </div>
      )}

      {/* Credentials (Twilio/SMTP) */}
      {activeTab === 'credentials' && (
        <div className="space-y-6">
          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="font-bold mb-4">Twilio Configuration</h2>
            <div>
              <label className="text-gray-400 text-sm block mb-2">Account SID</label>
              <input
                type="text"
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={twilioData.twilioAccountSid}
                onChange={(e) => setTwilioData({ ...twilioData, twilioAccountSid: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm block mb-2">Auth Token</label>
              <input
                type="password"
                placeholder="Leave blank to keep current"
                value={twilioData.twilioAuthToken}
                onChange={(e) => setTwilioData({ ...twilioData, twilioAuthToken: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm block mb-2">From Number</label>
              <input
                type="tel"
                placeholder="+1234567890"
                value={twilioData.twilioFromNumber}
                onChange={(e) => setTwilioData({ ...twilioData, twilioFromNumber: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="font-bold mb-4">SMTP Configuration</h2>
            <div>
              <label className="text-gray-400 text-sm block mb-2">Host</label>
              <input
                type="text"
                placeholder="smtp.gmail.com"
                value={smtpData.smtpHost}
                onChange={(e) => setSmtpData({ ...smtpData, smtpHost: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm block mb-2">Port</label>
              <input
                type="number"
                placeholder="587"
                value={smtpData.smtpPort}
                onChange={(e) => setSmtpData({ ...smtpData, smtpPort: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm block mb-2">Username</label>
              <input
                type="text"
                placeholder="user@example.com"
                value={smtpData.smtpUsername}
                onChange={(e) => setSmtpData({ ...smtpData, smtpUsername: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm block mb-2">Password</label>
              <input
                type="password"
                placeholder="Leave blank to keep current"
                value={smtpData.smtpPassword}
                onChange={(e) => setSmtpData({ ...smtpData, smtpPassword: e.target.value })}
                className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <button
            onClick={() => updateCredentialsMutation.mutate({ ...twilioData, ...smtpData })}
            disabled={updateCredentialsMutation.isPending}
            className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90 disabled:opacity-50"
          >
            {updateCredentialsMutation.isPending ? 'Saving...' : 'Save Credentials'}
          </button>
        </div>
      )}

      {/* Email/SMS Templates */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="font-bold">SMS Template</h2>
            <textarea
              placeholder="Bonjour {{clientName}}, votre accès expire dans {{daysLeft}} jours."
              value={templatesData.smsTemplate}
              onChange={(e) => setTemplatesData({ ...templatesData, smsTemplate: e.target.value })}
              className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary font-mono text-sm"
              rows="3"
            />
            <p className="text-gray-400 text-sm">
              Available variables: {'{'}clientName{'}'}, {'{'}daysLeft{'}'}, {'{'}expirationDate{'}'}, {'{'}brandName{'}'}
            </p>
          </div>

          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="font-bold">Email Subject</h2>
            <input
              type="text"
              placeholder="Votre accès {{brandName}} expire dans {{daysLeft}} jours"
              value={templatesData.emailSubject}
              onChange={(e) => setTemplatesData({ ...templatesData, emailSubject: e.target.value })}
              className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary"
            />
          </div>

          <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
            <h2 className="font-bold">Email Body (HTML)</h2>
            <textarea
              placeholder="<p>Bonjour {{clientName}},</p><p>Votre accès {{brandName}} expire le {{expirationDate}}.</p>"
              value={templatesData.emailBody}
              onChange={(e) => setTemplatesData({ ...templatesData, emailBody: e.target.value })}
              className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary font-mono text-sm"
              rows="6"
            />
          </div>

          <button
            onClick={() => updateTemplatesMutation.mutate(templatesData)}
            disabled={updateTemplatesMutation.isPending}
            className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90 disabled:opacity-50"
          >
            {updateTemplatesMutation.isPending ? 'Saving...' : 'Save Templates'}
          </button>
        </div>
      )}

      {/* 2FA Setup */}
      {activeTab === '2fa' && (
        <div className="bg-dark-surface border border-dark-border rounded-lg p-6 space-y-4">
          <h2 className="font-bold mb-4">Two-Factor Authentication (TOTP)</h2>
          <div>
            <label className="text-gray-400 text-sm block mb-1">Status</label>
            <p className="text-white">
              {settings?.isTotpEnabled ? (
                <span className="text-green-400">Enabled ✓</span>
              ) : (
                <span className="text-yellow-400">Disabled</span>
              )}
            </p>
          </div>

          {!settings?.isTotpEnabled && (
            <button
              onClick={() => enable2FAMutation.mutate()}
              disabled={enable2FAMutation.isPending}
              className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90 disabled:opacity-50"
            >
              {enable2FAMutation.isPending ? 'Generating...' : 'Enable 2FA'}
            </button>
          )}

          {settings?.isTotpEnabled && (
            <button
              onClick={() => setConfirmPassword(true)}
              className="px-4 py-2 bg-red-600 text-white rounded font-medium hover:bg-red-700"
            >
              Disable 2FA
            </button>
          )}
        </div>
      )}

      {/* Password Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmPassword && (activeTab === 'brand' || activeTab === '2fa')}
        title="Confirm Password"
        message={activeTab === '2fa' ? 'Enter your password to disable 2FA' : 'Enter your password to reveal the Xtream URL'}
        confirmText={activeTab === '2fa' ? 'Disable 2FA' : 'Reveal'}
        onConfirm={() => {
          if (activeTab === '2fa') {
            disable2FAMutation.mutate(password);
          } else {
            revealXtreamMutation.mutate(password);
          }
        }}
        onCancel={() => {
          setConfirmPassword(false);
          setPassword('');
        }}
        isLoading={revealXtreamMutation.isPending || disable2FAMutation.isPending}
      >
        <input
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded focus:outline-none focus:border-accent-primary mt-4"
          autoFocus
        />
      </ConfirmDialog>

      {/* 2FA Setup Modal */}
      {show2FAModal && (
        <TwoFASetup
          qrDataUrl={twoFAData.qrDataUrl}
          secret={twoFAData.secret}
          onSuccess={() => {
            setShow2FAModal(false);
            setTwoFAData({ qrDataUrl: null, secret: null });
            refetch();
          }}
          onClose={() => {
            setShow2FAModal(false);
            setTwoFAData({ qrDataUrl: null, secret: null });
          }}
        />
      )}
    </div>
  );
}
