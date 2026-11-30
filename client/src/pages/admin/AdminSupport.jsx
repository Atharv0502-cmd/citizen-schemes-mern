import { useCallback, useEffect, useState } from 'react';
import Pagination from '../../components/Pagination.jsx';
import { adminService } from '../../services/index.js';
import { errMsg } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDateTime } from '../../utils/format.js';
import { Empty, ErrorBox, Loading } from './shared.jsx';

function Ticket({ t, onSaved }) {
  const toast = useToast(); const [note, setNote] = useState(t.adminNote || ''); const [busy, setBusy] = useState(false); const [e, setE] = useState('');
  const save = async (status) => {
    if (note.length > 500) return setE('Note must be 500 characters or fewer.');
    setE(''); setBusy(true);
    try { await adminService.updateSupport(t.id, { status, adminNote: note.trim() }); toast(status === 'resolved' ? 'Marked as resolved' : 'Updated', 'success'); onSaved(); } catch (x) { setE(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <div className="admin-card" style={{ marginBottom: 12 }}>
      <div className="admin-head" style={{ marginBottom: 8 }}><div><strong>{t.ticket}</strong> · {t.topic}<br /><span className="small muted">{t.name} · {t.email}{t.reference ? ` · Ref ${t.reference}` : ''} · {fmtDateTime(t.createdAt)}</span></div><span className={`status-pill ${t.status === 'resolved' ? 'green' : 'orange'}`}>{t.status === 'resolved' ? 'Resolved' : 'Open'}</span></div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{t.message}</p>
      <div className="field"><label htmlFor={'n' + t.id}>Admin note</label><textarea id={'n' + t.id} rows={2} maxLength={500} value={note} onChange={(x) => setNote(x.target.value)} /></div>
      <p className="field-error">{e}</p>
      <div className="row-actions"><button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => save(t.status === 'open' ? 'resolved' : 'open')}>{t.status === 'open' ? 'Mark resolved' : 'Reopen'}</button><button type="button" className="btn btn-sm btn-outline" disabled={busy} onClick={() => save(t.status)}>Save note</button></div>
    </div>
  );
}

export default function AdminSupport() {
  const [status, setStatus] = useState(''), [page, setPage] = useState(1), [data, setData] = useState(null), [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); adminService.support({ status, page, limit: 10 }).then(setData).catch((e) => setErr(errMsg(e))); }, [status, page]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="admin-head"><div><h1>Support requests</h1><p className="muted">{data ? `${data.total} request${data.total === 1 ? '' : 's'}` : 'Loading…'}</p></div></div>
      <div className="admin-filters"><select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All</option><option value="open">Open</option><option value="resolved">Resolved</option></select></div>
      {err ? <ErrorBox message={err} onRetry={load} /> : !data ? <Loading /> : !data.items.length ? <Empty text="No support requests" /> : data.items.map((t) => <Ticket key={t.id + t.status} t={t} onSaved={load} />)}
      {data && <div className="pager"><Pagination page={data.page} pages={data.pages} onChange={setPage} /></div>}
    </>
  );
}
