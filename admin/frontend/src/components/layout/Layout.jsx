import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useSessionTimer } from '../../hooks/useSessionTimer';
import api from '../../api/client';

const navLinks = [
  { to: '/', label: 'Dashboard', exact: true },
  { to: '/vendors', label: 'Vendeurs' },
  { to: '/billing', label: 'Facturation' },
  { to: '/logs', label: 'Logs' },
  { to: '/plans', label: 'Plans' }
];

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h${String(m).padStart(2, '0')}m${String(s).padStart(2, '0')}s`;
}

export default function Layout() {
  const { admin, logout } = useAuthStore();
  const navigate = useNavigate();
  const remainingSecs = useSessionTimer();

  async function handleLogout() {
    try {
      await api.post('/api/auth/logout');
    } catch {}
    logout();
    navigate('/login');
  }

  return (
    <div className="flex h-screen bg-dark-bg">
      {/* Sidebar */}
      <aside className="w-56 bg-dark-surface border-r border-dark-border flex flex-col">
        <div className="p-4 border-b border-dark-border">
          <h1 className="text-accent font-bold text-lg">Nelo.tv Admin</h1>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {navLinks.map(link => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.exact}
              className={({ isActive }) =>
                `block px-3 py-2 rounded text-sm transition-colors ${
                  isActive
                    ? 'bg-accent text-white'
                    : 'text-gray-400 hover:text-white hover:bg-dark-border'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-dark-border text-xs text-gray-500">
          {admin?.email}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TopBar */}
        <header className="h-12 bg-dark-surface border-b border-dark-border flex items-center justify-between px-4">
          <span className="text-sm text-gray-400">
            Session: <span className={remainingSecs < 600 ? 'text-warning' : 'text-green-400'}>{formatTime(remainingSecs)}</span>
          </span>
          <button
            onClick={handleLogout}
            className="text-sm text-gray-400 hover:text-white transition-colors"
          >
            Déconnexion
          </button>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
