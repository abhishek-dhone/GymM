import axios from 'axios';

// Set REACT_APP_API_URL in .env (local) or on Vercel/Netlify (production).
// It must include the version, e.g. https://my-api.onrender.com/api/v1
export const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // lets the browser send/receive the httpOnly refresh-token cookie
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' }
});

/* ------------------------------------------------------------------ *
 * Access token: kept in MEMORY only (not localStorage).
 * A page refresh loses it, and AuthContext gets a new one from the
 * refresh-token cookie. This way an XSS attack cannot read a long-lived
 * token from storage.
 * ------------------------------------------------------------------ */
let accessToken = null;
export const setAccessToken = (token) => {
  accessToken = token || null;
};
export const getAccessToken = () => accessToken;

// AuthContext registers a function here; we call it when the session is dead.
let authFailureHandler = null;
export const setAuthFailureHandler = (handler) => {
  authFailureHandler = handler;
};

/* ------------------------------------------------------------------ *
 * Refresh, "single flight": if 5 requests fail with an expired token at
 * the same moment, only ONE refresh call is sent and all 5 wait for it.
 * This matters because the server ROTATES refresh tokens: sending two
 * refresh calls with the same cookie would look like token theft.
 * We use plain axios (not `api`) so the interceptors below don't loop.
 * ------------------------------------------------------------------ */
let refreshPromise = null;
export const refreshSession = () => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_URL}/auth/refresh`, null, { withCredentials: true, timeout: 20000 })
      .then(({ data }) => {
        setAccessToken(data.token);
        return data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

/* ---------------- request: attach the access token ---------------- */
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

/* ---------------- response: refresh once on TOKEN_EXPIRED ---------------- */
// A 401 from these URLs is a normal answer ("wrong password"), not an expired session.
const AUTH_URLS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const isAuthUrl = (url = '') => AUTH_URLS.some((path) => url.includes(path));

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;

    // network error / timeout: nothing to refresh
    if (!response || !config) return Promise.reject(error);

    if (response.status === 401 && !isAuthUrl(config.url)) {
      const code = response.data && response.data.code;

      if (code === 'TOKEN_EXPIRED' && !config._retry) {
        config._retry = true; // never retry the same request twice
        try {
          const data = await refreshSession();
          config.headers.Authorization = `Bearer ${data.token}`;
          return api(config); // replay the original request with the new token
        } catch (refreshError) {
          if (authFailureHandler) authFailureHandler();
          return Promise.reject(error);
        }
      }

      // invalid token, user deleted, or no token: the session is unusable
      if (authFailureHandler) authFailureHandler();
    }

    return Promise.reject(error);
  }
);

export default api;
