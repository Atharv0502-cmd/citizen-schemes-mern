import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminService } from '../../services/index.js';
import { errMsg } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDate, fmtDateTime, STATUS_LABELS } from '../../utils/format.js';
import { ErrorBox, Loading, StatusPill } from './shared.jsx';

export default function AdminApplicationDetail() {
  const { id } = useParams(); const toast = useToast();
  const [a, setA] = useState(null), [err, setErr] = useState(''), [status, setStatus] = useState(''), [note, setNote] = useState(''), [fe, setFe] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => { setErr(''); adminService.application(id).then((r) => { setA(r.application); setStatus(r.application.status === 'withdrawn' ? '' : r.application.status); }).catch((e) => setErr(errMsg(e))); }, [id]);
  useEffect(() => { load(); }, [load]);
  if (err) return <><Link className="link" to="/admin/applications">← Applications</Link><ErrorBox message={err} onRetry={load} /></>;
  if (!a) return <Loading />;
  const ap = a.applicant;
  const submit = async (e) => {
    e.preventDefault();
    if (!status) return setFe('Select a status.');
    if (status === 'rejected' && !note.trim()) return setFe('Provide a reason when rejecting an application.');
    if (note.length > 300) return setFe('Note must be 300 characters or fewer.');
    setFe(''); setBusy(true);
    try { await adminService.setApplicationStatus(a.id, status, note.trim()); toast('Status updated', 'success'); setNote(''); load(); } catch (x) { setFe(errMsg(x)); } finally { setBusy(false); }
  };
  const row = (k, v) => <><dt>{k}</dt><dd>{v === undefined || v === null || v === '' ? '—' : String(v)}</dd></>;
  return (
    <>
      <Link className="link" to="/admin/applications">← Applications</Link>
      <div className="admin-head"><div><h1>{a.reference}</h1><p className="muted">{a.schemeName}</p></div><StatusPill status={a.status} /></div>
      <div className="admin-grid-2">
        <div className="admin-card"><h2>Applicant</h2><dl className="kv">
          {row('Full name', ap.fullName)}{row("Father's name", ap.fatherName)}{row('Date of birth', ap.dob ? fmtDate(ap.dob) : '')}{row('Gender', ap.gender)}{row('Phone', ap.phone)}{row('Email', ap.email)}{row('Address', ap.address)}{row('State', ap.state)}{row('District', ap.district)}{row('PIN code', ap.pincode)}{row('Annual income', ap.annualIncome)}{row('Category', ap.category)}{row('Occupation', ap.occupation)}{row('Aadhaar (last 4)', ap.aadhaarLast4)}{row('Bank a/c (last 4)', ap.bankAccountLast4)}{row('IFSC', ap.ifsc)}{row('Notes', a.notes)}
          {row('Account', a.user ? <Link className="link" to={`/admin/users/${a.user.id}`}>{a.user.name} ({a.user.email})</Link> : 'Deleted user')}{row('Submitted', fmtDateTime(a.createdAt))}</dl></div>
        <div className="admin-card"><h2>Update status</h2>
          {a.status === 'withdrawn' ? <p className="muted">This application was withdrawn by the applicant and can no longer be changed.</p> : (
            <form onSubmit={submit} noValidate>
              <div className="field"><label htmlFor="st">Status</label><select id="st" value={status} onChange={(e) => setStatus(e.target.value)}>{Object.entries(STATUS_LABELS).filter(([k]) => k !== 'withdrawn').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="field"><label htmlFor="nt">Note {status === 'rejected' ? '(required)' : '(optional)'}</label><textarea id="nt" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></div>
              <p className="field-error">{fe}</p>
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save status'}</button>
            </form>)}
          <h2 style={{ marginTop: 22 }}>History</h2>
          <ul className="timeline">{[...a.statusHistory].reverse().map((h, i) => <li key={i}><strong>{STATUS_LABELS[h.status] || h.status}</strong> <span className="muted small">{fmtDateTime(h.at)}</span><br /><span className="small">{h.note}</span></li>)}</ul>
        </div>
      </div>
    </>
  );
}
