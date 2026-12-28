import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('spendpilot_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !window.location.pathname.startsWith('/login')) {
      const hadToken = Boolean(localStorage.getItem('spendpilot_token'));
      localStorage.removeItem('spendpilot_token');
      if (hadToken) {
        window.dispatchEvent(new CustomEvent('spendpilot:session-expired'));
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Request failed') {
  if (err?.code === 'ECONNABORTED') {
    return 'Request timed out. If the server was sleeping, please try again in a few seconds.';
  }
  if (!err?.response) {
    return 'Unable to reach the SpendPilot server. Check your connection or try again shortly.';
  }
  return err.response?.data?.message || fallback;
}
