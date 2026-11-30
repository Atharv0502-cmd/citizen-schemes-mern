import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Skeletons from '../components/Skeletons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProfile } from '../context/ProfileContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { applicationService, schemeService } from '../services/index.js';
import { errMsg, fieldErrors } from '../services/api.js';
import { STATES, SOCIAL_CATEGORIES, OCCUPATIONS, GENDERS } from '../data/constants.js';
import { isEmail, isMobile } from '../utils/format.js';
import '../styles/apply.css';

const INCOME_MID = { b1: 100000, b2: 225000, b3: 450000, b4: 800000, b5: 1200000 };

function validate(f) {
  const e = {};
  if (f.fullName.trim().length < 3) e.fullName = 'Enter your full name (at least 3 characters)';
  if (f.dob && !(new Date(f.dob) < new Date())) e.dob = 'Date of birth must be in the past';
  if (!isMobile(f.phone.trim())) e.phone = 'Enter a valid 10-digit mobile number';
  if (f.email.trim() && !isEmail(f.email.trim())) e.email = 'Enter a valid email address';
  if (f.address.trim().length < 10) e.address = 'Enter your full address (at least 10 characters)';
  if (!f.state) e.state = 'Select your state';
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = 'Enter a valid 6-digit PIN code';
  if (f.aadhaarLast4 && !/^\d{4}$/.test(f.aadhaarLast4)) e.aadhaarLast4 = 'Enter only the last 4 digits of Aadhaar';
  if (f.annualIncome !== '' && !(Number(f.annualIncome) >= 0 && Number(f.annualIncome) <= 1e9)) e.annualIncome = 'Enter a valid annual income';
  if (f.bankAccountLast4 && !/^\d{4}$/.test(f.bankAccountLast4)) e.bankAccountLast4 = 'Enter only the last 4 digits of the account number';
  if (f.ifsc && !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(f.ifsc)) e.ifsc = 'Enter a valid IFSC code';
  if (f.notes.length > 500) e.notes = 'Notes must be under 500 characters';
  if (!f.declaration) e.declaration = 'You must accept the declaration';
  return e;
}

