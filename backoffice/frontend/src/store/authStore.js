import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  vendor: null,
  sessionExpiresAt: null,

  setVendor: (vendor, expiresAt) => set({
    vendor,
    sessionExpiresAt: expiresAt
  }),

  logout: () => set({
    vendor: null,
    sessionExpiresAt: null
  })
}));
