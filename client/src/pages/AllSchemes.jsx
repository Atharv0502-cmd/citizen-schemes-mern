import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Pagination from '../components/Pagination.jsx';
import Skeletons from '../components/Skeletons.jsx';
import SchemeCard from '../components/SchemeCard.jsx';
import CompareBar from '../components/CompareBar.jsx';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import { useProfile } from '../context/ProfileContext.jsx';
import { schemeService } from '../services/index.js';
import { errMsg } from '../services/api.js';
import { BENEFIT_TYPES, CATEGORIES, STATES, categoryById, isProfileComplete } from '../data/constants.js';
import { debounceFn } from '../utils/format.js';

const PER_PAGE = 12;

export default function AllSchemes() {
  const [params] = useSearchParams();
  const { profile } = useProfile(); const bm = useBookmarks();
  const hasProfile = isProfileComplete(profile);
  const [qInput, setQInput] = useState(params.get('q') || '');
  const [s, setS] = useState(() => ({
    q: params.get('q') || '', category: categoryById(params.get('category')) ? params.get('category') : '', state: STATES.includes(params.get('state')) ? params.get('state') : '',
    jur: '', benefit: '', sort: 'name', saved: !!params.get('bookmarks'), ministry: params.get('ministry') || '', page: 1
  }));
  const [data, setData] = useState({ loading: true, error: '', items: [], total: 0 });
  const [pct, setPct] = useState({});
  const seq = useRef(0);
  const setQ = useMemo(() => debounceFn((v) => setS((x) => ({ ...x, q: v, page: 1 })), 200), []);
  const patch = (p) => setS((x) => ({ ...x, ...p, page: 1 }));

  /* "Saved schemes only" is resolved from the bookmark ids (guest: this browser, logged in: MongoDB) */
  const savedKey = bm.ids.join(',');
  useEffect(() => {
    const n = ++seq.current;
    setData((d) => ({ ...d, loading: true, error: '' }));
    const done = (items, total) => { if (n === seq.current) setData({ loading: false, error: '', items, total }); };
    const fail = (e) => { if (n === seq.current) setData({ loading: false, error: errMsg(e), items: [], total: 0 }); };
    const query = [s.q, s.ministry].filter(Boolean).join(' ').trim();
    if (s.saved) {
      if (!bm.ids.length) { done([], 0); return; }
      schemeService.bySlugs(bm.ids).then((r) => {
        const q = query.toLowerCase();
        let list = r.items.filter((x) => (!s.category || x.categories.includes(s.category)) && (!s.state || x.eligibleStates.includes('All') || x.eligibleStates.includes(s.state))
          && (!s.jur || x.jurisdiction === s.jur) && (!s.benefit || x.benefitType === s.benefit) && (!q || (x.name + ' ' + x.ministry + ' ' + x.description).toLowerCase().includes(q)));
        list = list.sort(s.sort === 'amount' ? (a, b) => b.maximumBenefitValue - a.maximumBenefitValue : (a, b) => a.name.localeCompare(b.name));
        done(list.slice((s.page - 1) * PER_PAGE, s.page * PER_PAGE).map((x) => ({ scheme: x })), list.length);
      }).catch(fail);
    } else if (s.sort === 'eligibility' && hasProfile) {
      schemeService.match({ profile, filters: { q: query, categories: s.category ? [s.category] : [], states: s.state ? [s.state] : [], jurisdiction: s.jur, benefitTypes: s.benefit ? [s.benefit] : [] }, sort: 'match', page: s.page, pageSize: PER_PAGE })
        .then((r) => { setPct((p) => { const o = { ...p }; r.items.forEach((i) => { o[i.scheme.id] = i.percent; }); return o; }); done(r.items, r.total); }).catch(fail);
    } else {
      schemeService.list({ q: query || undefined, category: s.category || undefined, state: s.state || undefined, includeCentral: s.state ? '1' : undefined, level: s.jur || undefined, benefitType: s.benefit || undefined, sort: s.sort === 'amount' ? 'benefit' : (query ? undefined : 'name'), page: s.page, limit: PER_PAGE })
        .then((r) => done(r.items.map((x) => ({ scheme: x })), r.total)).catch(fail);
    }
  }, [s, savedKey, hasProfile]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Match badges: only when the wizard is complete (one evaluation per visible scheme) */
  useEffect(() => {
    if (!hasProfile) return;
    data.items.forEach(({ scheme }) => {
      if (pct[scheme.id] !== undefined) return;
      schemeService.evaluate(scheme.id, profile).then((r) => setPct((p) => ({ ...p, [scheme.id]: r.result.eligible ? r.result.percent : 0 }))).catch(() => {});
    });
  }, [data.items, hasProfile]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = useCallback(() => { setS({ q: '', category: '', state: '', jur: '', benefit: '', sort: 'name', saved: false, ministry: '', page: 1 }); setQInput(''); }, []);
  const pages = Math.max(1, Math.ceil(data.total / PER_PAGE));
  const label = data.loading ? 'Loading…' : data.total ? `${data.total.toLocaleString('en-IN')} scheme${data.total === 1 ? '' : 's'} found` : 'No schemes found';

  return (
    <main id="main" className="container directory">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span aria-current="page">All Schemes</span></nav>
      <div className="page-head"><div><h1>All Schemes</h1><p className="lead">Search and filter the directory of Central and State welfare schemes.</p></div></div>

      <form className="card dir-filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="search-mini wide"><Icon name="search" size={16} /><input type="search" placeholder="Search by scheme name, ministry or keyword…" aria-label="Search schemes" value={qInput} onChange={(e) => { setQInput(e.target.value); setQ(e.target.value); }} /></label>
        <div className="dir-selects">
          <label>Category<select value={s.category} onChange={(e) => patch({ category: e.target.value })}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <label>State<select value={s.state} onChange={(e) => patch({ state: e.target.value })}><option value="">All India</option>{STATES.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <label>Jurisdiction<select value={s.jur} onChange={(e) => patch({ jur: e.target.value })}><option value="">Central &amp; State</option><option value="Central">Central only</option><option value="State">State only</option></select></label>
          <label>Benefit type<select value={s.benefit} onChange={(e) => patch({ benefit: e.target.value })}><option value="">All benefit types</option>{Object.entries(BENEFIT_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Sort by<select value={s.sort} onChange={(e) => patch({ sort: e.target.value })}><option value="name">Name (A–Z)</option><option value="amount">Amount (high to low)</option><option value="eligibility" disabled={!hasProfile}>{hasProfile ? 'Eligibility (high to low)' : 'Eligibility (complete the wizard first)'}</option></select></label>
        </div>
        <div className="dir-row">
          <label className="check"><input type="checkbox" checked={s.saved} onChange={(e) => patch({ saved: e.target.checked })} /> Saved schemes only</label>
          <span className="muted small">{label}</span>
          <button type="button" className="link-btn" onClick={reset}>Reset filters</button>
        </div>
        {s.ministry && <p className="muted small">Showing schemes from: <strong>{s.ministry}</strong> <button type="button" className="link-btn" onClick={() => patch({ ministry: '' })}>Clear</button></p>}
      </form>

      <div className="grid-cards" aria-live="polite">
        {data.loading && <Skeletons n={6} />}
        {!data.loading && data.error && <div className="card empty-state big wide-empty"><Icon name="alert" size={32} /><h3>Could not load schemes</h3><p className="muted">{data.error}</p><button type="button" className="btn btn-secondary btn-sm" onClick={() => setS((x) => ({ ...x }))}>Try again</button></div>}
        {!data.loading && !data.error && data.items.map(({ scheme }) => <SchemeCard key={scheme.id} scheme={scheme} percent={hasProfile ? pct[scheme.id] : undefined} />)}
        {!data.loading && !data.error && !data.items.length && (
          <div className="card empty-state big wide-empty"><Icon name={s.saved ? 'bookmark' : 'search'} size={32} /><h3>{s.saved ? 'No saved schemes yet' : 'No schemes match your search'}</h3><p className="muted">{s.saved ? 'Use the bookmark icon on any scheme to save it here.' : 'Try different keywords or clear some filters.'}</p><button type="button" className="btn btn-secondary btn-sm" onClick={reset}>Reset filters</button></div>)}
      </div>
      <nav className="pagination center-pager" aria-label="Pagination"><Pagination page={s.page} pages={pages} onChange={(p) => { setS((x) => ({ ...x, page: p })); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /></nav>
      <CompareBar profile={profile} />
    </main>
  );
}
