import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Modal from '../../components/Modal.jsx';
import { adminService } from '../../services/index.js';
import { errMsg } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDateTime } from '../../utils/format.js';
import { ActivePill, Empty, ErrorBox, Loading, StatusPill } from './shared.jsx';

export default function AdminUserDetail() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [del, setDel] = useState(false), [busy, setBusy] = useState(false);
  const load = useCallback(() => { setErr(''); adminService.user(id).then(setD).catch((e) => setErr(errMsg(e))); }, [id]);
  useEffect(() => { load(); }, [load]);
  if (err) return <><Link className="link" to="/admin/users">← Users</Link><ErrorBox message={err} onRetry={load} /></>;
  if (!d) return <Loading />;
  const u = d.user, p = u.profile;
  const toggle = async () => { try { await adminService.setUserStatus(u.id, !u.isActive); toast(u.isActive ? 'User deactivated' : 'User activated', 'success'); load(); } catch (e) { toast(errMsg(e), 'error'); } };
  const remove = async () => { setBusy(true); try { await adminService.deleteUser(u.id); toast('User deleted', 'success'); nav('/admin/users'); } catch (e) { toast(errMsg(e), 'error'); setBusy(false); } };
  const row = (k, v) => <><dt>{k}</dt><dd>{v === undefined || v === null || v === '' ? '—' : String(v)}</dd></>;
  return (
    <>
      <Link className="link" to="/admin/users">← Users</Link>
      <div className="admin-head"><div><h1>{u.name}</h1><p className="muted">{u.email}</p></div>
        <div className="row-actions"><button type="button" className="btn btn-outline" onClick={toggle}>{u.isActive ? 'Deactivate' : 'Activate'}</button><button type="button" className="btn btn-primary" onClick={() => setDel(true)}>Delete</button></div></div>
      <div className="admin-grid-2">
        <div className="admin-card"><h2>Account</h2><dl className="kv">{row('Status', <ActivePill active={u.isActive} />)}{row('Phone', u.phone)}{row('Registered', fmtDateTime(u.createdAt))}{row('Last login', u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never')}{row('Updated', fmtDateTime(u.updatedAt))}{row('Saved schemes', u.bookmarkCount)}</dl></div>
        <div className="admin-card"><h2>Eligibility profile</h2>{p ? <dl className="kv">{row('Age', p.age)}{row('Gender', p.gender)}{row('State', p.state)}{row('Area', p.area)}{row('Occupation', p.occupation)}{row('Category', p.category)}{row('Income bracket', p.income)}{row('Disability', p.disability === undefined ? '' : p.disability ? 'Yes' : 'No')}{row('Objectives', (p.objectives || []).join(', '))}</dl> : <p className="muted">The user has not saved an eligibility profile.</p>}</div>
      </div>
      <div className="admin-card"><h2>Applications ({d.applications.length})</h2>
        {!d.applications.length ? <Empty text="No applications" /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Reference</th><th>Scheme</th><th>Submitted</th><th>Status</th></tr></thead><tbody>
          {d.applications.map((a) => <tr key={a.id}><td><Link className="link" to={`/admin/applications/${a.id}`}>{a.reference}</Link></td><td>{a.schemeName}</td><td>{fmtDateTime(a.createdAt)}</td><td><StatusPill status={a.status} /></td></tr>)}</tbody></table></div>}</div>
      <Modal open={del} onClose={() => setDel(false)} label="Delete user"><h2>Delete {u.name}?</h2><p className="muted">This permanently removes the account and its {d.applications.length} application(s).</p>
        <div className="row-actions" style={{ marginTop: 16 }}><button type="button" className="btn btn-primary" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Delete user'}</button><button type="button" className="btn btn-outline" onClick={() => setDel(false)}>Cancel</button></div></Modal>
    </>
  );
}
