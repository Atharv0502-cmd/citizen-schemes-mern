import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../components/Modal.jsx';
import Pagination from '../../components/Pagination.jsx';
import { adminService } from '../../services/index.js';
import { errMsg } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDate } from '../../utils/format.js';
import { ActivePill, Empty, ErrorBox, Loading } from './shared.jsx';

export default function AdminUsers() {
  const toast = useToast();
  const [q, setQ] = useState(''), [dq, setDq] = useState(''), [status, setStatus] = useState(''), [sort, setSort] = useState('newest'), [page, setPage] = useState(1);
  const [data, setData] = useState(null), [err, setErr] = useState(''), [del, setDel] = useState(null), [busy, setBusy] = useState(false);
  const t = useRef();
  useEffect(() => { clearTimeout(t.current); t.current = setTimeout(() => { setDq(q.trim()); setPage(1); }, 300); return () => clearTimeout(t.current); }, [q]);
  const load = useCallback(() => { setErr(''); adminService.users({ q: dq, status, sort, page, limit: 10 }).then(setData).catch((e) => setErr(errMsg(e))); }, [dq, status, sort, page]);
  useEffect(() => { load(); }, [load]);
  const toggle = async (u) => { try { await adminService.setUserStatus(u.id, !u.isActive); toast(u.isActive ? 'User deactivated' : 'User activated', 'success'); load(); } catch (e) { toast(errMsg(e), 'error'); } };
  const confirmDelete = async () => { setBusy(true); try { await adminService.deleteUser(del.id); toast('User deleted', 'success'); setDel(null); load(); } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); } };
  return (
    <>
      <div className="admin-head"><div><h1>Users</h1><p className="muted">{data ? `${data.total} citizen account${data.total === 1 ? '' : 's'}` : 'Loading…'}</p></div></div>
      <div className="admin-filters">
        <input type="search" placeholder="Search name, email or phone" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        <select aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select>
      </div>
      {err ? <ErrorBox message={err} onRetry={load} /> : !data ? <Loading /> : !data.items.length ? <Empty text="No users match your filters" /> : (
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Applications</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {data.items.map((u) => (
            <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.phone || '—'}</td><td>{fmtDate(u.createdAt)}</td><td>{u.applications}</td><td><ActivePill active={u.isActive} /></td>
              <td><div className="row-actions"><Link className="btn btn-sm btn-outline" to={`/admin/users/${u.id}`}>View</Link>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => toggle(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setDel(u)}>Delete</button></div></td></tr>))}</tbody></table></div>)}
      {data && <div className="pager"><Pagination page={data.page} pages={data.pages} onChange={setPage} /></div>}
      <Modal open={!!del} onClose={() => setDel(null)} label="Delete user">
        {del && <><h2>Delete {del.name}?</h2><p className="muted">This permanently removes the account and all of its applications. This cannot be undone.</p>
          <div className="row-actions" style={{ marginTop: 16 }}><button type="button" className="btn btn-primary" disabled={busy} onClick={confirmDelete}>{busy ? 'Deleting…' : 'Delete user'}</button><button type="button" className="btn btn-outline" onClick={() => setDel(null)}>Cancel</button></div></>}
      </Modal>
    </>
  );
}
