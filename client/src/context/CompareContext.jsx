import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { session } from '../hooks/useStored.js';
import { useToast } from './ToastContext.jsx';

const Ctx = createContext(null);
export const useCompare = () => useContext(Ctx);
export const COMPARE_MAX = 3;

export function CompareProvider({ children }) {
  const toast = useToast();
  const [ids, setIds] = useState(() => session.get('cs_compare', []));
  const save = (n) => { setIds(n); session.set('cs_compare', n); };
  /* returns false (and shows a toast) when the 3-scheme limit would be exceeded */
  const toggle = useCallback((id) => {
    if (ids.includes(id)) { save(ids.filter((x) => x !== id)); return true; }
    if (ids.length >= COMPARE_MAX) { toast(`You can compare up to ${COMPARE_MAX} schemes at a time.`, 'info'); return false; }
    save([...ids, id]); return true;
  }, [ids, toast]);
  const value = useMemo(() => ({ ids, max: COMPARE_MAX, has: (id) => ids.includes(id), toggle, clear: () => save([]), remove: (id) => save(ids.filter((x) => x !== id)) }), [ids, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
