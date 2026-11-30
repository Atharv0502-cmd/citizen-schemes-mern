import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import { userService } from '../services/index.js';
import { local } from '../hooks/useStored.js';

const Ctx = createContext(null);
export const useBookmarks = () => useContext(Ctx);
const KEY = 'cs_bookmarks';

/* Guests: saved in this browser. Logged-in citizens: saved in MongoDB (guest bookmarks are merged in on login). */
export function BookmarksProvider({ children }) {
  const { user, loading } = useAuth();
  const toast = useToast();
  const [ids, setIds] = useState(() => local.get(KEY, []));
  const merged = useRef(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { merged.current = null; setIds(local.get(KEY, [])); return; }
    if (merged.current === user._id) return;
    merged.current = user._id;
    (async () => {
      try {
        const server = (await userService.getBookmarks()).bookmarks || [];
        const guest = local.get(KEY, []);
        const all = [...new Set([...server, ...guest])];
        if (all.length !== server.length) { const r = await userService.setBookmarks(all); setIds(r.bookmarks); } else setIds(server);
        local.remove(KEY);
      } catch (e) { /* keep local list */ }
    })();
  }, [user, loading]);

  const toggle = useCallback(async (id) => {
    const now = !ids.includes(id);
    const next = now ? [...ids, id] : ids.filter((x) => x !== id);
    setIds(next);
    if (user) { try { await userService.setBookmarks(next); } catch (e) { setIds(ids); toast('Could not save bookmark. Try again.', 'error'); return ids.includes(id); } }
    else local.set(KEY, next);
    toast(now ? 'Scheme saved to your bookmarks.' : 'Bookmark removed.', now ? 'success' : 'info');
    return now;
  }, [ids, user, toast]);

  const value = useMemo(() => ({ ids, has: (id) => ids.includes(id), toggle }), [ids, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