export default function ApplyScheme() {
  const { id } = useParams(); const { user } = useAuth(); const { profile } = useProfile(); const toast = useToast();
  const [s, setS] = useState(null), [load, setLoad] = useState('loading');
  const [f, setF] = useState({
    fullName: user ? user.name : '', fatherName: '', dob: '', gender: profile.gender || '', phone: user ? user.phone || '' : '', email: user ? user.email : '',
    address: '', state: profile.state || '', district: '', pincode: '', aadhaarLast4: '', annualIncome: INCOME_MID[profile.income] != null ? String(INCOME_MID[profile.income]) : '',
    category: profile.category || '', occupation: profile.occupation || '', bankAccountLast4: '', ifsc: '', notes: '', declaration: false
  });
  const [errs, setErrs] = useState({}), [banner, setBanner] = useState(null), [busy, setBusy] = useState(false), [done, setDone] = useState(null);

  useEffect(() => {
    let live = true; setLoad('loading');
    schemeService.detail(id).then((r) => { if (live) { setS(r.scheme); setLoad('ok'); document.title = 'Apply — ' + r.scheme.name; } }).catch(() => live && setLoad('missing'));
    return () => { live = false; };
  }, [id]);

  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((p) => ({ ...p, [k]: k === 'ifsc' ? v.toUpperCase() : v })); setErrs((p) => ({ ...p, [k]: '' })); };
  const digits = (k, n) => (e) => { setF((p) => ({ ...p, [k]: e.target.value.replace(/\D/g, '').slice(0, n) })); setErrs((p) => ({ ...p, [k]: '' })); };

  const submit = async (e) => {
    e.preventDefault(); setBanner(null);
    const v = validate(f); setErrs(v);
    if (Object.keys(v).length) { setBanner({ type: 'error', msg: 'Please correct the highlighted fields.' }); return; }
    setBusy(true);
    try {
      const a = { ...f }; delete a.declaration; delete a.notes;
      Object.keys(a).forEach((k) => { if (typeof a[k] === 'string') a[k] = a[k].trim(); });
      const r = await applicationService.create({ schemeId: s.id, applicant: a, notes: f.notes.trim(), declaration: true });
      setDone(r.application); toast('Application recorded.', 'success'); window.scrollTo(0, 0);
    } catch (err) {
      const fe = fieldErrors(err); if (Object.keys(fe).length) setErrs(fe);
      if (err.response && err.response.status === 409) setBanner({ type: 'error', msg: errMsg(err), track: true });
      else setBanner({ type: 'error', msg: errMsg(err) });
    } finally { setBusy(false); }
  };

  if (load === 'loading') return <main id="main" className="container apply-wrap"><Skeletons n={2} /></main>;
  if (load === 'missing') return <main id="main" className="container apply-wrap"><div className="card empty-state big"><Icon name="alert" size={36} /><h1>Scheme not found</h1><Link className="btn btn-primary" to="/all-schemes">Browse all schemes</Link></div></main>;

  if (done) {
    return (
      <main id="main" className="container apply-wrap">
        <div className="card apply-card" aria-live="polite">
          <span className="badge badge-green"><Icon name="check" size={12} /> Application recorded</span>
          <h1 style={{ marginTop: 10 }}>Your application has been recorded</h1>
          <p className="muted">For <strong>{done.schemeName}</strong>. Keep this reference number to track progress.</p>
          <div className="ref-box">{done.reference}</div>
          <div className="result-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(done.reference).then(() => toast('Reference number copied.', 'success')).catch(() => toast('Copy failed. Select and copy manually.', 'error')); }}><Icon name="file" size={14} /> Copy reference</button>
            <Link className="btn btn-primary btn-sm" to={`/track-status?ref=${done.reference}`}>Track status <Icon name="arrow" size={14} /></Link>
            <Link className="btn btn-secondary btn-sm" to="/all-schemes">Browse more schemes</Link>
          </div>
          <div className="note-box warn" style={{ marginTop: 16 }}><Icon name="info" size={16} /><span>This application is recorded and tracked inside CitizenSchemes. It is <strong>not</strong> submitted to any government department. To receive the scheme benefit, also apply on the official portal.</span></div>
        </div>
      </main>
    );
  }

  const Field = ({ k, label, full, children, req }) => (
    <div className={`field${full ? ' full' : ''}`}><label htmlFor={'f-' + k}>{label}{req ? ' *' : ''}</label>{children}<p className="field-error">{errs[k] || ''}</p></div>
  );
  const input = (k, props = {}) => <input id={'f-' + k} value={f[k]} onChange={set(k)} aria-invalid={errs[k] ? 'true' : undefined} {...props} />;

  return (
    <main id="main" className="container apply-wrap">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/all-schemes">Schemes</Link><span>/</span><Link to={`/schemes/${s.id}`}>{s.name}</Link><span>/</span><span aria-current="page">Apply</span></nav>
      <div className="page-head"><div><h1>Apply via CitizenSchemes</h1><p className="lead">Fill in your details to record an application for this scheme.</p></div></div>
      <div className="apply-scheme"><Icon name="landmark" size={20} /><div><strong>{s.name}</strong><div className="muted small">{s.ministry} • {s.jurisdiction === 'State' ? s.stateName : 'Central'}</div></div></div>
      <div className="form-banner warn-banner" style={{ marginTop: 12 }}><Icon name="info" size={16} /><span><strong>Please note.</strong> Applications are recorded and tracked inside CitizenSchemes only; they are not submitted to any government system. Never enter your full Aadhaar or bank account number — only the last 4 digits are asked.</span></div>
      {banner && <div className={`form-banner ${banner.type}`} role="alert" style={{ marginTop: 12 }}>{banner.msg} {banner.track && <Link className="link" to="/track-status">View my applications</Link>}</div>}

      <form onSubmit={submit} noValidate>
        <section className="card apply-card"><h2>Applicant details</h2>
          <div className="apply-grid">
            <Field k="fullName" label="Full name" req>{input('fullName', { autoComplete: 'name', maxLength: 80 })}</Field>
            <Field k="fatherName" label="Father / guardian name">{input('fatherName', { maxLength: 80 })}</Field>
            <Field k="dob" label="Date of birth">{input('dob', { type: 'date', max: new Date().toISOString().slice(0, 10) })}</Field>
            <Field k="gender" label="Gender"><select id="f-gender" value={f.gender} onChange={set('gender')}><option value="">Select</option>{GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field k="phone" label="Mobile number" req>{input('phone', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel' })}</Field>
            <Field k="email" label="Email">{input('email', { type: 'email', autoComplete: 'email' })}</Field>
            <Field k="address" label="Full address" full req><textarea id="f-address" value={f.address} onChange={set('address')} maxLength={300} aria-invalid={errs.address ? 'true' : undefined} /></Field>
            <Field k="state" label="State / UT" req><select id="f-state" value={f.state} onChange={set('state')}><option value="">Select your state</option>{STATES.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field k="district" label="District">{input('district', { maxLength: 60 })}</Field>
            <Field k="pincode" label="PIN code" req><input id="f-pincode" inputMode="numeric" value={f.pincode} onChange={digits('pincode', 6)} aria-invalid={errs.pincode ? 'true' : undefined} /></Field>
            <Field k="annualIncome" label="Annual household income (₹)">{input('annualIncome', { type: 'number', min: 0, inputMode: 'numeric' })}</Field>
            <Field k="category" label="Social category"><select id="f-category" value={f.category} onChange={set('category')}><option value="">Select</option>{SOCIAL_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field k="occupation" label="Occupation"><select id="f-occupation" value={f.occupation} onChange={set('occupation')}><option value="">Select</option>{OCCUPATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          </div>
        </section>
        <section className="card apply-card"><h2>Identity &amp; bank (last 4 digits only)</h2>
          <div className="apply-grid">
            <Field k="aadhaarLast4" label="Aadhaar — last 4 digits"><input id="f-aadhaarLast4" inputMode="numeric" placeholder="XXXX" value={f.aadhaarLast4} onChange={digits('aadhaarLast4', 4)} /></Field>
            <Field k="bankAccountLast4" label="Bank account — last 4 digits"><input id="f-bankAccountLast4" inputMode="numeric" placeholder="XXXX" value={f.bankAccountLast4} onChange={digits('bankAccountLast4', 4)} /></Field>
            <Field k="ifsc" label="Bank IFSC code">{input('ifsc', { maxLength: 11, placeholder: 'e.g. SBIN0001234' })}</Field>
            <Field k="notes" label="Additional notes (optional)" full><textarea id="f-notes" value={f.notes} onChange={set('notes')} maxLength={500} /></Field>
          </div>
          <div className="field"><label className="check-row"><input type="checkbox" checked={f.declaration} onChange={set('declaration')} /><span>I declare that the information given is true and correct. I understand this application is recorded within CitizenSchemes and is not an official government submission.</span></label><p className="field-error">{errs.declaration || ''}</p></div>
          <div className="apply-actions"><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit application'}</button><Link className="btn btn-secondary" to={`/schemes/${s.id}`}>Cancel</Link></div>
        </section>
      </form>
    </main>
  );
}
