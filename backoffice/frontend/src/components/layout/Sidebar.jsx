import { Link } from 'react-router-dom';

export default function Sidebar() {
  return (
    <aside className="w-64 bg-dark-surface border-r border-dark-border p-6">
      <h1 className="text-xl font-bold text-accent-primary mb-8">Nelo.tv</h1>
      <nav className="space-y-4">
        <Link to="/" className="block p-3 rounded hover:bg-dark-bg text-gray-200">
          Dashboard
        </Link>
        <Link to="/clients" className="block p-3 rounded hover:bg-dark-bg text-gray-200">
          Clients
        </Link>
        <Link to="/subscriptions" className="block p-3 rounded hover:bg-dark-bg text-gray-200">
          Subscriptions
        </Link>
        <Link to="/billing" className="block p-3 rounded hover:bg-dark-bg text-gray-200">
          Billing
        </Link>
        <Link to="/settings" className="block p-3 rounded hover:bg-dark-bg text-gray-200">
          Settings
        </Link>
      </nav>
    </aside>
  );
}
