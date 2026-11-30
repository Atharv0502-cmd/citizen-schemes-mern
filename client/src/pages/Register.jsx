import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errMsg, fieldErrors } from '../services/api.js';
import { STATES } from '../data/constants.js';
import { isEmail, isMobile, strongPw } from '../utils/format.js';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');
const BACKEND_FIELD = { phone: 'mobile' };

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [f, setF] = useState({ name: '', email: '', mobile: '', password: '', confirm: '', state: '', terms: false });
  const [errs, setErrs] = useState({});
  const [banner, setBanner] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Create account — CitizenSchemes'; }, []);
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const inv = (k) => (errs[k] ? 'true' : undefined);

  const submit = async (e) => {
    e.preventDefault();
    const name = f.name.trim(), email = f.email.trim().toLowerCase(), mobile = f.mobile.trim().replace(/[\s-]/g, '').replace(/^\+91/, '');
    const x = {};
    if (!(name.length >= 3 && /^[A-Za-z .'-]+$/.test(name))) x.name = 'Enter your full name (letters only, at least 3 characters).';
    if (!isEmail(email)) x.email = 'Enter a valid email address.';
    if (!isMobile(mobile)) x.mobile = 'Enter a valid 10-digit mobile number starting with 6-9.';
    if (!strongPw(f.password)) x.password = 'Use at least 8 characters with letters and numbers.';
    if (!(f.confirm === f.password && f.confirm !== '')) x.confirm = 'Passwords do not match.';
    if (!f.state) x.state = 'Select your state.';
    if (!f.terms) x.terms = 'Please accept the Terms and Conditions.';
    setErrs(x); setBanner(null);
    if (Object.keys(x).length) return;
    setBusy(true);
    try {
      await register({ name, email, phone: mobile, password: f.password, state: f.state });
      toast('Account created. Welcome to CitizenSchemes!', 'success');
      nav(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      const fe = fieldErrors(err); const mapped = {};
      Object.keys(fe).forEach((k) => { mapped[BACKEND_FIELD[k] || k] = fe[k]; });
      if (err.response && err.response.status === 409) mapped.email = 'An account with this email already exists.';
      setErrs(mapped);
      if (!Object.keys(mapped).length) setBanner({ cls: 'error', msg: errMsg(err) });
    } finally { setBusy(false); }
  };

  return (
    <main id="main" className="auth-main">
      <div className="container auth-wrap">
        <aside className="auth-aside">
          <span className="brand-mark big ico"><Icon name="landmark" size={28} /></span>
          <h2>Create your citizen account.</h2>
          <ul className="auth-points">
            <li><span className="ico"><Icon name="check" size={16} /></span> Free citizen account</li>
            <li><span className="ico"><Icon name="check" size={16} /></span> Bookmarks, matches and applications saved to your account</li>
            <li><span className="ico"><Icon name="check" size={16} /></span> No Aadhaar number or OTP needed to sign up</li>
          </ul>
        </aside>
        <section className="card auth-card">
          <Link className="brand" to="/"><span className="brand-mark ico"><Icon name="landmark" size={20} /></span><span className="brand-text"><strong>CitizenSchemes</strong><small>NATIONAL REGISTRY</small></span></Link>
          <h1>Create Account</h1>
          {banner && <div className={`form-banner ${banner.cls}`} role="alert">{banner.msg}</div>}
          <form onSubmit={submit} noValidate>
            <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" autoComplete="name" value={f.name} onChange={set('name')} aria-invalid={inv('name')} /><p className="field-error">{errs.name}</p></div>
            <div className="field-row">
              <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" value={f.email} onChange={set('email')} aria-invalid={inv('email')} /><p className="field-error">{errs.email}</p></div>
              <div className="field"><label htmlFor="mobile">Mobile number</label><input id="mobile" name="mobile" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={f.mobile} onChange={set('mobile')} aria-invalid={inv('mobile')} /><p className="field-error">{errs.mobile}</p></div>
            </div>
            <div className="field-row">
              <div className="field"><label htmlFor="password">Password</label><PasswordInput id="password" name="password" autoComplete="new-password" value={f.password} onChange={set('password')} invalid={!!errs.password} /><p className="field-error">{errs.password}</p></div>
              <div className="field"><label htmlFor="confirm">Confirm password</label><PasswordInput id="confirm" name="confirm" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} invalid={!!errs.confirm} /><p className="field-error">{errs.confirm}</p></div>
            </div>
            <div className="field"><label htmlFor="state">State</label>
              <select id="state" name="state" value={f.state} onChange={set('state')} aria-invalid={inv('state')}><option value="">Select your state</option>{STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select><p className="field-error">{errs.state}</p></div>
            <div className="field"><label className="check"><input type="checkbox" name="terms" checked={f.terms} onChange={set('terms')} /> I accept the <Link className="link" to="/help?info=privacy" target="_blank" rel="noopener">Terms and Conditions</Link></label><p className="field-error">{errs.terms}</p></div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create Account'}</button>
          </form>
          <p className="auth-switch">Already registered? <Link className="link" to="/login">Log in</Link></p>
        </section>
      </div>
    </main>
  );
}
