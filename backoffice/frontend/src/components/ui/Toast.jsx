import { useState, useEffect } from 'react';

export default function Toast({ message, duration = 3000, type = 'info' }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), duration);
    return () => clearTimeout(timer);
  }, [duration]);

  if (!visible) return null;

  const colors = {
    success: 'bg-green-900 text-green-200',
    error: 'bg-red-900 text-red-200',
    info: 'bg-blue-900 text-blue-200',
    warning: 'bg-yellow-900 text-yellow-200'
  };

  return (
    <div className={`fixed bottom-4 right-4 px-6 py-3 rounded ${colors[type]} z-50`}>
      {message}
    </div>
  );
}
