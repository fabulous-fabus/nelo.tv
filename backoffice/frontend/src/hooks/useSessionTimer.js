import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';

export function useSessionTimer() {
  const { sessionExpiresAt, logout } = useAuthStore();
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [showWarning, setShowWarning] = useState(false);

  useEffect(() => {
    if (!sessionExpiresAt) {
      setTimeRemaining(null);
      return;
    }

    const timer = setInterval(() => {
      const now = new Date();
      const expiresAt = new Date(sessionExpiresAt);
      const diff = expiresAt - now;

      if (diff <= 0) {
        logout();
        window.location.href = '/login';
      } else {
        setTimeRemaining(Math.floor(diff / 1000));
        setShowWarning(diff < 5 * 60 * 1000);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [sessionExpiresAt, logout]);

  return { timeRemaining, showWarning };
}
