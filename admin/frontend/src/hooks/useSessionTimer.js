import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import api from '../api/client';

export function useSessionTimer() {
  const { sessionExpiresAt, logout } = useAuthStore();
  const navigate = useNavigate();
  const warningShown = useRef(false);

  useEffect(() => {
    if (!sessionExpiresAt) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const expiresAt = new Date(sessionExpiresAt).getTime();
      const remaining = expiresAt - now;

      if (remaining <= 0) {
        clearInterval(interval);
        api.post('/api/auth/logout').catch(() => {});
        logout();
        navigate('/login');
        return;
      }

      // Warning at 10 minutes remaining
      if (remaining <= 10 * 60 * 1000 && !warningShown.current) {
        warningShown.current = true;
        // Simple browser alert (no extension required)
        console.warn('Session expires in less than 10 minutes');
      }
    }, 10000); // check every 10 seconds

    return () => clearInterval(interval);
  }, [sessionExpiresAt, logout, navigate]);

  // Return remaining seconds for display
  if (!sessionExpiresAt) return 0;
  const remaining = new Date(sessionExpiresAt).getTime() - Date.now();
  return Math.max(0, Math.floor(remaining / 1000));
}
