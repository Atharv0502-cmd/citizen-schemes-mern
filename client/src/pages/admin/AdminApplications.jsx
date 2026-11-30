import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/Pagination.jsx';
import { adminService } from '../../services/index.js';
import { errMsg } from '../../services/api.js';
import { fmtDateTime, STATUS_LABELS } from '../../utils/format.js';
import { Empty, ErrorBox, Loading, StatusPill } from './shared.jsx';

export default function AdminApplications() {
  const [q, setQ] = useState(''), [dq, setDq] = useState(''), [status, setStatus] = useState(''), [page, setPage] = useState(1), [data, setData] = useState(null), [err, setErr] = useState('');
  const t = useRef();
  useEffect(() => { clearTimeout(t.current); t.current = setTimeout(() => { setDq(q.trim()); setPage(1); }, 300); return () => clearTimeout(t.current); }, [q]);
  const load = useCallback(() => { setErr(''); adminService.applications({ q: dq, status, page, limit: 10 }).then(setData).catch((e) => setErr(errMsg(e))); }, [dq, status, page]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="admin-head"><div><h1>Applications</h1><p className="muted">{data ? `${data.total} application${data.total === 1 ? '' : 's'}` : 'Loading…'}</p></div></div>
      <div className="admin-filters">
        <input type="search" placeholder="Search reference, scheme or applicant" aria-label="Search applications" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      {err ? <ErrorBox message={err} onRetry={load} /> : !data ? <Loading /> : !data.items.length ? <Empty text="No applications found" /> : (
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Reference</th><th>Scheme</th><th>Applicant</th><th>Account</th><th>Submitted</th><th>Status</th><th /></tr></thead><tbody>
          {data.items.map((a) => <tr key={a.id}><td>{a.reference}</td><td>{a.schemeName}</td><td>{a.applicant.fullName}</td><td>{a.user ? <Link className="link" to={`/admin/users/${a.user.id}`}>{a.user.email}</Link> : '—'}</td><td>{fmtDateTime(a.createdAt)}</td><td><StatusPill status={a.status} /></td><td><Link className="btn btn-sm btn-outline" to={`/admin/applications/${a.id}`}>Open</Link></td></tr>)}</tbody></table></div>)}
      {data && <div className="pager"><Pagination page={data.page} pages={data.pages} onChange={setPage} /></div>}
    </>
  );
}
