import Icon from './Icon.jsx';
import { pageList } from '../utils/format.js';

export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <>
      <button type="button" className="page-btn" disabled={page === 1} aria-label="Previous page" onClick={() => onChange(page - 1)}><Icon name="chevL" size={14} /></button>
      {pageList(page, pages).map((n) => (typeof n === 'string'
        ? <span key={n} className="page-gap" aria-hidden="true">…</span>
        : <button key={n} type="button" className={`page-btn${n === page ? ' active' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)}>{n}</button>))}
      <button type="button" className="page-btn" disabled={page === pages} aria-label="Next page" onClick={() => onChange(page + 1)}><Icon name="chevR" size={14} /></button>
    </>
  );
}
