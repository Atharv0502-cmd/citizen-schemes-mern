import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { schemeService, supportService } from '../services/index.js';
import { errMsg, fieldErrors } from '../services/api.js';
import { CATEGORIES } from '../data/constants.js';
import { cscLookup, debounceFn, isEmail } from '../utils/format.js';

const FAQS = [
  ['Documents', 'Which documents do I usually need?', 'Most schemes ask for an Aadhaar card, a bank passbook linked for Direct Benefit Transfer, and income or residence proof. Each scheme page lists its exact required documents.'],
  ['Documents', 'My name differs between documents. What should I do?', 'Names and dates of birth must match across Aadhaar, certificates and bank records. Correct the mismatch at the issuing office before applying to avoid rejection.'],
  ['Eligibility', 'How does the eligibility finder work?', 'It applies rule-based checks (age, gender, state, area, occupation, category and income bracket) to rules derived from the scheme text. Results are indicative only.'],
  ['Eligibility', 'Can I apply for more than one scheme?', 'Yes, unless a scheme bars duplicate benefits for the same purpose. Read the guidelines of each scheme before applying.'],
  ['Aadhaar & Bank', 'What is DBT and why must my bank account be Aadhaar-seeded?', 'Direct Benefit Transfer sends money straight to your bank account. The account must be linked with Aadhaar so the payment can be mapped to you.'],
  ['Aadhaar & Bank', 'I did not receive an OTP. What now?', 'Check that your mobile number is linked with Aadhaar, wait a minute and retry. If it still fails, visit a CSC / Kendra for biometric authentication.'],
  ['Status & Tracking', 'How can I check my application status?', 'Log in and open the Track Status page. Your applications are listed there, or you can look one up with its reference number.'],
  ['Status & Tracking', 'My application is delayed. Who can help?', 'Call 1800-11-0022 with your reference number, raise a support request below, or register a grievance through the CPGRAMS link in the Grievance Redressal section.'],
  ['Accounts', 'How is my account protected?', 'Passwords are stored only as bcrypt hashes and sessions use signed tokens. Use a strong, unique password and log out on shared devices.'],
  ['Accounts', 'How do I reset my password?', 'On the Login page choose “Forgot password?”. A one-time reset code is issued for your registered email address.']
];
const PROBLEMS = [
  ['alert', 'Application rejected', 'Read the rejection reason, correct the document or detail, and re-apply if the scheme window is still open.'],
  ['file', 'Upload fails', 'Keep files under 200KB in PDF or JPG format and make sure scans are clear and uncropped.'],
  ['rupee', 'Payment not received', 'Confirm your bank account is Aadhaar-seeded and DBT-enabled, then contact the helpline with your reference number.'],
  ['lock', 'Cannot log in', 'Check your email and password, or use “Forgot password?” on the login page.']
];
const TOPICS = ['Application status', 'Documents', 'Eligibility question', 'Payment / DBT issue', 'Website problem', 'Other'];

const infoArticles = (total) => ({
  about: ['About CitizenSchemes', ['CitizenSchemes is a national welfare scheme discovery portal where citizens can discover schemes, check indicative eligibility, compare options and record and track applications.', 'Scheme text comes from a supplied dataset. Headline statistics on the home page are illustrative. Nothing here is an official government service.']],
  guidelines: ['Eligibility Guidelines', ['The eligibility finder compares your self-declared details with each scheme\'s rules: age range, gender, state, residential area, occupation, social category, disability status and income.', 'A scheme is shown only when none of its hard rules fail. The rules (age, income, gender, occupation, category, disability) are derived automatically from each scheme\'s eligibility text, so they are indicative and can miss nuance. Always confirm eligibility on the official scheme portal.']],
  lifecycle: ['Application Lifecycle', ['1. Discover and check eligibility. 2. Gather documents. 3. Submit your application here and apply on the official portal or at a CSC. 4. Document and department verification. 5. Approval and benefit transfer.', 'The Track Status page shows the stage of each application you submitted through CitizenSchemes: submitted, document verification, department verification, approved or rejected, and payment processed.']],
  rti: ['Right to Information (RTI)', ['Citizens have the right to request information from public authorities under the RTI Act, 2005.', 'CitizenSchemes is not a public authority; for real RTI requests use the official RTI online portal of the Government of India.']],
  charter: ['Citizen Service Charter', ['The charter commits to clear information, accessible service and transparent handling of support requests.', 'Helpline hours are 8 AM – 8 PM, and support requests are normally answered within 24–48 hours.']],
  opendata: ['Open Data Portal', ['This site publishes no open datasets of its own. Its scheme data was imported from the supplied dataset into the database by the import script.', 'For real open government datasets, visit the official open government data platform of India.']],
  accessibility: ['Accessibility Statement', ['The site uses semantic HTML, keyboard-focusable controls, visible focus states, ARIA labels and a high-contrast toggle in the top bar.', 'Hindi and other language support is not available yet.']],
  privacy: ['Privacy Policy & Terms', ['When you create an account we store your name, email, mobile number, password hash, saved schemes, eligibility profile and the applications you submit, in the portal\'s database. Passwords are never stored in plain text.', 'Applications recorded here are visible to you and to portal administrators for tracking. Do not enter your full Aadhaar or bank account number; only the last 4 digits are requested. Scheme information is indicative and not an official decision.']],
  sitemap: ['Site Map & Statistics', ['Pages: Home, Find Schemes, Recommendations, Scheme Details, All Schemes, Apply, Track Status, Help, Login, Register.', 'Dataset: ' + (total ? total.toLocaleString('en-IN') : 'thousands of') + ' schemes across ' + CATEGORIES.length + ' sectors (Central, States and UTs). Benefit-transferred and beneficiary statistics on the home page are illustrative.']]
});

