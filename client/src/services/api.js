import axios from 'axios';

const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api';

/* Citizen token: localStorage when "remember me" is ticked, otherwise sessionStorage. */
export const userToken = {
  get: () => { try { return localStorage.getItem('cs_token') || sessionStorage.getItem('cs_token'); } catch (e) { return null; } },
  set: (t, remember) => { try { localStorage.removeItem('cs_token'); sessionStorage.removeItem('cs_token'); (remember ? localStorage : sessionStorage).setItem('cs_token', t); } catch (e) { /* storage blocked */ } },
  clear: () => { try { localStorage.removeItem('cs_token'); sessionStorage.removeItem('cs_token'); } catch (e) { /* ignore */ } }
};
/* Admin token lives in its OWN key and only in sessionStorage; it is never shared with the citizen session. */
export const adminToken = {
  get: () => { try { return sessionStorage.getItem('cs_admin_token'); } catch (e) { return null; } },
  set: (t) => { try { sessionStorage.setItem('cs_admin_token', t); } catch (e) { /* ignore */ } },
  clear: () => { try { sessionStorage.removeItem('cs_admin_token'); } catch (e) { /* ignore */ } }
};

export const api = axios.create({ baseURL: base, timeout: 20000 });
api.interceptors.request.use((c) => { const t = userToken.get(); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
api.interceptors.response.use((r) => r, (e) => { if (e.response && e.response.status === 401 && userToken.get()) window.dispatchEvent(new Event('cs:unauthorized')); return Promise.reject(e); });

export const adminApi = axios.create({ baseURL: base, timeout: 20000 });
adminApi.interceptors.request.use((c) => { const t = adminToken.get(); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
adminApi.interceptors.response.use((r) => r, (e) => { if (e.response && e.response.status === 401 && adminToken.get() && !String(e.config.url).includes('/admin/login')) window.dispatchEvent(new Event('cs:admin-unauthorized')); return Promise.reject(e); });

/* Human-readable message from any axios error */
export function errMsg(e, fallback = 'Something went wrong. Please try again.') {
  if (e && e.response && e.response.data && e.response.data.message) return e.response.data.message;
  if (e && e.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (e && !e.response) return 'Cannot reach the server. Check your connection and that the API is running.';
  return fallback;
}
/* Per-field errors from express-validator: { field: message } (last path segment, e.g. "applicant.phone" -> "phone") */
export function fieldErrors(e) {
  const out = {};
  const list = e && e.response && e.response.data && e.response.data.errors;
  if (Array.isArray(list)) list.forEach((x) => { const k = String(x.field).split('.').pop(); if (!out[k]) out[k] = x.message; });
  return out;
}
