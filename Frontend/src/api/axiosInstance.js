import axios from 'axios';
import { clearAuthSession } from '../utils/authStorage';

/**
 * Resolve API base URL.
 * - Dev: Vite proxy or localhost backend
 * - Prod: VITE_API_BASE_URL, else same-origin `/api` (Vercel rewrite → Render)
 * Never return empty — empty baseURL posts to the SPA host and causes 405.
 */
const resolveApiBaseUrl = () => {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
  if (configured) return configured;

  if (import.meta.env.DEV) {
    return 'http://localhost:5002/api';
  }

  // Production same-origin path (proxied by vercel.json to the backend)
  return '/api';
};

const API_BASE_URL = resolveApiBaseUrl();

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 60000,
});

// Let the browser set multipart boundary for FormData (default JSON Content-Type breaks uploads)
axiosInstance.interceptors.request.use((config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    if (config.headers) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }
  }
  return config;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

const refreshUrl = () => {
  const base = API_BASE_URL.replace(/\/$/, '');
  return `${base}/auth/refresh`;
};

axiosInstance.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/magic-login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => axiosInstance(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await axios.post(
          refreshUrl(),
          {},
          { withCredentials: true }
        );

        processQueue(null);
        return axiosInstance(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr);
        clearAuthSession();
        const path = window.location.pathname || '';
        // Meet Add-on iframe: stay on /meet-addon (inline login) — never dump full /login page
        if (path.startsWith('/meet-addon')) {
          window.location.replace('/meet-addon' + (window.location.search || ''));
          return Promise.reject(refreshErr);
        }
        if (
          path !== '/login' &&
          path !== '/' &&
          !path.startsWith('/magic-login')
        ) {
          window.location.href = '/login';
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    const data = error.response?.data;
    const base = data?.message || data?.msg || error.response?.statusText || error.message;
    const detail = data?.error && data.error !== base ? ` (${data.error})` : "";
    const apiError = new Error(base + detail);
    apiError.response = error.response;
    apiError.status = error.response?.status;
    return Promise.reject(apiError);
  }
);

export default axiosInstance;
