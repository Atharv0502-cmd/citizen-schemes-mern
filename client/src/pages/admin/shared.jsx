import { STATUS_LABELS, STATUS_TONE } from '../../utils/format.js';
import Skeletons from '../../components/Skeletons.jsx';
import Icon from '../../components/Icon.jsx';

export const StatusPill = ({ status }) => <span className={`status-pill ${STATUS_TONE[status] || ''}`}>{STATUS_LABELS[status] || status}</span>;
export const ActivePill = ({ active }) => <span className={`status-pill ${active ? 'green' : 'grey'}`}>{active ? 'Active' : 'Inactive'}</span>;
export const Loading = () => <div className="admin-grid-2"><Skeletons n={2} /></div>;
export const ErrorBox = ({ message, onRetry }) => (
  <div className="form-banner error" role="alert"><Icon name="alert" size={16} /><span>{message}</span>{onRetry && <button type="button" className="link-btn" onClick={onRetry}>Retry</button>}</div>
);
export const Empty = ({ text }) => <div className="empty-state"><Icon name="search" size={28} /><h3>{text}</h3></div>;
export const Bars = ({ rows, max }) => {
  const m = max || Math.max(1, ...rows.map((r) => r.value));
  return rows.map((r) => (
    <div className="bar-row" key={r.label}><span className="bar-lbl" title={r.label}>{r.label}</span><span className="bar"><i style={{ width: `${Math.max(2, (r.value / m) * 100)}%` }} /></span><strong>{r.value}</strong></div>
  ));
};
