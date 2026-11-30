import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/index.js';
import { userToken } from '../services/api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!userToken.get());

  const refresh = useCallback(async () => {
    if (!userToken.get()) { setUser(null); setLoading(false); return null; }
    try { const r = await authService.me(); setUser(r.user); return r.user; }
    catch (e) { userToken.clear(); setUser(null); return null; }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { const h = () => { userToken.clear(); setUser(null); }; window.addEventListener('cs:unauthorized', h); return () => window.removeEventListener('cs:unauthorized', h); }, []);

  const login = useCallback(async (email, password, remember) => {
    const r = await authService.login({ email, password });
    userToken.set(r.token, !!remember); setUser(r.user); return r.user;
  }, []);
  const register = useCallback(async (body, remember = true) => {
    const r = await authService.register(body);
    userToken.set(r.token, remember); setUser(r.user); return r.user;
  }, []);
  const logout = useCallback(async () => {
    try { await authService.logout(); } catch (e) { /* token may already be invalid */ }
    userToken.clear(); setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, isAuthed: !!user, login, register, logout, refresh, setUser }), [user, loading, login, register, logout, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
