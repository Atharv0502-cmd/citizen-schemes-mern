export default function Skeletons({ n = 3, className = '' }) {
  return Array.from({ length: n }, (_, i) => (
    <div key={i} className={`skeleton-card ${className}`} aria-hidden="true"><div className="sk sk-line w40" /><div className="sk sk-line w80" /><div className="sk sk-line w60" /><div className="sk sk-block" /></div>
  ));
}
