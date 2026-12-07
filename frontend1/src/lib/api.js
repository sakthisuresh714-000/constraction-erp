
import axios from 'axios';

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:5000/api'
    : 'https://constraction-erp-uc4e.onrender.com/api');

export const SOCKET_URL = API_URL.replace(/\/api\/?$/, '');

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    try {
      const auth = JSON.parse(
        localStorage.getItem('erp_auth') || 'null'
      );

      if (auth?.token) {
        config.headers.Authorization = `Bearer ${auth.token}`;
      }
    } catch {}
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');

    if (
      error.response?.status === 401 &&
      !isLogin &&
      typeof window !== 'undefined'
    ) {
      localStorage.removeItem('erp_auth');
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export const errMsg = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  'Something went wrong';

export default api;
