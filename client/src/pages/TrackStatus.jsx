import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Skeletons from '../components/Skeletons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { applicationService } from '../services/index.js';
import { errMsg } from '../services/api.js';
import { STATUS_LABELS, fmtDateTime } from '../utils/format.js';
import '../styles/apply.css';

const WITHDRAWABLE = ['submitted', 'document_verification', 'department_verification'];
const BADGE = { approved: 'badge-green', payment_processed: 'badge-green', rejected: 'badge-red', withdrawn: 'badge-grey' };
const FLOW = ['submitted', 'document_verification', 'department_verification', 'approved', 'payment_processed'];

function Result({ app, onWithdraw }) {
  const rejected = app.status === 'rejected', withdrawn = app.status === 'withdrawn';
  const reached = new Set(app.statusHistory.map((h) => h.status));
  const stages = FLOW.map((st, i) => {
    const name = i === 3 && rejected ? 'Rejected' : STATUS_LABELS[st];
    const h = [...app.statusHistory].reverse().find((x) => x.status === (i === 3 && rejected ? 'rejected' : st));
    const isReject = i === 3 && rejected;
    return { st, name, h, done: !!h || reached.has(st), isReject };
  });
  const badge = BADGE[app.status] || 'badge-blue';
  return (
    <article className="card result-card">
      <div className="result-head"><div><span className="kicker">APPLICATION REFERENCE</span><h2>{app.reference}</h2><p className="muted"><Link className="link" to={`/schemes/${app.schemeId}`}>{app.schemeName}</Link> • {app.applicant.fullName}</p></div>
        <span className={`badge ${badge}`}>{STATUS_LABELS[app.status]}</span></div>
      <p className="muted small" style={{ margin: '8px 0 0' }}>Submitted {fmtDateTime(app.createdAt)}</p>
      <ol className="track-timeline">{stages.map((g, i) => {
        const cls = g.isReject ? 'rejected' : g.done ? 'done' : (!rejected && !withdrawn && i === Math.max(0, FLOW.indexOf(app.status)) + 1) ? 'current' : '';
        const note = g.h ? g.h.note : (cls === 'current' ? 'Pending — this stage is in progress or waiting.' : rejected ? 'Not reached.' : 'Not started yet.');
        return (
          <li key={g.st} className={cls}><span className="tt-dot">{g.isReject ? <Icon name="x" size={14} /> : g.done ? <Icon name="check" size={14} /> : i + 1}</span>
            <div><div className="tt-head"><strong>{g.name}</strong>{g.h && <span className="muted small">{fmtDateTime(g.h.at)}</span>}</div><p className="muted small">{note}</p></div></li>
        );
      })}</ol>
      {withdrawn && <p className="muted small">This application was withdrawn by you.</p>}
      {app.adminRemarks && <div className="remark-box"><strong>Remarks from reviewer:</strong> {app.adminRemarks}</div>}
      {WITHDRAWABLE.includes(app.status) && <div className="result-actions"><button type="button" className="btn btn-secondary btn-sm" onClick={() => onWithdraw(app)}>Withdraw application</button></div>}
      <p className="muted small" style={{ marginTop: 12 }}>Tracking here reflects review inside CitizenSchemes only; it is not a government status.</p>
    </article>
  );
}

