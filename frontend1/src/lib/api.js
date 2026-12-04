
import axios from 'axios';

const api = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL ||
    'https://constraction-erp-uc4e.onrender.com/api',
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