export default function Help() {
  const [params] = useSearchParams();
  const toast = useToast();
  const { user } = useAuth();
  const topic = params.get('info');
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', topic: '', ref: '', message: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [csc, setCsc] = useState(null);

  useEffect(() => { schemeService.meta().then((m) => setTotal(m.total)).catch(() => {}); }, []);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email })); }, [user]);
  const articles = useMemo(() => infoArticles(total), [total]);
  const article = topic && articles[topic] ? articles[topic] : null;
  useEffect(() => { document.title = (article ? article[0] : 'Help & Support') + ' — CitizenSchemes'; }, [article]);
  const applySearch = useMemo(() => debounceFn(setTerm, 150), []);
  const onQ = (e) => { setQ(e.target.value); applySearch(e.target.value.trim().toLowerCase()); };

  const list = FAQS.filter((f) => !term || (f[0] + ' ' + f[1] + ' ' + f[2]).toLowerCase().includes(term));

  const submit = async (e) => {
    e.preventDefault();
    const name = form.name.trim(), email = form.email.trim(), msg = form.message.trim(), ref = form.ref.trim().toUpperCase();
    const x = {};
    if (name.length < 3) x.name = 'Enter your full name.';
    if (!isEmail(email)) x.email = 'Enter a valid email address.';
    if (!form.topic) x.topic = 'Select a topic.';
    if (ref && !/^[A-Z]{2}\d{14}$/.test(ref)) x.ref = 'Reference must be 2 letters followed by 14 digits.';
    if (msg.length < 15) x.message = 'Please describe your issue in at least 15 characters.';
    setErrs(x); if (Object.keys(x).length) return;
    setBusy(true); setDone('');
    try {
      const r = await supportService.create({ name, email, topic: form.topic, ref, message: msg });
      setDone('Request submitted. Your ticket number is ' + r.ticket + '.');
      setForm({ name: user ? user.name : '', email: user ? user.email : '', topic: '', ref: '', message: '' });
      toast('Support request submitted.', 'success');
    } catch (err) {
      const fe = fieldErrors(err); setErrs(fe);
      if (!Object.keys(fe).length) toast(errMsg(err), 'error');
    } finally { setBusy(false); }
  };
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const findCsc = (e) => {
    e.preventDefault();
    const r = cscLookup(pin);
    if (!r) { setPinErr('Enter a valid 6-digit PIN code.'); setCsc(null); return; }
    setPinErr(''); setCsc(r);
  };

  return (
    <main id="main" className="container help">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span aria-current="page">Help &amp; Support</span></nav>
      <div className="page-head"><div><h1>Help &amp; Support</h1><p className="lead">Find answers, contact the helpdesk or raise a support request.</p></div></div>

      {article && (
        <article className="card info-article" id="infoArticle">
          <h2>{article[0]}</h2>
          {article[1].map((t, i) => <p key={i} className="muted">{t}</p>)}
        </article>
      )}

      <section className="card help-search" aria-label="Search help articles">
        <label className="search-mini wide"><span className="ico"><Icon name="search" size={16} /></span><input type="search" placeholder="Search help articles (e.g. documents, OTP, Aadhaar, status)…" aria-label="Search help articles" value={q} onChange={onQ} /></label>
        <span className="muted small">{term ? `${list.length} article${list.length === 1 ? '' : 's'} found` : `${FAQS.length} articles`}</span>
      </section>

      <div className="help-grid">
        <div className="help-main">
          <section className="card d-section-like" id="faq"><h2>Frequently Asked Questions</h2>
            <div className="accordion">
              {list.length ? list.map((x, i) => {
                const isOpen = open === i;
                return (
                  <div key={x[1]} className={`acc-item${isOpen ? ' open' : ''}`}>
                    <button type="button" className="acc-q" aria-expanded={isOpen} aria-controls={`hf-${i}`} onClick={() => setOpen(isOpen ? null : i)}><span><em className="acc-cat">{x[0]}</em>{x[1]}</span><Icon name="chevD" size={16} /></button>
                    <div className="acc-a" id={`hf-${i}`} hidden={!isOpen}><p className="muted">{x[2]}</p></div>
                  </div>
                );
              }) : (
                <div className="empty-state"><Icon name="search" size={28} /><h3>No articles found</h3><p className="muted">Try other words, or raise a support request below.</p></div>
              )}
            </div>
          </section>
          <section className="card d-section-like" id="problems"><h2>Common application problems</h2>
            <div className="problem-grid">{PROBLEMS.map((p) => <div key={p[1]} className="problem-card"><span className="problem-ico"><Icon name={p[0]} size={18} /></span><strong>{p[1]}</strong><p className="muted small">{p[2]}</p></div>)}</div>
          </section>
          <section className="card d-section-like" id="support"><h2>Raise a support request</h2>
            <p className="muted small">Your request is saved in the portal and reviewed by the support team. You will get a ticket number to quote.</p>
            <form onSubmit={submit} noValidate>
              <div className="field-row"><div className="field"><label htmlFor="sName">Full name</label><input id="sName" name="name" autoComplete="name" {...f('name')} /><p className="field-error">{errs.name}</p></div>
                <div className="field"><label htmlFor="sEmail">Email address</label><input id="sEmail" name="email" type="email" autoComplete="email" {...f('email')} /><p className="field-error">{errs.email}</p></div></div>
              <div className="field-row"><div className="field"><label htmlFor="sTopic">Topic</label><select id="sTopic" name="topic" {...f('topic')}><option value="">Select a topic</option>{TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}</select><p className="field-error">{errs.topic}</p></div>
                <div className="field"><label htmlFor="sRef">Application reference (optional)</label><input id="sRef" name="ref" placeholder="e.g. DL20262500891234" maxLength={16} {...f('ref')} /><p className="field-error">{errs.ref}</p></div></div>
              <div className="field"><label htmlFor="sMsg">Describe your issue</label><textarea id="sMsg" name="message" rows={5} maxLength={600} {...f('message')} /><p className="field-error">{errs.message}</p></div>
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button>
            </form>
            {done && <div className="form-banner success">{done}</div>}
          </section>
        </div>

        <aside className="help-side">
          <section className="card side-box" id="contact"><h2>Contact information</h2>
            <a className="contact-row" href="tel:18001100022"><span className="ico"><Icon name="phone" size={16} /></span><div><strong>Toll-free: 1800-11-0022</strong><span className="muted small">Daily, 8:00 AM – 8:00 PM IST</span></div></a>
            <a className="contact-row" href="mailto:support-demo@citizenschemes.example"><span className="ico"><Icon name="mail" size={16} /></span><div><strong>Email support</strong><span className="muted small">support-demo@citizenschemes.example (sample address)</span></div></a>
            <div className="contact-row" id="whatsapp"><span className="ico"><Icon name="message" size={16} /></span><div><strong>WhatsApp Assistant (demo)</strong><span className="muted small">There is no live WhatsApp service. You can share a message from your own WhatsApp.</span><a className="link small" target="_blank" rel="noopener noreferrer" href="https://api.whatsapp.com/send?text=Hello%20CitizenSchemes">Open WhatsApp</a></div></div>
          </section>
          <section className="card side-box" id="grievance"><h2>Grievance Redressal</h2>
            <p className="muted small">If your application is delayed or someone asks for money to process it, register a grievance on the Centralised Public Grievance Redress and Monitoring System (CPGRAMS).</p>
            <a className="btn btn-secondary btn-sm" href="https://pgportal.gov.in" target="_blank" rel="noopener noreferrer">Open CPGRAMS <span className="ico"><Icon name="ext" size={14} /></span></a>
          </section>
          <section className="card side-box" id="csc"><h2>Find a CSC / Kendra</h2><p className="muted small">Enter your PIN code (demo result).</p>
            <form className="inline-form" onSubmit={findCsc} noValidate><input inputMode="numeric" maxLength={6} placeholder="6-digit PIN code" aria-label="PIN code" value={pin} onChange={(e) => setPin(e.target.value)} /><button className="btn btn-dark btn-sm" type="submit">Find</button></form>
            <p className="field-error">{pinErr}</p>
            {csc && <div className="csc-result"><strong>{csc.name}</strong><span className="muted small">{csc.address} • PIN {csc.pin}</span><span className="muted small">{csc.hours}</span><span className="badge badge-orange">Demo result — not a real centre</span></div>}
          </section>
        </aside>
      </div>
    </main>
  );
}
