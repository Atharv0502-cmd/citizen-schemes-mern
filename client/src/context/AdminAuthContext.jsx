import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { adminService } from '../services/index.js';
import { adminToken } from '../services/api.js';

const Ctx = createContext(null);
export const useAdminAuth = () => useContext(Ctx);

/* Completely independent from AuthContext: separate token, separate API client, separate endpoints. */
export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(!!adminToken.get());

  useEffect(() => {
    if (!adminToken.get()) return;
    adminService.me().then((r) => setAdmin(r.admin)).catch(() => adminToken.clear()).finally(() => setLoading(false));
  }, []);
  useEffect(() => { const h = () => { adminToken.clear(); setAdmin(null); }; window.addEventListener('cs:admin-unauthorized', h); return () => window.removeEventListener('cs:admin-unauthorized', h); }, []);

  const login = useCallback(async (email, password) => { const r = await adminService.login({ email, password }); adminToken.set(r.token); setAdmin(r.admin); return r.admin; }, []);
  const logout = useCallback(() => { adminToken.clear(); setAdmin(null); }, []);
  const value = useMemo(() => ({ admin, loading, login, logout }), [admin, loading, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
