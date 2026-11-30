import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useProfile } from '../context/ProfileContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { schemeService } from '../services/index.js';
import { errMsg } from '../services/api.js';
import { AREAS, CATEGORIES, GENDERS, INCOME, OCCUPATIONS, SOCIAL_CATEGORIES, STATES, categoryById, emptyProfile } from '../data/constants.js';
import { download, inr } from '../utils/format.js';
import { buildSummaryPdf } from '../utils/schemePdf.js';

const REQUIRED = {
  age: 'Enter the applicant age (1–110).', gender: 'Select a gender.', area: 'Select a residential area type.', pwd: 'Select Yes or No.',
  state: 'Select your state of domicile.', category: 'Select a social category.', occupation: 'Select your occupation.', income: 'Select an income bracket.'
};
const FAQ = [
  ['Do I need income certificates right now?', 'No. Pre-screening uses self-declared income to calculate eligibility. Official certificates are verified only at the time of direct application.'],
  ['Can I apply for multiple schemes simultaneously?', 'Yes, provided there is no duplicate subsidy for the exact same direct cost (e.g. an education stipend plus a housing grant is permitted).'],
  ['What if I do not possess a Ration Card?', 'Many Central initiatives do not require a ration card. Schemes that do not need one remain fully available.'],
  ['How are Central vs. State schemes handled?', 'The finder includes centrally sponsored schemes as well as schemes enacted by your selected domicile state.']
];

function Segmented({ name, label, labelId, options, value, onChange, error }) {
  return (
    <div className="field"><span className="label" id={labelId}>{label}</span>
      <div className="segmented" role="radiogroup" aria-labelledby={labelId}>
        {options.map(([v, l]) => <label key={v}><input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(name, v)} /><span>{l}</span></label>)}
      </div>
      <p className="field-error">{error}</p></div>
  );
}

