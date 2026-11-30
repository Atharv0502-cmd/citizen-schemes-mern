import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { schemeService } from '../services/index.js';
import { CATEGORIES, STATES, categoryById } from '../data/constants.js';
import { deadlineInfo } from '../utils/format.js';

const TRENDING = ['PM Kisan', 'Mudra Loan', 'Ayushman Bharat', 'Solar Subsidy'];
const FEATURED = [['pmsgmb', 'Apply'], ['ab-pmjay', 'Apply'], ['pm-kisan', 'Verify Status']];

export default function Home() {
  const nav = useNavigate();
  const [state, setState] = useState('');
  const [q, setQ] = useState('');
  const [meta, setMeta] = useState(null);
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    document.title = 'CitizenSchemes — National Welfare Scheme Portal';
    schemeService.meta().then(setMeta).catch(() => {});
    schemeService.bySlugs(FEATURED.map((f) => f[0])).then((r) => setFeatured(r.items || [])).catch(() => {});
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (state) p.set('state', state);
    nav('/all-schemes' + (p.toString() ? '?' + p : ''));
  };

  return (
    <main id="main">
      <section className="hero container">
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="pill-label"><i className="dot" /> National Welfare Registry <span className="sep">|</span> Direct Beneficiary Interface</span>
            <h1>Welfare programs,<br /><span className="accent">simplified.</span></h1>
            <p className="lead">Discover verified Central and State entitlements, grants, and subsidies tailored specifically to you.</p>
            <form className="search-bar" role="search" onSubmit={submit}>
              <label className="search-state"><span className="ico"><Icon name="pin" size={16} /></span>
                <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)}><option value="">All India</option>{STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
              <label className="search-input"><span className="ico"><Icon name="search" size={16} /></span>
                <input type="search" placeholder="Search scheme, sector or keyword" aria-label="Search schemes" value={q} onChange={(e) => setQ(e.target.value)} /></label>
              <button className="btn btn-primary" type="submit">Search <span className="ico"><Icon name="arrow" size={16} /></span></button>
            </form>
            <div className="trending"><span>Trending:</span>
              {TRENDING.map((t) => <button key={t} type="button" className="tag-btn" onClick={() => nav('/all-schemes?q=' + encodeURIComponent(t))}>{t}</button>)}
            </div>
          </div>
          <div className="hero-side">
            <div className="card assist-card">
              <span className="badge badge-blue">SMART ASSIST</span>
              <h2>Eligibility Wizard</h2>
              <p className="muted">Answer a few simple questions to see every program matched to your profile.</p>
              <Link className="btn btn-dark btn-block" to="/find-schemes">Check Eligibility <span className="ico"><Icon name="arrow" size={16} /></span></Link>
            </div>
            <Link className="card track-shortcut" to="/track-status">
              <span className="track-ico"><span className="ico"><Icon name="target" size={20} /></span></span>
              <span><strong>Track Application</strong><small className="muted">Status of applications you submitted here</small></span>
              <span className="ico"><Icon name="chevR" size={16} /></span>
            </Link>
          </div>
        </div>
      </section>

      <section className="container stats-section" aria-label="Portal statistics">
        <div className="stat-card card"><span className="stat-ico tone-blue"><span className="ico"><Icon name="building" size={20} /></span></span><div><strong><span>{meta ? meta.total.toLocaleString('en-IN') : '—'}</span>+</strong><span className="muted">Welfare Schemes in Directory</span></div></div>
        <div className="stat-card card"><span className="stat-ico tone-green"><span className="ico"><Icon name="rupee" size={20} /></span></span><div><strong>₹1.84 Lakh Cr</strong><span className="muted">Direct Benefit Transferred</span></div></div>
        <div className="stat-card card"><span className="stat-ico tone-orange"><span className="ico"><Icon name="users" size={20} /></span></span><div><strong>3.8+ Crore</strong><span className="muted">Verified Beneficiaries</span></div></div>
        <p className="stats-note muted small">The scheme count comes from the database (Central, States and UTs). Benefit-transferred and beneficiary figures are illustrative.</p>
      </section>

      <section className="container section">
        <div className="section-head">
          <div><span className="eyebrow">CATEGORIES</span><h2>Explore by Sector</h2><p className="muted">Organized by key civic sectors and citizen demographics.</p></div>
          <Link className="link-arrow" to="/all-schemes">View all sectors <span className="ico"><Icon name="arrow" size={14} /></span></Link>
        </div>
        <div className="sector-grid">
          {CATEGORIES.map((c) => {
            const n = meta && meta.categories ? (meta.categories[c.id] || 0) : null; // /schemes/meta returns per-sector counts
            return (
              <Link key={c.id} className="sector-card" to={`/all-schemes?category=${c.id}`}>
                <span className={`sector-ico tone-${c.tone}`}><Icon name={c.icon} size={22} /></span>
                <span className="sector-count">{n == null ? '…' : n.toLocaleString('en-IN')} schemes</span>
                <span className="sector-name">{c.label}</span><Icon name="chevR" size={16} />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="band">
        <div className="container section">
          <div className="section-head"><div><span className="eyebrow">POPULAR</span><h2>Featured Schemes</h2><p className="muted">Flagship national programmes. Check each scheme page and the official portal for current application dates.</p></div></div>
          <div className="deadline-grid">
            {FEATURED.map(([id, cta]) => {
              const s = featured.find((x) => x.id === id); if (!s) return null;
              const cat = categoryById(s.category);
              return (
                <article key={id} className="deadline-card card">
                  <div className="dl-top"><span className="kicker">{(cat ? cat.label : s.category).toUpperCase()}</span><span className="status-chip tone-blue">{deadlineInfo(s).label}</span></div>
                  <h3>{s.name}</h3><p className="muted">{s.description}</p>
                  <div className="dl-foot"><div><span className="small muted">Benefit</span><strong>{s.maximumBenefit}</strong></div>
                    <Link className={`btn ${cta === 'Apply' ? 'btn-primary' : 'btn-dark'} btn-sm`} to={cta === 'Verify Status' ? '/track-status' : `/schemes/${s.id}`}>{cta} <span className="ico"><Icon name="arrow" size={14} /></span></Link></div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head center"><div><span className="eyebrow">SIMPLE PROCESS</span><h2>How It Works</h2><p className="muted">Three intuitive steps to discover and receive your rightful benefits.</p></div></div>
        <div className="steps-grid">
          <div className="card step-card"><span className="step-no">1</span><h3>Profile Input</h3><p className="muted">Enter basic criteria such as state, household income bracket, and current occupation.</p></div>
          <div className="card step-card"><span className="step-no blue">2</span><h3>Automated Matching</h3><p className="muted">Our rule-based engine cross-checks every scheme's eligibility rules instantly against your profile.</p></div>
          <div className="card step-card"><span className="step-no green">3</span><h3>Direct Application</h3><p className="muted">Apply through the official scheme portal using paperless e-forms or visit your nearest CSC centre.</p></div>
        </div>
        <div className="center-cta"><Link className="btn btn-primary" to="/find-schemes">Get Started <span className="ico"><Icon name="arrow" size={16} /></span></Link></div>
      </section>

      <section className="container">
        <div className="assist-banner">
          <span className="assist-ico"><span className="ico"><Icon name="headset" size={22} /></span></span>
          <div className="assist-text"><h2>Need assistance with your applications?</h2><p>Toll-free national citizen support &amp; CSC assistance available daily from 8 AM to 8 PM.</p></div>
          <div className="assist-actions">
            <a className="btn btn-ghost-dark" href="tel:18001100022"><span className="ico"><Icon name="phone" size={15} /></span> 1800-11-0022</a>
            <Link className="btn btn-light" to="/help#whatsapp"><span className="ico"><Icon name="message" size={15} /></span> WhatsApp Assistant</Link>
            <Link className="btn btn-ghost-dark" to="/help#csc"><span className="ico"><Icon name="pin" size={15} /></span> Find CSC</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
