'use strict';
const Scheme = require('../models/Scheme');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const svc = require('../services/schemeService');
const el = require('../utils/eligibility');

const int = (v, d, min, max) => { const n = parseInt(v, 10); return Number.isNaN(n) ? d : Math.min(max, Math.max(min, n)); };
const emptyProfile = () => ({ objectives: [], age: '', gender: '', area: '', state: '', pwd: '', category: '', occupation: '', income: '' });
const normProfile = (p) => Object.assign(emptyProfile(), p && typeof p === 'object' ? p : {});

function facets(list) {
  const c = {}, t = {}, m = {}, j = { Central: 0, State: 0 };
  for (const s of list) { s.categories.forEach((x) => { c[x] = (c[x] || 0) + 1; }); t[s.benefitType] = (t[s.benefitType] || 0) + 1; m[s.applicationMethod] = (m[s.applicationMethod] || 0) + 1; j[s.jurisdiction]++; }
  return { categories: c, benefitTypes: t, methods: m, jurisdictions: j };
}
const paginate = (arr, page, size) => ({ total: arr.length, page, pageSize: size, pages: Math.max(1, Math.ceil(arr.length / size)), items: arr.slice((page - 1) * size, page * size) });

/* GET /api/schemes?q&category&state&level&benefitType&method&sort&page&limit  — browse + search */
exports.list = asyncHandler(async (req, res) => {
  const all = await svc.getAll();
  const q = String(req.query.q || '').slice(0, 120);
  const page = int(req.query.page, 1, 1, 100000), size = int(req.query.limit, 24, 1, 100);
  let list; const found = svc.search(all, q);
  const filtered = svc.applyFilters(found ? found.map((x) => x.s) : all, { categories: req.query.category, states: req.query.state, includeCentral: req.query.includeCentral === '1', jurisdiction: req.query.level, benefitTypes: req.query.benefitType, methods: req.query.method });
  if (found) { const order = new Map(found.map((x, i) => [x.s.id, i])); list = filtered.sort((a, b) => order.get(a.id) - order.get(b.id)); }
  else list = filtered;
  const sort = req.query.sort || (found ? 'relevance' : 'name');
  if (sort === 'name') list = list.slice().sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'benefit') list = list.slice().sort((a, b) => b.maximumBenefitValue - a.maximumBenefitValue || a.name.localeCompare(b.name));
  const p = paginate(list, page, size);
  res.json({ success: true, ...p, items: p.items.map(svc.pub), facets: facets(filtered) });
});

/* GET /api/schemes/search?q=  — quick suggestions */
exports.suggest = asyncHandler(async (req, res) => {
  const found = svc.search(await svc.getAll(), String(req.query.q || '').slice(0, 120));
  res.json({ success: true, items: (found || []).slice(0, int(req.query.limit, 8, 1, 20)).map((x) => ({ id: x.s.id, name: x.s.name, jurisdiction: x.s.jurisdiction, stateName: x.s.stateName, category: x.s.category })) });
});

exports.meta = asyncHandler(async (req, res) => {
  const all = await svc.getAll();
  const states = [...new Set(all.map((s) => s.stateName).filter(Boolean))].sort();
  res.json({ success: true, total: all.length, sectors: svc.CATEGORIES, states, ...facets(all) });
});

exports.bySlugs = asyncHandler(async (req, res) => {
  const all = await svc.getAll();
  res.json({ success: true, items: req.body.slugs.slice(0, 100).map((s) => all.byId.get(String(s))).filter(Boolean).map(svc.pub) });
});

/* POST /api/schemes/match  { profile, filters, sort, page, pageSize } — eligibility matching with filters + facets */
exports.match = asyncHandler(async (req, res) => {
  const all = await svc.getAll();
  const profile = normProfile(req.body.profile);
  const f = req.body.filters || {};
  const page = int(req.body.page, 1, 1, 100000), size = int(req.body.pageSize, 10, 1, 100);
  let results = all.map((scheme) => Object.assign({ scheme }, el.evaluate(scheme, profile))).filter((r) => r.eligible);
  const summary = el.summarize(results, profile);
  if (f.q) { const found = svc.search(results.map((r) => r.scheme), String(f.q).slice(0, 120)); if (found) { const ids = new Set(found.map((x) => x.s.id)); results = results.filter((r) => ids.has(r.scheme.id)); } }
  const base = results; // facets are computed before the sector/type/method filters so counts stay meaningful
  const keep = new Set(svc.applyFilters(results.map((r) => r.scheme), f).map((s) => s.id));
  results = results.filter((r) => keep.has(r.scheme.id));
  if (f.minPercent) results = results.filter((r) => r.percent >= Number(f.minPercent));
  const sort = req.body.sort || 'match';
  const cmp = {
    match: (a, b) => b.percent - a.percent || b.fit - a.fit || b.scheme.maximumBenefitValue - a.scheme.maximumBenefitValue,
    benefit: (a, b) => b.scheme.maximumBenefitValue - a.scheme.maximumBenefitValue || b.percent - a.percent,
    name: (a, b) => a.scheme.name.localeCompare(b.scheme.name)
  }[sort] || null;
  results.sort(cmp || ((a, b) => b.percent - a.percent));
  const p = paginate(results, page, size);
  res.json({ success: true, ...p, items: p.items.map((r) => ({ scheme: svc.pub(r.scheme), percent: r.percent, fit: r.fit, checks: r.checks })), summary, facets: facets(base.map((r) => r.scheme)) });
});

exports.evaluate = asyncHandler(async (req, res) => {
  const s = (await svc.getAll()).byId.get(String(req.body.slug));
  if (!s) throw new ApiError(404, 'Scheme not found');
  res.json({ success: true, result: el.evaluate(s, normProfile(req.body.profile)) });
});

/* GET /api/schemes/:idOrSlug — full record from MongoDB */
exports.detail = asyncHandler(async (req, res) => {
  const key = String(req.params.idOrSlug);
  const doc = /^[a-f0-9]{24}$/i.test(key) ? await Scheme.findOne({ $or: [{ _id: key }, { slug: key }] }).lean() : await Scheme.findOne({ slug: key }).lean();
  if (!doc) throw new ApiError(404, 'Scheme not found');
  const card = svc.toCard(doc);
  res.json({ success: true, scheme: { ...card, details: doc.details || '', benefits: doc.benefits || '', eligibility: doc.eligibility || '', application: doc.application || '', documents: doc.documents && doc.documents.length ? doc.documents : null, documentsText: doc.documentsText || '', steps: doc.steps && doc.steps.length ? doc.steps : null, url: doc.portalUrl || '' } });
});
