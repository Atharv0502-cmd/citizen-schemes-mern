import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { userService } from '../services/index.js';
import { local } from '../hooks/useStored.js';
import { emptyProfile } from '../data/constants.js';

const Ctx = createContext(null);
export const useProfile = () => useContext(Ctx);
const KEY = 'cs_profile';

/* The eligibility profile (the finder wizard answers). Kept in this browser, and saved to the user's MongoDB record when logged in. */
export function ProfileProvider({ children }) {
  const { user, loading } = useAuth();
  const [profile, setProfileState] = useState(() => ({ ...emptyProfile(), ...local.get(KEY, {}) }));
  const loaded = useRef(null);

  useEffect(() => {
    if (loading || !user || loaded.current === user._id) return;
    loaded.current = user._id;
    const p = user.profile;
    if (p && (p.age || p.state || (p.objectives && p.objectives.length)) && !local.get(KEY)) {
      const next = { ...emptyProfile(), age: p.age != null ? String(p.age) : '', gender: p.gender || '', state: p.state || '', area: p.area || '', occupation: p.occupation || '', category: p.category || '', income: p.income || '', pwd: p.disability === true ? 'yes' : p.disability === false ? 'no' : '', objectives: p.objectives || [] };
      setProfileState(next); local.set(KEY, next);
    }
  }, [user, loading]);
  useEffect(() => { if (!user) loaded.current = null; }, [user]);

  const setProfile = useCallback((p) => { setProfileState(p); local.set(KEY, p); }, []);
  const reset = useCallback(() => { setProfileState(emptyProfile()); local.remove(KEY); }, []);
  const saveToServer = useCallback(async (p) => { if (user) { try { await userService.saveProfile(p); } catch (e) { /* non-fatal */ } } }, [user]);

  const value = useMemo(() => ({ profile, setProfile, reset, saveToServer }), [profile, setProfile, reset, saveToServer]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
