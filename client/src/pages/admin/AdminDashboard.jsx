import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminService } from '../../services/index.js';
import { errMsg } from '../../services/api.js';
import { fmtDateTime, STATUS_LABELS } from '../../utils/format.js';
import { Bars, ErrorBox, Loading, StatusPill, ActivePill } from './shared.jsx';

export default function AdminDashboard() {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); adminService.dashboard().then(setD).catch((e) => setErr(errMsg(e))); }, []);
  useEffect(() => { load(); }, [load]);
  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!d) return <Loading />;
  const s = d.stats;
  const cards = [['Total users', s.totalUsers], ['Active users', s.activeUsers], ['Inactive users', s.inactiveUsers], ['Total schemes', s.totalSchemes.toLocaleString('en-IN')], ['Applications', s.totalApplications], ['Open support', s.openSupport]];
  return (
    <>
      <div className="admin-head"><div><h1>Dashboard</h1><p className="muted">Live statistics from the database.</p></div></div>
      <div className="stat-grid">{cards.map(([l, v]) => <div className="stat-card" key={l}><span className="small muted">{l}</span><span className="stat-num">{v}</span></div>)}</div>
      <div className="admin-grid-2">
        <div className="admin-card"><h2>Applications by status</h2>{Object.keys(s.byStatus).length ? <Bars rows={Object.entries(s.byStatus).map(([k, v]) => ({ label: STATUS_LABELS[k] || k, value: v }))} /> : <p className="muted">No applications yet.</p>}</div>
        <div className="admin-card"><h2>Registrations — last 7 days</h2><Bars rows={d.registrationsLast7Days.map((r) => ({ label: `${r.label} ${r.date.slice(5)}`, value: r.count }))} /></div>
        <div className="admin-card"><h2>Schemes by sector</h2><Bars rows={d.schemesBySector.map((r) => ({ label: r.label, value: r.count }))} /></div>
        <div className="admin-card"><h2>Most applied schemes</h2>{d.topSchemes.length ? <Bars rows={d.topSchemes.map((r) => ({ label: r.schemeName, value: r.count }))} /> : <p className="muted">No applications yet.</p>}</div>
      </div>
      <div className="admin-grid-2">
        <div className="admin-card"><h2>Recent registrations</h2>{d.recentRegistrations.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th /></tr></thead><tbody>
          {d.recentRegistrations.map((u) => <tr key={u.id}><td><Link className="link" to={`/admin/users/${u.id}`}>{u.name}</Link></td><td>{u.email}</td><td>{fmtDateTime(u.createdAt)}</td><td><ActivePill active={u.isActive} /></td></tr>)}</tbody></table></div> : <p className="muted">No users yet.</p>}</div>
        <div className="admin-card"><h2>Recent applications</h2>{d.recentApplications.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Reference</th><th>Scheme</th><th>Applicant</th><th>Status</th></tr></thead><tbody>
          {d.recentApplications.map((a) => <tr key={a.id}><td><Link className="link" to={`/admin/applications/${a.id}`}>{a.reference}</Link></td><td>{a.schemeName}</td><td>{a.applicant}</td><td><StatusPill status={a.status} /></td></tr>)}</tbody></table></div> : <p className="muted">No applications yet.</p>}</div>
      </div>
    </>
  );
}
