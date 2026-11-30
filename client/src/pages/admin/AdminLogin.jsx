import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import { errMsg } from '../../services/api.js';
import { isEmail } from '../../utils/format.js';

export default function AdminLogin() {
  const { admin, login } = useAdminAuth(); const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState({}); const [banner, setBanner] = useState(''); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  if (admin) return <Navigate to="/admin" replace />;
  const submit = async (e) => {
    e.preventDefault(); const er = {};
    if (!isEmail(f.email.trim())) er.email = 'Enter a valid admin email address.';
    if (!f.password) er.password = 'Enter your password.';
    setErr(er); setBanner(''); if (Object.keys(er).length) return;
    setBusy(true);
    try { await login(f.email.trim(), f.password); nav('/admin', { replace: true }); } catch (x) { setBanner(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <div className="admin-login-wrap"><section className="card auth-card" style={{ maxWidth: 440, width: '100%', borderRadius: 20, border: '1px solid var(--border)', background: '#fff' }}>
      <div className="brand"><span className="brand-mark"><Icon name="shield" size={20} /></span><span className="brand-text"><strong>CitizenSchemes</strong><small>ADMIN CONSOLE</small></span></div>
      <h1>Admin sign in</h1><p className="muted">Authorised administrators only. Citizen accounts cannot sign in here.</p>
      {banner && <div className="form-banner error" role="alert">{banner}</div>}
      <form onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="aemail">Admin email</label><input id="aemail" type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={!!err.email} /><p className="field-error">{err.email}</p></div>
        <div className="field"><label htmlFor="apass">Password</label>
          <div className="input-wrap"><input id="apass" type={show ? 'text' : 'password'} autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} aria-invalid={!!err.password} /><button type="button" className="input-btn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><Icon name={show ? 'eyeoff' : 'eye'} size={18} /></button></div>
          <p className="field-error">{err.password}</p></div>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="auth-switch"><Link className="link" to="/login">Citizen login</Link></p>
    </section></div>
  );
}
