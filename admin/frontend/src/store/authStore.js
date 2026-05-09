import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  admin: null,
  sessionExpiresAt: null,
  setAdmin: (admin, sessionExpiresAt) => set({ admin, sessionExpiresAt }),
  logout: () => set({ admin: null, sessionExpiresAt: null })
}));
