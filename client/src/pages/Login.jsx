import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { authService } from '../services/index.js';
import { errMsg, fieldErrors } from '../services/api.js';
import { isEmail, strongPw } from '../utils/format.js';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

function ForgotModal({ onClose, onDone }) {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [issued, setIssued] = useState('');       // text shown in the info banner
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setErrs({ id: 'Enter your registered email address.' });
    if (!isEmail(email.trim())) return setErrs({ id: 'Enter a valid email address.' });
    setErrs({}); setBusy(true);
    try {
      const r = await authService.forgotPassword(email.trim());
      setIssued(r.devResetToken
        ? `Development reset code (shown only because no email service is configured): ${r.devResetToken}`
        : 'If the account exists, a reset code was issued.');
      setStep(2);
    } catch (err) { setErrs({ id: errMsg(err) }); } finally { setBusy(false); }
  };
  const reset = async (e) => {
    e.preventDefault();
    const x = {};
    if (!code.trim()) x.otp = 'Enter the reset code.';
    if (!strongPw(pw)) x.pw = 'Use 8+ characters with letters and numbers.';
    if (pw !== pw2) x.pw2 = 'Passwords do not match.';
    setErrs(x); if (Object.keys(x).length) return;
    setBusy(true);
    try {
      await authService.resetPassword({ email: email.trim(), token: code.trim(), password: pw });
      toast('Password updated. Please log in.', 'success');
      onDone(email.trim());
    } catch (err) { const fe = fieldErrors(err); setErrs({ otp: fe.token || (fe.password ? '' : errMsg(err)), pw: fe.password || '' }); } finally { setBusy(false); }
  };

  return (
    <Modal onClose={onClose} label="Reset password">
      <h2>Reset password</h2>
      <p className="muted">Enter your registered email to receive a one-time reset code.</p>
      {step === 1 ? (
        <form onSubmit={send} noValidate>
          <div className="field"><label htmlFor="fpId">Registered email address</label><input id="fpId" name="id" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /><p className="field-error">{errs.id}</p></div>
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset code'}</button>
        </form>
      ) : (
        <form onSubmit={reset} noValidate>
          <div className="form-banner info">{issued}</div>
          <div className="field"><label htmlFor="fpOtp">Reset code</label><input id="fpOtp" name="otp" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} /><p className="field-error">{errs.otp}</p></div>
          <div className="field"><label htmlFor="fpPw">New password</label><input id="fpPw" name="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /><p className="field-error">{errs.pw}</p></div>
          <div className="field"><label htmlFor="fpPw2">Confirm new password</label><input id="fpPw2" name="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /><p className="field-error">{errs.pw2}</p></div>
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
        </form>
      )}
    </Modal>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('id') || '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [errs, setErrs] = useState({});
  const [banner, setBanner] = useState(params.get('registered') ? { cls: 'success', msg: 'Account created. Please log in.' } : null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  useEffect(() => { document.title = 'Log in — CitizenSchemes'; }, []);

  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const x = {}; const em = email.trim();
    if (!em) x.email = 'Enter your email address.'; else if (!isEmail(em)) x.email = 'Enter a valid email address.';
    if (!password) x.password = 'Enter your password.'; else if (password.length < 8) x.password = 'Password must be at least 8 characters.';
    setErrs(x);
    if (Object.keys(x).length) { setBanner(null); return; }
    setBusy(true); setBanner(null);
    try {
      const u = await login(em.toLowerCase(), password, remember);
      toast('Welcome back, ' + u.name.split(' ')[0] + '!', 'success');
      nav(safeNext(params.get('next')), { replace: true });
    } catch (err) { setBanner({ cls: 'error', msg: errMsg(err) }); } finally { setBusy(false); }
  };

  return (
    <main id="main" className="auth-main">
      <div className="container auth-wrap">
        <aside className="auth-aside">
          <span className="brand-mark big ico"><Icon name="landmark" size={28} /></span>
          <h2>An independent scheme finder.</h2>
          <ul className="auth-points">
            <li><span className="ico"><Icon name="check" size={16} /></span> Personalised scheme matches</li>
            <li><span className="ico"><Icon name="check" size={16} /></span> Save and compare schemes</li>
            <li><span className="ico"><Icon name="check" size={16} /></span> Apply and track your applications</li>
          </ul>
        </aside>
        <section className="card auth-card">
          <Link className="brand" to="/"><span className="brand-mark ico"><Icon name="landmark" size={20} /></span><span className="brand-text"><strong>CitizenSchemes</strong><small>SCHEME FINDER</small></span></Link>
          <h1>Welcome Back</h1>
          <p className="muted">Log in to save schemes, view your matches and track applications.</p>
          <div className="form-banner warn-banner"><span><strong>Independent demo project.</strong> This is not a government website. Do not use passwords from your email, bank or other accounts here.</span></div>
          {banner && <div className={`form-banner ${banner.cls}`} role="alert">{banner.msg}</div>}
          <form onSubmit={submit} noValidate>
            <div className="field"><label htmlFor="identifier">Email address</label><input id="identifier" name="email" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={errs.email ? 'true' : undefined} /><p className="field-error">{errs.email}</p></div>
            <div className="field"><label htmlFor="password">Password</label>
              <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errs.password} />
              <p className="field-error">{errs.password}</p></div>
            <div className="row-between">
              <label className="check"><input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
              <a href="#forgot" className="link" onClick={(e) => { e.preventDefault(); setForgot(true); }}>Forgot password?</a>
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          </form>
          <p className="auth-switch">New to CitizenSchemes? <Link className="link" to="/register">Create Account</Link></p>
        </section>
      </div>
      {forgot && <ForgotModal onClose={() => setForgot(false)} onDone={(em) => { setForgot(false); setEmail(em); setPassword(''); }} />}
    </main>
  );
}
