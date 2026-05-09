import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const client = axios.create({
  baseURL: '/api',
  withCredentials: true
});

// Add CSRF token to requests (from X-CSRF-Token request header or cookie)
client.interceptors.request.use((config) => {
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content;
  if (csrfToken && ['post', 'patch', 'put', 'delete'].includes(config.method)) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

// Handle 401: redirect to login
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.setState({ vendor: null, sessionExpiresAt: null });
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default client;