export default function FindSchemes() {
  const { profile, setProfile, reset, saveToServer } = useProfile();
  const toast = useToast(); const nav = useNavigate(); const [params] = useSearchParams();
  const [step, setStep] = useState(() => (params.get('edit') && profile.objectives.length ? 2 : 1));
  const [errors, setErrors] = useState({});
  const [live, setLive] = useState({ count: 0, value: 0, confidence: 0, distribution: [] });
  const [matches, setMatches] = useState({ loading: false, error: '', items: [], total: 0 });
  const seq = useRef(0);

  const update = useCallback((k, v) => { setProfile({ ...profile, [k]: v }); setErrors((e) => (v !== '' && e[k] ? { ...e, [k]: '' } : e)); }, [profile, setProfile]);
  const toggleObjective = (id) => {
    const has = profile.objectives.includes(id);
    setProfile({ ...profile, objectives: has ? profile.objectives.filter((x) => x !== id) : [...profile.objectives, id] });
    setErrors((e) => ({ ...e, objectives: '' }));
  };

  /* Live summary: recomputed (server side) on every change, debounced */
  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(() => {
      schemeService.match({ profile, page: 1, pageSize: 1 }).then((r) => { if (n === seq.current) setLive(r.summary); }).catch(() => { if (n === seq.current) setLive({ count: 0, value: 0, confidence: 0, distribution: [] }); });
    }, 300);
    return () => clearTimeout(t);
  }, [profile]);

  const validate1 = () => { const ok = profile.objectives.length > 0; setErrors((e) => ({ ...e, objectives: ok ? '' : 'Select at least one assistance objective to continue.' })); return ok; };
  const validate2 = () => {
    const errs = {}; let ok = true;
    Object.keys(REQUIRED).forEach((k) => {
      let bad = String(profile[k] || '').trim() === '';
      if (k === 'age' && !bad) { const a = parseInt(profile.age, 10); bad = Number.isNaN(a) || a < 1 || a > 110; }
      errs[k] = bad ? REQUIRED[k] : ''; if (bad) ok = false;
    });
    setErrors((e) => ({ ...e, ...errs }));
    if (!ok) setTimeout(() => { const f = document.querySelector('.finder .field-error:not(:empty)'); if (f && f.closest('.field')) f.closest('.field').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30);
    return ok;
  };

  const goto = (n) => { setStep(n); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  useEffect(() => {
    if (step !== 3) return;
    setMatches({ loading: true, error: '', items: [], total: 0 });
    schemeService.match({ profile, page: 1, pageSize: 8 }).then((r) => setMatches({ loading: false, error: '', items: r.items, total: r.total })).catch((e) => setMatches({ loading: false, error: errMsg(e), items: [], total: 0 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const finish = () => { saveToServer(profile); nav('/recommendations'); };
  const viewMatches = () => {
    if (!validate1()) { goto(1); return; }
    if (!validate2()) { goto(2); toast('Please complete all demographic fields to view your matches.', 'error'); return; }
    finish();
  };
  const next = () => {
    if (step === 1) { if (validate1()) goto(2); } else if (step === 2) { if (validate2()) goto(3); } else finish();
  };
  const back = () => { if (step === 1) nav('/'); else goto(step - 1); };
  const doReset = () => { reset(); setErrors({}); goto(1); toast('Form reset. Your saved profile was cleared.', 'info'); };
  const exportPdf = async () => {
    if (!profile.objectives.length) { toast('Select at least one objective to export a summary.', 'error'); return; }
    try {
      const r = await schemeService.match({ profile, page: 1, pageSize: 100 });
      download(buildSummaryPdf(profile, r.items, r.total), 'citizenschemes-summary.pdf'); toast('Summary PDF downloaded.', 'success');
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  const steps = [['1. Needs', 1], ['2. Demographics', 2], ['3. Matches', 3]];
  return (
    <main id="main" className="container finder">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span aria-current="page">Find Schemes for Me</span></nav>
      <div className="finder-head">
        <div>
          <span className="badge badge-grey">ENTITLEMENT ENGINE</span>
          <h1>Smart Scheme &amp; Eligibility Finder</h1>
          <p className="lead">Answer a few simple questions to find government benefits, financial subsidies, and welfare schemes tailored to your life situation.</p>
        </div>
        <aside className="card privacy-card"><span className="privacy-ico"><Icon name="lock" size={20} /></span>
          <div><strong>Your data stays yours <span className="badge badge-green">SAFE</span></strong><p className="muted small">Your answers are kept in this browser and used only to calculate matches. If you are logged in they are also saved to your own account profile.</p></div></aside>
      </div>

      <ol className="stepper card" aria-label="Progress">
        {steps.map(([label, n]) => (
          <li key={n} className={`step-pill ${n < step ? 'done' : n === step ? 'active' : ''}`} aria-current={n === step ? 'step' : undefined}><span className="step-dot">{n < step ? <Icon name="check" size={12} /> : n}</span>{label}</li>
        ))}
        <li className="step-of"><i className="dot" /> Step {step} of 3</li>
      </ol>

      <div className="finder-grid">
        <div className="finder-main">
          <section className="card finder-card" aria-labelledby="objTitle" hidden={step === 3}>
            <header className="card-head"><span className="card-head-ico"><Icon name="target" size={18} /></span><div><h2 id="objTitle">Assistance Objectives</h2><p className="muted small">Choose all areas where you are seeking support</p></div><span className="badge badge-grey tag-right">MULTI-SELECT</span></header>
            <div className="objective-grid" role="group" aria-label="Assistance objectives">
              {CATEGORIES.map((c) => { const on = profile.objectives.includes(c.id); return (
                <button key={c.id} type="button" className={`objective${on ? ' selected' : ''}`} role="checkbox" aria-checked={on} onClick={() => toggleObjective(c.id)}>
                  <span className="obj-check"><Icon name="check" size={12} /></span><span className="obj-ico"><Icon name={c.icon} size={22} /></span><strong>{c.objective.label}</strong><small>{c.objective.sub}</small></button>); })}
            </div>
            <p className="field-error" role="alert">{errors.objectives}</p>
          </section>

          <section className="card finder-card" aria-labelledby="demoTitle" hidden={step !== 2}>
            <header className="card-head"><span className="card-head-ico"><Icon name="idcard" size={18} /></span><div><h2 id="demoTitle">Demographics &amp; Socio-Economics</h2><p className="muted small">Information used strictly for calculating eligible schemes</p></div></header>
            <form noValidate autoComplete="off" onSubmit={(e) => e.preventDefault()}>
              <div className="form-grid">
                <div className="field"><label htmlFor="age">APPLICANT AGE</label><div className="input-suffix"><input id="age" name="age" type="number" min="1" max="110" inputMode="numeric" placeholder="e.g. 22" value={profile.age} onChange={(e) => update('age', e.target.value)} /><span>Years</span></div><p className="field-error">{errors.age}</p></div>
                <Segmented name="gender" label="GENDER" labelId="lblGender" options={GENDERS} value={profile.gender} onChange={update} error={errors.gender} />
                <Segmented name="area" label="RESIDENTIAL AREA TYPE" labelId="lblArea" options={AREAS} value={profile.area} onChange={update} error={errors.area} />
                <Segmented name="pwd" label="DIFFERENTLY ABLED (PWD)?" labelId="lblPwd" options={[['yes', 'Yes'], ['no', 'No']]} value={profile.pwd} onChange={update} error={errors.pwd} />
                <div className="field"><label htmlFor="state">STATE OF DOMICILE</label><select id="state" name="state" value={profile.state} onChange={(e) => update('state', e.target.value)}><option value="">Select state</option>{STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select><p className="field-error">{errors.state}</p></div>
                <div className="field"><label htmlFor="category">SOCIAL RESERVATION CATEGORY</label><select id="category" name="category" value={profile.category} onChange={(e) => update('category', e.target.value)}><option value="">Select category</option>{SOCIAL_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><p className="field-error">{errors.category}</p></div>
                <div className="field"><label htmlFor="occupation">CURRENT PRIMARY OCCUPATION</label><select id="occupation" name="occupation" value={profile.occupation} onChange={(e) => update('occupation', e.target.value)}><option value="">Select occupation</option>{OCCUPATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><p className="field-error">{errors.occupation}</p></div>
                <div className="field"><label htmlFor="income">GROSS ANNUAL HOUSEHOLD INCOME</label><select id="income" name="income" value={profile.income} onChange={(e) => update('income', e.target.value)}><option value="">Select income bracket</option>{INCOME.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select><p className="field-error">{errors.income}</p></div>
              </div>
            </form>
            <footer className="card-foot"><Icon name="shield" size={14} /><span className="muted small">Self-declaration mode. No document upload required at this stage.</span><Link className="link small" to="/help?info=guidelines">Learn More</Link></footer>
          </section>

          <section className="card finder-card" aria-labelledby="matchTitle" hidden={step !== 3}>
            <header className="card-head"><span className="card-head-ico"><Icon name="badge" size={18} /></span><div><h2 id="matchTitle">Matched Schemes</h2><p className="muted small">{matches.loading ? 'Finding matches…' : matches.total ? `${matches.total} scheme(s) match your objectives and profile` : 'No matches yet'}</p></div></header>
            <div className="match-list">
              {matches.loading && <p className="muted">Loading…</p>}
              {matches.error && <div className="empty-state"><Icon name="alert" size={28} /><h3>Could not load matches</h3><p className="muted">{matches.error}</p></div>}
              {!matches.loading && !matches.error && matches.items.map((r) => (
                <Link key={r.scheme.id} className="match-row" to={`/schemes/${r.scheme.id}`}><span className="match-pct">{r.percent}%</span><span className="match-body"><strong>{r.scheme.name}</strong><small className="muted">{r.scheme.ministry} • {r.scheme.maximumBenefit}</small></span><Icon name="chevR" size={16} /></Link>))}
              {!matches.loading && !matches.error && matches.total > 8 && <p className="muted small">+ {matches.total - 8} more on the full recommendations page.</p>}
              {!matches.loading && !matches.error && !matches.total && (
                <div className="empty-state"><Icon name="search" size={28} /><h3>No schemes matched this profile</h3><p className="muted">Try adding more objectives or changing your details. Matching is rule based (age, state, income, occupation and more).</p><button type="button" className="btn btn-secondary btn-sm" onClick={() => goto(2)}>Modify profile</button></div>)}
            </div>
          </section>

          <div className="finder-actions">
            <button type="button" className="btn btn-secondary" onClick={back}><Icon name="chevL" size={14} />{step === 1 ? ' Home' : ' Back'}</button>
            <button type="button" className="link-btn" onClick={doReset}>Reset Form</button>
            <button type="button" className="btn btn-primary" onClick={next}>{step === 1 ? 'Continue' : step === 2 ? 'Continue to Final Matches' : 'View Matched Schemes'} <Icon name="arrow" size={16} /></button>
          </div>
        </div>

        <aside className="finder-side">
          <div className="card live-card" aria-live="polite">
            <div className="live-top"><span className="badge badge-blue">● LIVE ENGINE</span><span className="badge badge-grey">{live.confidence}% Confidence</span></div>
            <div className="live-count"><strong>{live.count}</strong><span className="kicker">SCHEMES FOUND</span></div>
            <p className="live-value muted">Est. Financial Value:<br /><strong>{live.count ? `Up to ${inr(live.value)} / year` : '—'}</strong></p>
            <ul className="dist-list">
              {live.distribution.length ? live.distribution.slice(0, 6).map(([id, n]) => { const c = categoryById(id) || { tone: 'blue', icon: 'info', label: id }; return (
                <li key={id}><span className={`dist-ico tone-${c.tone}`}><Icon name={c.icon} size={14} /></span><span>{c.label}</span><b>{n}</b></li>); })
                : <li className="muted small dist-empty">Select objectives to see the category-wise distribution.</li>}
            </ul>
            <button type="button" className="btn btn-primary btn-block" onClick={viewMatches}>{live.count ? `View ${live.count} Matched Scheme${live.count === 1 ? '' : 's'}` : 'View Matched Schemes'} <Icon name="arrow" size={16} /></button>
            <button type="button" className="link-btn center" onClick={exportPdf}>Export PDF Summary</button>
            <p className="muted small live-note">Indicative estimate based on the top three matched schemes.</p>
          </div>
          <div className="card help-mini"><span className="help-mini-ico"><Icon name="headset" size={18} /></span><div><span className="kicker">NATIONAL TOLL-FREE HELP</span><a href="tel:18001100022"><strong>1800-11-0022</strong></a> <span className="muted small">(24x7)</span></div></div>
        </aside>
      </div>

      <section className="faq-section" aria-labelledby="faqTitle">
        <div className="section-head"><h2 id="faqTitle">Frequently Asked Questions</h2><span className="muted small">Common queries answered</span></div>
        <div className="faq-grid">{FAQ.map(([q, a]) => <article className="card faq-mini" key={q}><Icon name="help" size={16} /><div><h3>{q}</h3><p className="muted">{a}</p></div></article>)}</div>
      </section>
    </main>
  );
}
