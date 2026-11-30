import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const id = useRef(0);
  const toast = useCallback((msg, type = 'info', ms = 3600) => {
    const n = ++id.current;
    setItems((l) => [...l, { id: n, msg, type, show: false }]);
    requestAnimationFrame(() => setItems((l) => l.map((t) => (t.id === n ? { ...t, show: true } : t))));
    setTimeout(() => setItems((l) => l.map((t) => (t.id === n ? { ...t, show: false } : t))), ms);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== n)), ms + 350);
  }, []);
  const value = useMemo(() => toast, [toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toast-box" aria-live="polite" role="status">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}${t.show ? ' show' : ''}`}>
            <Icon name={t.type === 'success' ? 'check' : t.type === 'error' ? 'alert' : 'info'} size={18} /><span>{t.msg}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
