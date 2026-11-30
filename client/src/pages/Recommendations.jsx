import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Pagination from '../components/Pagination.jsx';
import Skeletons from '../components/Skeletons.jsx';
import SchemeCard from '../components/SchemeCard.jsx';
import CompareBar from '../components/CompareBar.jsx';
import { useProfile } from '../context/ProfileContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { schemeService } from '../services/index.js';
import { errMsg } from '../services/api.js';
import { BENEFIT_TYPES, METHODS, categoryLabel, describeProfile, isProfileComplete } from '../data/constants.js';
import { debounceFn, download } from '../utils/format.js';
import { buildSummaryPdf } from '../utils/schemePdf.js';

const PER_PAGE = 8;
const freshState = () => ({ sort: 'percent', juris: [], benefit: [], method: [], tagsOff: [], q: '', page: 1 });

export default function Recommendations() {
  const { profile } = useProfile(); const toast = useToast();
  const complete = isProfileComplete(profile);
  const [f, setF] = useState(freshState);
  const [qInput, setQInput] = useState('');
  const [data, setData] = useState({ loading: true, error: '', items: [], total: 0, pages: 1, facets: null, summary: null });
  const [top, setTop] = useState([]);
  const seq = useRef(0);
  const listTop = useRef(null);

  const setQ = useMemo(() => debounceFn((v) => setF((s) => ({ ...s, q: v, page: 1 })), 200), []);
  const patch = (p) => setF((s) => ({ ...s, ...p, page: 1 }));
  const toggleIn = (key, val) => setF((s) => ({ ...s, page: 1, [key]: s[key].includes(val) ? s[key].filter((x) => x !== val) : [...s[key], val] }));

  /* Effective request: removing an objective tag drops it from the objectives; removing "state" shows Central only; removing "occ" ignores the occupation rule */
  const request = useMemo(() => {
    const offCats = f.tagsOff.filter((k) => k.startsWith('cat:')).map((k) => k.slice(4));
    const objectives = profile.objectives.filter((c) => !offCats.includes(c));
    const prof = { ...profile, objectives, occupation: f.tagsOff.includes('occ') ? '' : profile.occupation };
    let jurisdiction = '';
    const j = f.juris.slice();
    if (f.tagsOff.includes('state')) { if (j.length && !j.includes('Central')) jurisdiction = 'none'; else jurisdiction = 'Central'; }
    else if (j.length === 1) jurisdiction = j[0];
    const empty = (offCats.length > 0 && objectives.length === 0) || jurisdiction === 'none';
    return { empty, body: { profile: prof, filters: { q: f.q, jurisdiction, benefitTypes: f.benefit, methods: f.method }, sort: f.sort === 'amount' ? 'benefit' : 'match', page: f.page, pageSize: PER_PAGE } };
  }, [f, profile]);

  useEffect(() => {
    if (!complete) return;
    if (request.empty) { setData((d) => ({ ...d, loading: false, error: '', items: [], total: 0, pages: 1 })); return; }
    const n = ++seq.current;
    setData((d) => ({ ...d, loading: true, error: '' }));
    schemeService.match(request.body).then((r) => { if (n === seq.current) setData({ loading: false, error: '', items: r.items, total: r.total, pages: r.pages, facets: r.facets, summary: r.summary }); })
      .catch((e) => { if (n === seq.current) setData((d) => ({ ...d, loading: false, error: errMsg(e), items: [] })); });
  }, [request, complete]);

  useEffect(() => { if (complete) schemeService.match({ profile, page: 1, pageSize: 3 }).then((r) => setTop(r.items.map((i) => i.scheme.name))).catch(() => {}); }, [complete, profile]);

  const changePage = useCallback((p) => { setF((s) => ({ ...s, page: p })); if (listTop.current) listTop.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, []);
  const resetAll = () => { setF(freshState()); setQInput(''); };

  if (!complete) {
    return (
      <main id="main" className="container recs">
        <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/find-schemes">Find Schemes for Me</Link><span>/</span><span aria-current="page">Matched Recommendations</span></nav>
        <div className="card empty-state big"><Icon name="target" size={36} /><h2>No eligibility assessment found</h2><p className="muted">Complete the short eligibility wizard to see schemes matched to your profile.</p><Link className="btn btn-primary" to="/find-schemes">Start the Eligibility Wizard <Icon name="arrow" size={16} /></Link></div>
      </main>
    );
  }

  const d = describeProfile(profile);
  const totalAll = data.summary ? data.summary.count : null;
  const wa = `I found ${totalAll == null ? '' : totalAll + ' '}government schemes matching my profile on CitizenSchemes: ${top.join('; ')}.`;
  const facets = data.facets || { jurisdictions: {}, benefitTypes: {}, methods: {} };
  const tags = [...profile.objectives.map((id) => ['cat:' + id, categoryLabel(id)]), ['state', profile.state], ['occ', d.occupation]];
  const start = (f.page - 1) * PER_PAGE;
  const exportPdf = async () => {
    try { const r = await schemeService.match({ ...request.body, page: 1, pageSize: 100 }); download(buildSummaryPdf(profile, r.items, r.total), 'citizenschemes-summary.pdf'); toast('Scheme summary PDF downloaded.', 'success'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  const opt = (group, key, label, n) => (
    <label className="check filter-opt" key={key}><input type="checkbox" checked={f[group].includes(key)} onChange={() => toggleIn(group, key)} /> <span>{label}</span><em>{n || 0}</em></label>
  );

  return (
    <main id="main" className="container recs">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/find-schemes">Find Schemes for Me</Link><span>/</span><span aria-current="page">Matched Recommendations</span></nav>

      <section className="card recs-hero">
        <span className="recs-hero-ico"><Icon name="idcard" size={26} /></span>
        <div className="recs-hero-body">
          <div><span className="badge badge-blue">● ENTITLEMENT ENGINE</span> <span className="muted small">• Personalized Assessment</span></div>
          <h1>{totalAll == null ? 'Loading your matches…' : `We found ${totalAll} Scheme${totalAll === 1 ? '' : 's'} matching your profile`}</h1>
          <div className="chip-row">{[['user', d.gender + ', ' + d.age], ['pin', d.state], ['grad', d.occupation], ['rupee', 'Annual Income ' + d.income]].map(([ic, t]) => <span className="chip" key={ic}><Icon name={ic} size={13} /> {t}</span>)}</div>
        </div>
        <div className="recs-hero-actions">
          <Link className="btn btn-secondary btn-sm" to="/find-schemes?edit=1"><Icon name="refresh" size={14} /> Modify Profile</Link>
          <a className="btn btn-secondary btn-sm" href={'https://api.whatsapp.com/send?text=' + encodeURIComponent(wa)} target="_blank" rel="noopener noreferrer"><Icon name="message" size={14} /> WhatsApp Summary</a>
        </div>
      </section>

      <div className="recs-grid">
        <aside className="card filters" aria-label="Filters">
          <div className="filters-head"><h2><Icon name="filter" size={16} /> Refine Results</h2><button type="button" className="link-btn" onClick={() => { resetAll(); toast('Filters reset.', 'info'); }}>Reset All</button></div>
          <div className="filter-group"><h3>ACTIVE TAGS</h3><div className="tag-list">{tags.map(([k, l]) => { const off = f.tagsOff.includes(k); return (
            <span key={k} className={`tag-chip${off ? ' off' : ''}`}>{l}<button type="button" aria-label={`${off ? 'Restore' : 'Remove'} filter ${l}`} onClick={() => toggleIn('tagsOff', k)}><Icon name={off ? 'plus' : 'x'} size={12} /></button></span>); })}</div></div>
          <div className="filter-group"><h3>SORT BY</h3>
            <div className="segmented seg-sm" role="radiogroup" aria-label="Sort by">
              {[['percent', 'Match %'], ['amount', 'Amount'], ['deadline', 'Deadline']].map(([v, l]) => <label key={v}><input type="radio" name="sort" value={v} checked={f.sort === v} onChange={() => patch({ sort: v })} /><span>{l}</span></label>)}</div>
            <p className="muted small" style={{ marginTop: 6 }}>The dataset has no deadlines, so “Deadline” keeps the best-match order.</p></div>
          <div className="filter-group"><h3>SCHEME JURISDICTION</h3><div>{opt('juris', 'Central', 'Central Government', facets.jurisdictions.Central)}{opt('juris', 'State', (profile.state || 'State') + ' State Government', facets.jurisdictions.State)}</div></div>
          <div className="filter-group"><h3>BENEFIT MODALITY</h3><div>{Object.entries(BENEFIT_TYPES).map(([k, l]) => opt('benefit', k, k === 'loan' ? 'Subsidized Loan / Credit' : l, facets.benefitTypes[k]))}</div></div>
          <div className="filter-group"><h3>SUBMISSION METHOD</h3><div>{Object.entries(METHODS).map(([k, l]) => opt('method', k, l, facets.methods[k]))}</div></div>
          <div className="assist-mini"><Icon name="headset" size={16} /><div><strong>Need Assistance?</strong><span className="muted small">Toll-free helpline:</span><a href="tel:18001100022">1800-11-0022</a></div></div>
        </aside>

        <section className="recs-list" aria-live="polite" ref={listTop}>
          <div className="recs-toolbar">
            <label className="search-mini"><Icon name="search" size={16} /><input type="search" placeholder="Search within your matches…" aria-label="Search within matches" value={qInput} onChange={(e) => { setQInput(e.target.value); setQ(e.target.value); }} /></label>
            <span className="muted small">{data.loading ? 'Loading…' : data.total ? `Showing ${start + 1} – ${start + data.items.length} of ${data.total} matching schemes` : 'No schemes to show'}</span>
          </div>
          <div>
            {data.loading && <Skeletons n={3} />}
            {!data.loading && data.error && <div className="card empty-state big"><Icon name="alert" size={32} /><h3>Could not load your matches</h3><p className="muted">{data.error}</p><button type="button" className="btn btn-secondary btn-sm" onClick={() => setF((s) => ({ ...s }))}>Try again</button></div>}
            {!data.loading && !data.error && data.items.map((r) => <SchemeCard key={r.scheme.id} variant="list" scheme={r.scheme} percent={r.percent} />)}
            {!data.loading && !data.error && !data.items.length && <div className="card empty-state big"><Icon name="search" size={32} /><h3>No schemes match these filters</h3><p className="muted">Try clearing a filter or searching with different words.</p><button type="button" className="btn btn-secondary btn-sm" onClick={resetAll}>Reset all filters</button></div>}
          </div>
          <div className="list-foot card">
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportPdf}><Icon name="download" size={14} /> Download Scheme Summary PDF</button>
            <nav className="pagination" aria-label="Pagination"><Pagination page={f.page} pages={data.pages} onChange={changePage} /></nav>
          </div>
        </section>
      </div>
      <CompareBar profile={profile} />
    </main>
  );
}
