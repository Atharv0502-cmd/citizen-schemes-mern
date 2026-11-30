'use strict';
/* Light, in-memory copy of all schemes (a few MB) used for search / filtering / eligibility matching.
   Long text (details, steps, documents) is NOT cached; it is read from MongoDB per scheme. */
const Scheme = require('../models/Scheme');

const TTL_MS = 5 * 60 * 1000;
let cache = null, loadedAt = 0, loading = null;

const CATEGORIES = [
  { id: 'agriculture', label: 'Agriculture' }, { id: 'education', label: 'Education' }, { id: 'healthcare', label: 'Healthcare' },
  { id: 'business', label: 'Business & MSME' }, { id: 'women', label: 'Women & Child' }, { id: 'housing', label: 'Housing' },
  { id: 'senior', label: 'Senior Citizens' }, { id: 'skills', label: 'Skills & Jobs' }, { id: 'social', label: 'Social Welfare' },
  { id: 'sports', label: 'Sports & Culture' }, { id: 'tech', label: 'Science, IT & Digital' }, { id: 'civic', label: 'Transport, Tourism & Utilities' }
];

/* Shape consumed by the React UI (same field names the prototype used). id === slug. */
function toCard(s) {
  const r = s.rules || {};
  const central = s.group === 'central';
  const ministry = s.ministry || (central ? 'Government of India' : s.state ? 'Government of ' + s.state : 'State Government');
  return {
    id: s.slug, _id: String(s._id), name: s.name, jurisdiction: central ? 'Central' : 'State', stateName: s.state || null,
    categories: s.categories, category: s.categories[0], tags: s.tags || [], tag: (s.tags || [])[0] || 'Welfare', description: s.description || '',
    ministry, ministryDerived: !!s.ministry,
    minimumAge: r.minAge || 0, maximumAge: r.maxAge || 120, incomeLimit: r.incomeLimit || null,
    eligibleStates: central ? ['All'] : (s.state ? [s.state] : []),
    eligibleGenders: r.genders && r.genders.length ? r.genders : ['all'], eligibleOccupations: r.occupations && r.occupations.length ? r.occupations : ['all'],
    relatedOccupations: r.relatedOccupations || [], eligibleCategories: r.castes && r.castes.length ? r.castes : ['all'],
    eligibleAreas: r.areas && r.areas.length ? r.areas : ['all'], pwdOnly: !!r.pwdOnly,
    benefitType: s.benefitType, maximumBenefit: s.benefitText, maximumBenefitValue: s.benefitValue || 0, applicationMethod: s.applicationMethod,
    applicationDeadline: null, applicationStatus: 'Check portal', statusLabel: 'Check official portal for dates', statusNote: ''
  };
}

async function load() {
  const docs = await Scheme.find({}).select('+searchText slug name group state categories tags description ministry rules benefitType benefitText benefitValue applicationMethod').lean();
  cache = docs.map((d) => { const c = toCard(d); c._hay = (d.searchText || '') + ' ' + c.description.toLowerCase(); c._name = d.name.toLowerCase(); return c; });
  cache.byId = new Map(cache.map((c) => [c.id, c]));
  loadedAt = Date.now();
  return cache;
}
async function getAll() {
  if (cache && Date.now() - loadedAt < TTL_MS) return cache;
  if (!loading) loading = load().finally(() => { loading = null; });
  return loading;
}
const invalidate = () => { cache = null; loadedAt = 0; };

const ALIAS = { pm: ['pradhan mantri'], cm: ['chief minister', 'mukhyamantri', 'mukhya mantri'], mgnrega: ['mahatma gandhi national rural employment'], dbt: ['direct benefit'] };
/* Relevance search. If any scheme contains EVERY word only those are returned, else those matching at least half the words.
   Words of 3 letters or fewer must match as whole words ("pm" must not match "development"). */
function search(list, q) {
  const words = String(q).toLowerCase().split(/[^a-z0-9ऀ-ॿ]+/).filter((w) => w.length > 1 || /^\d$/.test(w));
  if (!words.length) return null;
  const mk = (w) => (w.length <= 3 ? { w, rx: new RegExp('(^|[^a-z0-9])' + w + '([^a-z0-9]|$)') } : { w });
  const hit = (m, text) => (m.rx ? m.rx.test(text) : text.includes(m.w));
  const tests = words.map((w) => [mk(w)].concat((ALIAS[w] || []).map(mk)));
  const scored = [];
  for (const s of list) {
    let hits = 0, score = 0;
    for (const alts of tests) if (alts.some((m) => hit(m, s._hay))) { hits++; score += alts.some((m) => hit(m, s._name)) ? 3 : 1; }
    if (hits) scored.push({ s, hits, score });
  }
  const full = scored.filter((x) => x.hits === words.length);
  const need = Math.max(1, Math.ceil(words.length / 2));
  return (full.length ? full : scored.filter((x) => x.hits >= need)).sort((a, b) => b.hits - a.hits || b.score - a.score || a.s.name.localeCompare(b.s.name));
}

/* strips internal fields before sending */
const pub = (c) => { const { _hay, _name, ...rest } = c; return rest; };

function applyFilters(list, f = {}) {
  const arr = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []).filter(Boolean);
  const cats = arr(f.categories || f.category), types = arr(f.benefitTypes || f.benefitType), methods = arr(f.methods || f.method), states = arr(f.states || f.state);
  return list.filter((s) => (!cats.length || s.categories.some((c) => cats.includes(c)))
    && (!types.length || types.includes(s.benefitType)) && (!methods.length || methods.includes(s.applicationMethod))
    && (!f.jurisdiction || f.jurisdiction === 'all' || s.jurisdiction.toLowerCase() === String(f.jurisdiction).toLowerCase())
    && (!states.length || states.includes(s.stateName) || (f.includeCentral && s.jurisdiction === 'Central')));
}

module.exports = { CATEGORIES, toCard, getAll, invalidate, search, pub, applyFilters };