export default function TrackStatus() {
  const { user, loading } = useAuth(); const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [apps, setApps] = useState(null), [selected, setSelected] = useState(null), [busy, setBusy] = useState(false), [notFound, setNotFound] = useState('');
  const [ref, setRef] = useState(params.get('ref') || ''), [err, setErr] = useState('');

  const loadMine = useCallback(async () => { try { const r = await applicationService.mine(); setApps(r.items); return r.items; } catch (e) { toast(errMsg(e), 'error'); setApps([]); return []; } }, [toast]);

  const lookup = useCallback(async (raw) => {
    const r = raw.trim().toUpperCase().replace(/\s+/g, '');
    setNotFound(''); setErr('');
    if (!r) { setErr('Enter your application reference number.'); return; }
    if (!/^[A-Z]{2}\d{14}$/.test(r)) { setErr('Invalid format: use 2 letters followed by 14 digits (e.g. DL20262500891234).'); return; }
    setBusy(true); setSelected(null);
    try { const res = await applicationService.byReference(r); setSelected(res.application); }
    catch (e) { if (e.response && e.response.status === 404) setNotFound(r); else toast(errMsg(e), 'error'); }
    finally { setBusy(false); }
  }, [toast]);

  useEffect(() => { if (user) { loadMine().then((list) => { const pre = params.get('ref'); if (pre) lookup(pre); else if (list.length) setSelected(list[0]); }); } /* eslint-disable-next-line */ }, [user]);

  const withdraw = async (app) => {
    if (!window.confirm('Withdraw this application? This cannot be undone.')) return;
    try { const r = await applicationService.withdraw(app.id); setSelected(r.application); toast('Application withdrawn.', 'info'); loadMine(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const submit = (e) => { e.preventDefault(); setParams(ref.trim() ? { ref: ref.trim().toUpperCase() } : {}); lookup(ref); };

  return (
    <main id="main" className="container track">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span aria-current="page">Track Status</span></nav>
      <div className="page-head"><div><h1>Track Application</h1><p className="lead">Check the progress of your applications using their reference numbers.</p></div></div>
      <div className="form-banner warn-banner"><Icon name="info" size={16} /><span><strong>Note.</strong> Applications are recorded and tracked inside CitizenSchemes. They are not submitted to any government system, so status here is not an official government status.</span></div>

      {loading ? <div className="track-grid"><Skeletons n={2} /></div> : !user ? (
        <div className="card empty-state big" style={{ marginTop: 18 }}><Icon name="lock" size={34} /><h3>Log in to track your applications</h3><p className="muted">Your applications are saved to your account. Log in to see them and look up a reference number.</p><Link className="btn btn-primary" to={`/login?next=${encodeURIComponent('/track-status' + (params.get('ref') ? '?ref=' + params.get('ref') : ''))}`}>Citizen Login</Link></div>
      ) : (
        <div className="track-grid">
          <section className="card track-card">
            <h2>Application lookup</h2>
            <form onSubmit={submit} noValidate>
              <div className="field"><label htmlFor="refNo">Application Reference Number</label><input id="refNo" placeholder="e.g. DL20262500891234" autoComplete="off" maxLength={16} value={ref} onChange={(e) => setRef(e.target.value)} /><p className="field-error">{err}</p></div>
              <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Check Status'}</button>
            </form>
            <div className="samples"><span className="kicker">MY APPLICATIONS</span>
              {apps === null ? <p className="muted small">Loading…</p> : apps.length === 0 ? <p className="muted small">You have not applied to any scheme yet. <Link className="link" to="/all-schemes">Browse schemes</Link></p> : (
                <div className="my-apps">{apps.map((a) => <button key={a.id} type="button" className={`my-app${selected && selected.id === a.id ? ' active' : ''}`} onClick={() => { setSelected(a); setNotFound(''); setRef(a.reference); }}><strong>{a.reference}</strong><small>{a.schemeName} • {STATUS_LABELS[a.status]}</small></button>)}</div>
              )}
            </div>
          </section>
          <section className="track-result" aria-live="polite">
            {busy ? <Skeletons n={1} /> : selected ? <Result app={selected} onWithdraw={withdraw} />
              : notFound ? <div className="card empty-state big"><Icon name="alert" size={32} /><h3>No record found</h3><p className="muted">We could not find an application with reference <strong>{notFound}</strong> on your account. Check the number and try again.</p></div>
              : <div className="card empty-state big"><Icon name="target" size={34} /><h3>Enter a reference number</h3><p className="muted">Results will appear here. You can also pick one of your applications from the list.</p></div>}
          </section>
        </div>
      )}
    </main>
  );
}
