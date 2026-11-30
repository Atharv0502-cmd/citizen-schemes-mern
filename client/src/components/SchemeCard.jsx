import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BENEFIT_TYPES, METHODS, categoryById, categoryLabel, highlights } from '../data/constants.js';
import { deadlineInfo, download } from '../utils/format.js';
import { buildGuidelinesPdf, jurisdictionLabel } from '../utils/schemePdf.js';

function StatusChip({ s }) {
  const d = deadlineInfo(s);
  return <span className={`status-chip tone-${d.tone}`}><Icon name={d.tone === 'green' ? 'check' : 'clock'} size={14} />{d.label}</span>;
}

/* variant 'list' = long recommendation card; 'grid' = compact directory card (default).
   `percent` is shown as the match badge (list: always when provided; grid: only when showMatch !== false and percent > 0). */
export default function SchemeCard({ scheme: s, percent, showMatch = true, variant = 'grid' }) {
  const bm = useBookmarks(); const cmp = useCompare(); const toast = useToast();
  const on = bm.has(s.id);
  const bookmarkBtn = (
    <button type="button" className={`icon-btn bookmark${on ? ' on' : ''}`} aria-pressed={on} aria-label={`${on ? 'Remove bookmark' : 'Bookmark'}: ${s.name}`} onClick={() => bm.toggle(s.id)}><Icon name="bookmark" size={18} /></button>
  );
  const compareBox = (
    <label className="compare-check"><input type="checkbox" checked={cmp.has(s.id)} onChange={() => cmp.toggle(s.id)} /> Compare</label>
  );
  const guidelines = async () => {
    toast('Preparing guidelines summary…', 'info', 1500);
    try { download(await buildGuidelinesPdf(s), 'guidelines-' + s.id + '.pdf'); toast('Guidelines summary downloaded.', 'success'); }
    catch (e) { toast('Could not prepare the guidelines. Please try again.', 'error'); }
  };

  if (variant === 'list') {
    return (
      <article className="rec-card card" data-id={s.id}>
        <div className="rec-top">
          <div className="rec-badges">
            {percent != null && showMatch && <span className="badge badge-green"><Icon name="check" size={12} /> {percent}% Eligibility Match</span>}
            <span className="badge badge-grey">{jurisdictionLabel(s)}</span>
            <span className="badge badge-grey">{s.ministry}</span>
            <span className="badge badge-blue">{BENEFIT_TYPES[s.benefitType]}</span>
          </div>
          <div className="rec-tools">{compareBox}{bookmarkBtn}</div>
        </div>
        <div className="rec-main">
          <div className="rec-text"><h3><Link to={`/schemes/${s.id}`}>{s.name}</Link></h3><p className="muted">{s.description}</p></div>
          <div className="benefit-box"><span className="kicker">MAXIMUM BENEFIT</span><strong>{s.maximumBenefit}</strong><span className="benefit-note">{s.categories.slice(0, 2).map(categoryLabel).join(' • ')}</span></div>
        </div>
        <div className="info-strip">{highlights(s).map((h) => (
          <div className="info-cell" key={h.label}><span className="info-ico"><Icon name={h.icon} size={16} /></span><div><span className="kicker">{h.label}</span><strong>{h.value}</strong></div></div>
        ))}</div>
        <div className="rec-foot">
          <div className="rec-status"><StatusChip s={s} /><span className="muted small">• {METHODS[s.applicationMethod]}</span></div>
          <div className="rec-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={guidelines}><Icon name="download" size={14} /> Guidelines (PDF)</button>
            <Link className="btn btn-primary btn-sm" to={`/schemes/${s.id}`}>View Details &amp; Apply <Icon name="arrow" size={14} /></Link>
          </div>
        </div>
      </article>
    );
  }
  const cat = categoryById(s.category);
  return (
    <article className="grid-card card" data-id={s.id}>
      <div className="grid-card-top"><span className={`cat-tag tone-${cat ? cat.tone : 'blue'}`}>{cat ? cat.label : s.category}</span>{bookmarkBtn}</div>
      <h3><Link to={`/schemes/${s.id}`}>{s.name}</Link></h3>
      <p className="muted small clamp">{s.description}</p>
      <div className="badge-row"><span className="badge badge-grey">{jurisdictionLabel(s)}</span><span className="badge badge-blue">{BENEFIT_TYPES[s.benefitType]}</span>{showMatch && percent ? <span className="badge badge-green">{percent}% match</span> : null}</div>
      <div className="grid-card-foot"><div><span className="kicker">MAX BENEFIT</span><strong>{s.maximumBenefit}</strong></div><StatusChip s={s} /></div>
      <div className="grid-card-actions">{compareBox}<Link className="btn btn-primary btn-sm" to={`/schemes/${s.id}`}>View Details <Icon name="arrow" size={14} /></Link></div>
    </article>
  );
}
