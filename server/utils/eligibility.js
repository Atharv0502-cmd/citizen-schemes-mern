'use strict';
/* Rule-based eligibility engine (server side). A failed hard rule removes a scheme; passed rules produce a match percent.
   Scores: 1 = targeted rule matched, 0.7 = scheme open to all, 0.55 = partial. Missing profile fields are skipped. */
const INCOME = [
  { id: 'b1', label: 'Below ₹1,50,000 / yr', short: '< ₹1.5L', min: 0, max: 150000 },
  { id: 'b2', label: '₹1,50,000 – ₹3,00,000 / yr (Priority Household)', short: '< ₹3L', min: 150000, max: 300000 },
  { id: 'b3', label: '₹3,00,000 – ₹6,00,000 / yr', short: '₹3L – ₹6L', min: 300000, max: 600000 },
  { id: 'b4', label: '₹6,00,000 – ₹10,00,000 / yr', short: '₹6L – ₹10L', min: 600000, max: 1000000 },
  { id: 'b5', label: 'Above ₹10,00,000 / yr', short: '> ₹10L', min: 1000000, max: Infinity }
];
const incomeOf = (id) => INCOME.find((b) => b.id === id) || null;
const has = (v) => String(v == null ? '' : v).trim() !== '';
const FIELDS = ['age', 'gender', 'area', 'state', 'pwd', 'category', 'occupation', 'income'];
const completeness = (p) => {
  if (!p) return 0;
  return ((p.objectives && p.objectives.length ? 1 : 0) + FIELDS.filter((f) => has(p[f])).length) / (FIELDS.length + 1);
};

/* s = scheme card with eligibility fields (see schemeService.toCard) */
function evaluate(s, p) {
  if (p.objectives && p.objectives.length && !s.categories.some((c) => p.objectives.includes(c))) return { eligible: false, percent: 0, fit: 0, checks: [{ key: 'objective', status: 'fail', score: 0 }] };
  const checks = [];
  const add = (key, status, score) => checks.push({ key, status, score });
  const age = parseInt(p.age, 10);
  if (!Number.isNaN(age)) {
    if (age < s.minimumAge || age > s.maximumAge) add('age', 'fail', 0);
    else add('age', 'pass', (s.minimumAge > 0 || s.maximumAge < 120) ? 1 : 0.7);
  }
  const listRule = (key, value, list, allToken) => {
    if (!has(value)) return;
    if (list.includes(allToken)) add(key, 'open', 0.7); else if (list.includes(value)) add(key, 'pass', 1); else add(key, 'fail', 0);
  };
  listRule('gender', p.gender, s.eligibleGenders, 'all');
  listRule('state', p.state, s.eligibleStates, 'All');
  listRule('area', p.area, s.eligibleAreas, 'all');
  if (has(p.occupation)) {
    if (!s.eligibleOccupations.includes('all')) { const ok = s.eligibleOccupations.includes(p.occupation); add('occupation', ok ? 'pass' : 'fail', ok ? 1 : 0); }
    else if (s.relatedOccupations.length) { const ok = s.relatedOccupations.includes(p.occupation); add('occupation', ok ? 'pass' : 'partial', ok ? 0.95 : 0.55); }
    else add('occupation', 'open', 0.7);
  }
  listRule('category', p.category, s.eligibleCategories, 'all');
  if (has(p.pwd)) { if (s.pwdOnly) add('pwd', p.pwd === 'yes' ? 'pass' : 'fail', p.pwd === 'yes' ? 1 : 0); else add('pwd', 'open', 0.7); }
  const br = incomeOf(p.income);
  if (br) {
    if (s.incomeLimit == null) add('income', 'open', 0.7);
    else if (br.max <= s.incomeLimit) add('income', 'pass', 1);
    else if (br.min < s.incomeLimit) add('income', 'partial', 0.55);
    else add('income', 'fail', 0);
  }
  if (checks.some((c) => c.status === 'fail')) return { eligible: false, percent: 0, fit: 0, checks };
  const avg = checks.length ? checks.reduce((a, c) => a + c.score, 0) / checks.length : 0.7;
  return { eligible: true, percent: Math.min(99, Math.round(50 + 50 * avg)), fit: checks.filter((c) => c.status === 'pass').length, checks };
}

function summarize(results, p) {
  const dist = {};
  results.forEach((r) => { dist[r.scheme.category] = (dist[r.scheme.category] || 0) + 1; });
  const top = results.map((r) => r.scheme.maximumBenefitValue).sort((a, b) => b - a).slice(0, 3);
  const avg = results.length ? results.reduce((a, r) => a + r.percent, 0) / results.length : 0;
  return {
    count: results.length, value: top.reduce((a, b) => a + b, 0),
    distribution: Object.entries(dist).sort((a, b) => b[1] - a[1]),
    confidence: results.length ? Math.round(avg * (0.5 + 0.5 * completeness(p))) : 0
  };
}

module.exports = { INCOME, incomeOf, evaluate, summarize, completeness };
