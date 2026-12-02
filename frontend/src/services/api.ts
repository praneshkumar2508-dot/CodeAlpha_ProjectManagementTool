import axios from 'axios';

function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim();
  if (!raw) {
    return '/api/v1';
  }
  const normalized = raw.replace(/\/+$/, '');
  if (normalized.endsWith('/api/v1')) {
    return normalized;
  }
  return `${normalized}/api/v1`;
}

export const API_BASE_URL = resolveApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('teamflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token if expired or invalid
      const path = window.location.pathname;
      if (
        !path.includes('/login') &&
        !path.includes('/register') &&
        !path.includes('/signup') &&
        !path.includes('/reset-password') &&
        !path.includes('/auth/google/callback')
      ) {
        localStorage.removeItem('teamflow_token');
        localStorage.removeItem('teamflow_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
