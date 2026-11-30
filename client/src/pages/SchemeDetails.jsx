import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import Skeletons from '../components/Skeletons.jsx';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import { useProfile } from '../context/ProfileContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { schemeService } from '../services/index.js';
import { errMsg } from '../services/api.js';
import { BENEFIT_TYPES, METHODS, ageText, incomeText, audienceText, categoryById, categoryLabel, portalUrl, FAQS, isProfileComplete } from '../data/constants.js';
import { buildPdf } from '../utils/pdf.js';
import { download, cscLookup, deadlineInfo } from '../utils/format.js';

/* ---- text helpers: the dataset stores long free text, so split it into readable pieces ---- */
const sentencesOf = (t) => (t || '').replace(/\s*[•▪●]\s*/g, '. ').replace(/(^|\s)\d{1,2}\.\s+(?=[A-Za-z])/g, '$1').replace(/\.\s*\./g, '.')
  .split(/(?<=[.!?])\s+(?=[A-Z0-9“"(₹-])/).map((x) => x.trim()).filter((x) => x.length > 2);
const paragraphs = (t) => {
  const out = []; let cur = '';
  sentencesOf(t).forEach((x) => { if (cur && (cur.length + x.length > 480)) { out.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); });
  if (cur) out.push(cur);
  return out;
};
const Prose = ({ text }) => { const p = paragraphs(text); return p.length ? p.map((x, i) => <p key={i}>{x}</p>) : <p className="muted">Not provided in the dataset. See the official portal.</p>; };
const Bullets = ({ text }) => { const l = sentencesOf(text); return l.length >= 3 ? <ul className="bullet-list">{l.map((x, i) => <li key={i}>{x}</li>)}</ul> : <Prose text={text} />; };

function Faq() {
  const [open, setOpen] = useState(-1);
  return (
    <div className="accordion">{FAQS().map((f, i) => (
      <div key={i} className={`acc-item${open === i ? ' open' : ''}`}>
        <button type="button" className="acc-q" aria-expanded={open === i} aria-controls={`acc-${i}`} onClick={() => setOpen(open === i ? -1 : i)}><span>{f.q}</span><Icon name="chevD" size={16} /></button>
        <div className="acc-a" id={`acc-${i}`} hidden={open !== i}><p className="muted">{f.a}</p></div>
      </div>))}
    </div>
  );
}

function guidelinesPdf(s) {
  const cut = (t, n = 3500) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' … (see the official portal for the full text)' : t);
  const blocks = [
    { text: s.name, size: 16, bold: true, gap: 4 },
    { text: s.ministry + ' | ' + (s.jurisdiction === 'State' ? (s.stateName || 'State') + ' State' : 'Central Sector'), size: 10, gap: 4 },
    { text: 'Summary generated from the scheme dataset. Always refer to the official guidelines and portal before applying.', size: 9, gap: 10 },
    { text: 'About the scheme', size: 12, bold: true }, { text: cut(s.details), size: 10, gap: 8 },
    { text: 'Benefits', size: 12, bold: true }, { text: cut(s.benefits) || 'See official guidelines.', size: 10, gap: 8 },
    { text: 'Eligibility', size: 12, bold: true }, { text: cut(s.eligibility) || 'See official guidelines.', size: 10, gap: 8 },
    { text: 'Required documents', size: 12, bold: true }
  ];
  if (s.documents) s.documents.forEach((x) => blocks.push({ text: '- ' + x, size: 10, gap: 2 }));
  else blocks.push({ text: cut(s.documentsText) || 'See official guidelines.', size: 10 });
  blocks.push({ text: 'How to apply', size: 12, bold: true });
  if (s.steps) s.steps.forEach((st, i) => blocks.push({ text: (i + 1) + '. ' + (st.x || st.t), size: 10, gap: 2 }));
  else blocks.push({ text: cut(s.application) || 'See official guidelines.', size: 10 });
  blocks.push({ text: 'Official portal: ' + portalUrl(s, s), size: 10, gap: 6 }, { text: 'Helpline: 1800-11-0022', size: 10 });
  download(buildPdf(blocks), 'guidelines-' + s.id + '.pdf');
}

export default function SchemeDetails() {
  const { id } = useParams();
  const nav = useNavigate(); const toast = useToast(); const bm = useBookmarks(); const { profile } = useProfile();
  const [s, setS] = useState(null), [state, setState] = useState('loading'), [err, setErr] = useState('');
  const [match, setMatch] = useState(null), [related, setRelated] = useState([]);
  const [modal, setModal] = useState(false), [tab, setTab] = useState('overview');
  const [ref, setRef] = useState(''), [refErr, setRefErr] = useState('');
  const [pin, setPin] = useState(''), [pinErr, setPinErr] = useState(''), [csc, setCsc] = useState(null);

  useEffect(() => {
    let live = true; setState('loading'); setMatch(null); setRelated([]);
    schemeService.detail(id).then((r) => { if (!live) return; setS(r.scheme); setState('ok'); document.title = r.scheme.name + ' — CitizenSchemes'; })
      .catch((e) => { if (!live) return; setState(e.response && e.response.status === 404 ? 'missing' : 'error'); setErr(errMsg(e)); document.title = 'Scheme not found — CitizenSchemes'; });
    return () => { live = false; };
  }, [id]);

  useEffect(() => {
    if (!s) return;
    if (isProfileComplete(profile)) schemeService.evaluate(s.id, profile).then((r) => setMatch(r.result)).catch(() => {});
    schemeService.list({ category: s.category, limit: 5 }).then((r) => setRelated(r.items.filter((x) => x.id !== s.id).slice(0, 4))).catch(() => {});
  }, [s, profile]);

  /* scroll-spy for the section tabs */
  useEffect(() => {
    if (state !== 'ok' || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) setTab(en.target.id); }), { rootMargin: '-30% 0px -60% 0px' });
    document.querySelectorAll('.d-section').forEach((sec) => io.observe(sec));
    return () => io.disconnect();
  }, [state]);

  const criteria = useMemo(() => (s ? sentencesOf(s.eligibility) : []), [s]);

  if (state === 'loading') return <main id="main" className="container details"><div className="d-loading"><Skeletons n={2} /></div></main>;
  if (state === 'missing') return <main id="main" className="container details"><div className="card empty-state big"><Icon name="alert" size={36} /><h1>Scheme not found</h1><p className="muted">We could not find a scheme with ID “{id}”. It may have been removed or the link may be incorrect.</p><Link className="btn btn-primary" to="/all-schemes">Browse all schemes <Icon name="arrow" size={16} /></Link></div></main>;
  if (state === 'error') return <main id="main" className="container details"><div className="card empty-state big"><Icon name="alert" size={36} /><h1>Could not load scheme details</h1><p className="muted">{err}</p><button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Retry</button></div></main>;

  const cat = categoryById(s.category), dl = deadlineInfo(s), saved = bm.has(s.id), portal = portalUrl(s, s), hasOwnUrl = !!s.url;
  const goTab = (t) => { const el = document.getElementById(t); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); setTab(t); };
  const TABS = [['overview', 'Overview & Benefits'], ['eligibility', 'Eligibility'], ['documents', 'Required Documents'], ['apply', 'How to Apply'], ['faq', 'FAQs & Help']];

  const onTrack = (e) => {
    e.preventDefault();
    const r = ref.trim().toUpperCase().replace(/\s+/g, '');
    if (!r) return setRefErr('Enter your application reference number.');
    if (!/^[A-Z]{2}\d{14}$/.test(r)) return setRefErr('Reference must be 2 letters followed by 14 digits (e.g. DL20262500891234).');
    nav('/track-status?ref=' + encodeURIComponent(r));
  };
  const onCsc = (e) => { e.preventDefault(); const r = cscLookup(pin); if (!r) { setPinErr('Enter a valid 6-digit PIN code.'); setCsc(null); return; } setPinErr(''); setCsc(r); };

  return (
    <main id="main" className="container details">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/all-schemes">Schemes</Link><span>/</span><Link to={`/all-schemes?category=${s.category}`}>{cat ? cat.label : s.category}</Link><span>/</span><span aria-current="page">{s.tag}</span></nav>

      <header className="d-header">
        <div className="d-header-main">
          <div className="badge-row"><span className="badge badge-blue"><Icon name="landmark" size={12} /> {s.ministry}</span><span className="badge badge-grey">{s.jurisdiction === 'State' ? (s.stateName || 'State') + ' State' : 'Central Sector'}</span><span className="badge badge-orange">● {dl.label}</span></div>
          <h1>{s.name}</h1>
          <p className="lead">{s.description}</p>
          <div className="badge-row">{s.categories.map((c) => <Link key={c} className="badge badge-grey" to={`/all-schemes?category=${c}`}>{categoryLabel(c)}</Link>)}{s.tags.slice(0, 4).map((t) => <span key={t} className="badge badge-grey">#{t}</span>)}</div>
        </div>
        <div className="d-header-actions">
          <Link className="btn btn-primary" to={`/apply/${s.id}`}>Apply via CitizenSchemes <Icon name="arrow" size={15} /></Link>
          <button type="button" className="btn btn-secondary" onClick={() => setModal(true)}>Apply on National Portal <Icon name="ext" size={15} /></button>
          <button type="button" className="btn btn-secondary" onClick={() => { guidelinesPdf(s); toast('Guidelines summary downloaded.', 'success'); }}><Icon name="download" size={15} /> Scheme Guidelines (PDF)</button>
          <button type="button" className="btn btn-secondary btn-icon-text" aria-pressed={saved} onClick={() => bm.toggle(s.id)}><Icon name="bookmark" size={15} /> <span>{saved ? 'Saved' : 'Save'}</span></button>
        </div>
      </header>

      <section className="stat-row" aria-label="Benefit overview">
        <div className="card stat-box"><span className="stat-ico tone-blue"><Icon name="rupee" size={18} /></span><div><span className="kicker">MAX FINANCIAL SUPPORT</span><strong>{s.maximumBenefit}</strong><span className="small muted">{BENEFIT_TYPES[s.benefitType]} • amount as stated in scheme text</span></div></div>
        <div className="card stat-box"><span className="stat-ico tone-orange"><Icon name="calendar" size={18} /></span><div><span className="kicker">APPLICATION DEADLINE</span><strong>Not specified</strong><span className="small muted"><Icon name="clock" size={12} /> Check the official portal for current dates</span></div></div>
        <div className="card stat-box"><span className="stat-ico tone-green"><Icon name="zap" size={18} /></span><div><span className="kicker">APPLICATION MODE</span><strong>{METHODS[s.applicationMethod]}</strong><span className="small muted">{s.steps ? s.steps.length + '-step process below' : 'Process described below'}</span></div></div>
      </section>

      <nav className="d-tabs" aria-label="Scheme sections">{TABS.map(([t, l]) => <button key={t} type="button" className={tab === t ? 'active' : ''} onClick={() => goTab(t)}>{l}</button>)}</nav>

      <div className="d-grid">
        <div className="d-main">
          <section className="card d-section" id="overview"><span className="kicker blue">ABOUT THE SCHEME</span><h2>Overview</h2><div className="prose"><Prose text={s.details} /></div>
            <h3 className="sub-h">Benefits</h3><div className="prose"><Bullets text={s.benefits} /></div>
            <div className="note-box"><Icon name="shield" size={16} /><span>No agent or intermediary fee is ever required to apply. Information is taken from the supplied scheme dataset; confirm amounts and dates on the official portal.</span></div>
          </section>

          <section className="card d-section" id="eligibility"><span className="kicker blue">SELF-ASSESSMENT</span><h2>Eligibility Criteria</h2>
            <p className="muted">Confirm your qualifications below. Applicants should meet the conditions that apply to them.</p>
            {criteria.length ? <ul className="criteria">{criteria.map((c, i) => <li key={i}><span className="crit-check"><Icon name="check" size={14} /></span><div><strong>{c}</strong></div></li>)}</ul> : <p className="muted">Eligibility conditions are not listed in the dataset.</p>}
            <ul className="rule-pills"><li><Icon name="calendar" size={13} /> Age: {ageText(s)}</li><li><Icon name="rupee" size={13} /> Income: {incomeText(s)}</li><li><Icon name="pin" size={13} /> {s.jurisdiction === 'Central' ? 'All India' : (s.stateName || 'State not specified')}</li><li><Icon name="users" size={13} /> {audienceText(s)}</li></ul>
            <p className="muted small">The summary chips above are derived automatically from the text and are indicative only.</p>
            {match ? (
              <div className={`check-box ${match.eligible ? 'ok' : 'no'}`}><Icon name={match.eligible ? 'badge' : 'alert'} size={18} />
                <div><strong>{match.eligible ? match.percent + '% match with your saved profile' : 'Your saved profile does not meet every rule'}</strong>
                  <span className="muted small">{match.eligible ? 'Indicative estimate from the rules derived from this scheme’s text.' : 'Review the criteria above or modify your profile to re-check.'}</span></div>
                <Link className="btn btn-secondary btn-sm" to="/find-schemes?edit=1">Modify profile</Link></div>
            ) : (
              <div className="check-box"><Icon name="badge" size={18} /><div><strong>Check your eligibility</strong><span className="muted small">Run the short wizard to see how well you match this scheme.</span></div><Link className="btn btn-secondary btn-sm" to="/find-schemes">Start wizard</Link></div>
            )}
          </section>

          <section className="card d-section" id="documents"><div className="section-head-row"><div><span className="kicker blue">PREPARATION</span><h2>Required Documents</h2></div></div>
            {s.documents ? <div className="doc-grid">{s.documents.map((x, i) => <div key={i} className="doc-card"><span className="doc-ico"><Icon name="file" size={18} /></span><strong>{x}</strong></div>)}</div> : <div className="prose"><Prose text={s.documentsText} /></div>}
            <div className="note-box warn"><Icon name="alert" size={16} /><span><strong>Important:</strong> ensure your name and date of birth match exactly across your Aadhaar, certificates and bank account to avoid rejection.</span></div>
          </section>

          <section className="card d-section" id="apply"><div className="section-head-row"><div><span className="kicker blue">HOW TO APPLY</span><h2>{s.steps ? s.steps.length + '-Step ' : ''}Application Process</h2></div><span className="badge badge-green">{METHODS[s.applicationMethod]}</span></div>
            {s.steps ? (
              <ol className="timeline">{s.steps.map((st, i) => <li key={i} className={i === s.steps.length - 1 ? 'final' : ''}><span className="tl-dot">{i + 1}</span><div className="tl-body"><div className="tl-head"><strong>{st.t}</strong></div>{st.x && st.x !== st.t ? <p className="muted">{st.x}</p> : null}</div></li>)}</ol>
            ) : <div className="prose"><Prose text={s.application} /></div>}
            <div className="cta-dark"><div><strong>Ready to apply?</strong><span>Apply via CitizenSchemes to record and track your application here, or go to the official portal. Applications recorded here are tracked within CitizenSchemes only and are not submitted to any government system.</span></div>
              <div className="modal-actions"><Link className="btn btn-primary" to={`/apply/${s.id}`}>Apply via CitizenSchemes</Link><button type="button" className="btn btn-secondary" onClick={() => setModal(true)}>National Portal <Icon name="ext" size={15} /></button></div></div>
          </section>

          <section className="card d-section" id="faq"><div className="section-head-row"><div><span className="kicker blue">SUPPORT</span><h2>Frequently Asked Questions</h2></div><Icon name="help" size={20} /></div><Faq /></section>

          {related.length > 0 && (
            <section className="card d-section" id="related"><div className="section-head-row"><div><span className="kicker blue">EXPLORE MORE</span><h2>Related Schemes</h2></div></div>
              <ul className="criteria">{related.map((r) => <li key={r.id}><span className="crit-check"><Icon name="arrow" size={14} /></span><div><Link className="link" to={`/schemes/${r.id}`}><strong>{r.name}</strong></Link><span className="muted small"> — {r.maximumBenefit}</span></div></li>)}</ul>
            </section>
          )}
          <p className="legal small muted">Scheme information comes from the supplied dataset and may be incomplete or out of date. Age, income and group chips are derived automatically from the eligibility text. Always confirm on the official scheme portal.</p>
        </div>

        <aside className="d-side">
          <div className="card side-card"><header><span className="side-ico blue"><Icon name="target" size={16} /></span><div><strong>Track Application</strong><span className="muted small">Look up by reference number</span></div></header>
            <form onSubmit={onTrack} noValidate><label className="kicker" htmlFor="refInput">APPLICATION REFERENCE</label><input id="refInput" placeholder="e.g. DL20262500891234" autoComplete="off" value={ref} onChange={(e) => setRef(e.target.value)} /><p className="field-error">{refErr}</p><button className="btn btn-primary btn-block" type="submit">Check Current Status</button></form></div>
          <div className="card side-card"><header><span className="side-ico green"><Icon name="headset" size={16} /></span><div><strong>Support Desk</strong><span className="muted small">National helpline</span></div></header>
            <a className="contact-row" href="tel:18001100022"><Icon name="phone" size={16} /><div><strong>1800-11-0022</strong><span className="muted small">Daily, 8:00 AM – 8:00 PM</span></div></a>
            <p className="muted small">Questions about this site? Raise a request from the <Link className="link" to="/help">Help page</Link>. For grievances, use the <Link className="link" to="/help#grievance">Grievance Redressal</Link> section.</p></div>
          <div className="card side-card"><header><span className="side-ico orange"><Icon name="pin" size={16} /></span><div><strong>Nearest CSC Kiosk</strong><span className="muted small">Assisted biometric &amp; scanning centre</span></div></header>
            <form className="inline-form" onSubmit={onCsc} noValidate><input inputMode="numeric" maxLength={6} placeholder="Enter PIN code" aria-label="PIN code" value={pin} onChange={(e) => setPin(e.target.value)} /><button className="btn btn-dark btn-sm" type="submit">Find</button></form>
            <p className="field-error">{pinErr}</p>
            {csc && <div className="csc-result"><strong>{csc.name}</strong><span className="muted small">{csc.address} • PIN {csc.pin}</span><span className="muted small">{csc.hours}</span><span className="badge badge-orange">Sample result — not a real centre</span></div>}</div>
        </aside>
      </div>

      <Modal open={modal} onClose={() => setModal(false)} label="Apply on official portal">
        <h2>Apply on the official portal</h2>
        <p className="muted">To apply for <strong>{s.name}</strong> on the government side, continue to {hasOwnUrl ? 'the website named in the scheme’s application steps' : 'this scheme’s page on the national scheme portal'} in a new tab. Applications made through CitizenSchemes are tracked here only.</p>
        <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={() => setModal(false)}>Cancel</button><a className="btn btn-primary" href={portal} target="_blank" rel="noopener noreferrer" onClick={() => setTimeout(() => setModal(false), 50)}>Continue to portal <Icon name="ext" size={15} /></a></div>
      </Modal>
    </main>
  );
}
