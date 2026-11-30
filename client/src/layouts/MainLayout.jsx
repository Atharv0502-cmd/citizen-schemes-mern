import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { local } from '../hooks/useStored.js';
import { CATEGORIES } from '../data/constants.js';

const NAV = [['/', 'Home', 'home'], ['/find-schemes', 'Find Schemes', 'search'], ['/all-schemes', 'All Schemes', 'grid'], ['/track-status', 'Track Status', 'target'], ['/help', 'Help', 'help']];
const activeFor = (p) => (p === '/' ? '/' : p.startsWith('/recommendations') || p.startsWith('/find-schemes') ? '/find-schemes' : p.startsWith('/all-schemes') || p.startsWith('/schemes') || p.startsWith('/apply') ? '/all-schemes' : p.startsWith('/track-status') ? '/track-status' : p.startsWith('/help') ? '/help' : '');

function Header() {
  const { user, logout } = useAuth(); const toast = useToast(); const nav = useNavigate(); const loc = useLocation();
  const [menu, setMenu] = useState(false), [dd, setDd] = useState(false), [hc, setHc] = useState(!!local.get('cs_contrast', false));
  const active = activeFor(loc.pathname);
  useEffect(() => { setMenu(false); setDd(false); }, [loc.pathname]);
  useEffect(() => { document.body.classList.toggle('high-contrast', hc); local.set('cs_contrast', hc); }, [hc]);
  useEffect(() => { if (!dd) return undefined; const h = (e) => { if (!e.target.closest('.user-menu')) setDd(false); }; document.addEventListener('click', h); return () => document.removeEventListener('click', h); }, [dd]);
  const doLogout = async () => { await logout(); toast('You have been logged out.', 'info'); nav('/'); };
  return (
    <>
      <div className="topbar"><div className="container topbar-inner">
        <span className="topbar-left"><i className="live-dot" aria-hidden="true" />Government of India <span className="topbar-muted">• Official National Welfare Portal (Demo Prototype)</span></span>
        <span className="topbar-right">
          <a href="#main" className="skip-link">Skip to content</a>
          <button type="button" className="topbar-btn" aria-pressed={hc} onClick={() => setHc(!hc)}><Icon name="contrast" size={14} /> Contrast</button>
          <label className="lang-select"><Icon name="globe" size={14} /><select aria-label="Language" value="en" onChange={() => toast('Hindi translation is not available yet. Showing English.', 'info')}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
        </span></div></div>
      <header className="site-header"><div className="container header-inner">
        <Link className="brand" to="/" aria-label="CitizenSchemes home"><span className="brand-mark"><Icon name="landmark" size={20} /></span><span className="brand-text"><strong>CitizenSchemes</strong><small>NATIONAL REGISTRY</small></span></Link>
        <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="siteNav" aria-label="Open menu" onClick={() => setMenu(!menu)}><Icon name={menu ? 'x' : 'menu'} size={22} /></button>
        <nav className={`site-nav${menu ? ' open' : ''}`} id="siteNav" aria-label="Primary">
          {NAV.map(([to, label, ic]) => <Link key={to} to={to} className={to === active ? 'active' : ''} aria-current={to === active ? 'page' : undefined}><Icon name={ic} size={15} /><span>{label}</span></Link>)}
          <a className="nav-phone-mobile" href="tel:18001100022"><Icon name="phone" size={15} /><span>1800-11-0022</span></a>
        </nav>
        <div className="header-actions">
          <a className="phone-chip" href="tel:18001100022"><Icon name="phone" size={14} />1800-11-0022</a>
          {user ? (
            <div className="user-menu">
              <button type="button" className="btn btn-primary btn-sm user-btn" aria-expanded={dd} aria-haspopup="true" onClick={(e) => { e.stopPropagation(); setDd(!dd); }}><Icon name="user" size={15} /><span>{user.name.split(' ')[0]}</span><Icon name="chevD" size={14} /></button>
              <div className="user-dropdown" hidden={!dd}>
                <div className="ud-head"><strong>{user.name}</strong><span className="muted small">{user.email}</span></div>
                <Link to="/all-schemes?bookmarks=1"><Icon name="bookmark" size={15} /> Saved Schemes</Link>
                <Link to="/recommendations"><Icon name="badge" size={15} /> My Matches</Link>
                <Link to="/track-status"><Icon name="file" size={15} /> My Applications</Link>
                <button type="button" onClick={doLogout}><Icon name="logout" size={15} /> Log out</button>
              </div>
            </div>
          ) : <Link className="btn btn-primary btn-sm" to="/login"><Icon name="user" size={15} /><span>Citizen Login</span></Link>}
        </div></div></header>
    </>
  );
}

function Footer() {
  const sector = (id, label) => <li key={id}><Link to={`/all-schemes?category=${id}`}>{label}</Link></li>;
  return (
    <footer className="site-footer"><div className="container">
      <div className="footer-grid">
        <div className="footer-brand"><Link className="brand" to="/"><span className="brand-mark"><Icon name="landmark" size={18} /></span><span className="brand-text"><strong>CitizenSchemes Portal</strong></span></Link>
          <p>Portal for discovering central, state and union territory welfare schemes, checking indicative eligibility and keeping track of your applications. Scheme information comes from a supplied dataset and is not an official government service.</p>
          <div className="footer-badges"><span className="badge badge-grey"><Icon name="check" size={12} /> Dataset-driven</span><span className="badge badge-grey"><Icon name="shield" size={12} /> JWT-secured accounts</span></div></div>
        <div><h4>Citizen Charter</h4><ul>
          {[['about', 'About CitizenSchemes'], ['guidelines', 'Eligibility Guidelines'], ['lifecycle', 'Application Lifecycle'], ['rti', 'Right to Information (RTI)'], ['charter', 'Citizen Service Charter']].map(([k, l]) => <li key={k}><Link to={`/help?info=${k}`}>{l}</Link></li>)}</ul></div>
        <div><h4>Browse by Sector</h4><ul>{[['agriculture', 'Agriculture'], ['education', 'Education & Scholarships'], ['healthcare', 'Health & Wellness'], ['social', 'Social Welfare'], ['women', 'Women & Child']].map(([i, l]) => sector(i, l))}</ul></div>
        <div><h4>Help &amp; Governance</h4><ul>
          <li><Link to="/help?info=opendata">Open Data Portal (data.gov)</Link></li><li><Link to="/help#grievance">Grievance Redressal (CPGRAMS)</Link></li><li><Link to="/help?info=accessibility">Accessibility Statement</Link></li><li><Link to="/help?info=privacy">Privacy Policy &amp; Terms</Link></li><li><Link to="/help?info=sitemap">Site Map &amp; Statistics</Link></li></ul></div>
      </div>
      <div className="footer-bottom"><span>© 2026 CitizenSchemes — Scheme information comes from a supplied dataset and may be incomplete or out of date. Applications recorded here are tracked within CitizenSchemes only; confirm everything on the official portals.</span><span className="footer-ver">v1.0.0</span></div></div></footer>
  );
}

export default function MainLayout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) { const t = document.querySelector(hash); if (t) { setTimeout(() => t.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100); return; } }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (<><Header /><Outlet /><Footer /></>);
}
