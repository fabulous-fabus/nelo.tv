import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Layout from './components/layout/Layout';
import Login from './pages/Login';
import TwoFactor from './pages/TwoFactor';
import TwoFactorSetup from './pages/TwoFactorSetup';
import Dashboard from './pages/Dashboard';
import Vendors from './pages/Vendors';
import VendorDetail from './pages/VendorDetail';
import Billing from './pages/Billing';
import Logs from './pages/Logs';
import Plans from './pages/Plans';

function ProtectedRoute({ children }) {
  const admin = useAuthStore(s => s.admin);
  if (!admin) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/2fa" element={<TwoFactor />} />
      <Route path="/2fa-setup" element={<TwoFactorSetup />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="vendors" element={<Vendors />} />
        <Route path="vendors/:id" element={<VendorDetail />} />
        <Route path="billing" element={<Billing />} />
        <Route path="logs" element={<Logs />} />
        <Route path="plans" element={<Plans />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
