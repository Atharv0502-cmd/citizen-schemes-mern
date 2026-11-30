import { useEffect } from 'react';
import Icon from './Icon.jsx';

export default function Modal({ open = true, onClose, wide = false, label = 'Dialog', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey); document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('no-scroll'); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        {children}
      </div>
    </div>
  );
}
