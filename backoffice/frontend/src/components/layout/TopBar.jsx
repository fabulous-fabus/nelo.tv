import { useAuthStore } from '../../store/authStore';
import { useSessionTimer } from '../../hooks/useSessionTimer';
import SessionWarning from '../ui/SessionWarning';
import client from '../../api/client';

export default function TopBar() {
  const { vendor, logout } = useAuthStore();
  const { timeRemaining, showWarning } = useSessionTimer();

  const handleLogout = async () => {
    try {
      await client.post('/api/auth/logout');
    } finally {
      logout();
      window.location.href = '/login';
    }
  };

  return (
    <>
      <header className="bg-dark-surface border-b border-dark-border px-6 py-4 flex justify-between items-center">
        <div>
          <p className="text-gray-400 text-sm">Logged in as</p>
          <p className="text-gray-200 font-medium">{vendor?.email}</p>
        </div>
        <div className="flex items-center gap-4">
          {timeRemaining && (
            <span className={`text-sm ${showWarning ? 'text-accent-warning' : 'text-gray-400'}`}>
              Session: {Math.floor(timeRemaining / 60)}m
            </span>
          )}
          <button
            onClick={handleLogout}
            className="px-4 py-2 bg-accent-primary text-black rounded font-medium hover:bg-opacity-90"
          >
            Logout
          </button>
        </div>
      </header>
      {showWarning && <SessionWarning timeRemaining={timeRemaining} />}
    </>
  );
}
