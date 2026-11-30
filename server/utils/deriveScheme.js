'use strict';
/* deriveScheme.js — turns one raw dataset row into a Scheme document.
   The dataset has NO structured eligibility fields, so age / income / gender / occupation / caste / PwD / area rules
   are DERIVED from the free text with conservative regexes. Ambiguous patterns leave the rule open, so schemes are
   never hidden by a wrong guess. Port of the rules validated in the static prototype (tools/build_data.py). */

const KEY = 'State / Category / Scheme';

const clean = (s) => String(s == null ? '' : s).replace(/[\ufeff\u00a0\u2028\u2029]/g, ' ').replace(/""/g, '"').replace(/\s+/g, ' ').trim();
const cleanName = (s) => { const c = clean(s); const t = c.replace(/^[\s"']+|[\s"']+$/g, ''); return t || c; };
const sentences = (t) => t.split(/(?<=[.!?])\s+(?=[A-Z0-9“"(₹•\-])/).map((x) => x.trim()).filter(Boolean);
const slugify = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const count = (rx, s) => (s.match(new RegExp(rx.source, rx.flags.replace('g', '') + 'g')) || []).length;
const all = (rx, s) => [...s.matchAll(new RegExp(rx.source, rx.flags.replace('g', '') + 'g'))];

const CAT_MAP = [
  ['Agriculture,Rural & Environment', 'agriculture'], ['Banking,Financial Services and Insurance', 'business'], ['Business & Entrepreneurship', 'business'],
  ['Education & Learning', 'education'], ['Health & Wellness', 'healthcare'], ['Housing & Shelter', 'housing'], ['Public Safety,Law & Justice', 'civic'],
  ['Science, IT & Communications', 'tech'], ['Skills & Employment', 'skills'], ['Social welfare & Empowerment', 'social'], ['Sports & Culture', 'sports'],
  ['Transport & Infrastructure', 'civic'], ['Travel & Tourism', 'civic'], ['Utility & Sanitation', 'civic'], ['Women and Child', 'women']
];
const SENIOR_RE = /senior citizen|old[- ]age|elderly|vridh|aged 60|60 years (?:or|and) (?:above|more|older)/i;

function deriveCategories(row, name, elig) {
  const s = row.schemeCategory || '';
  const found = [];
  for (const [label, sid] of CAT_MAP) { const pos = s.indexOf(label); if (pos >= 0) found.push([pos, sid]); }
  found.sort((a, b) => a[0] - b[0]);
  const cats = [];
  for (const [, sid] of found) if (!cats.includes(sid)) cats.push(sid);
  const first = sentences(elig).slice(0, 2).join(' ');
  if (SENIOR_RE.test(name) || SENIOR_RE.test(row.tags || '') || SENIOR_RE.test(first)) { if (!cats.includes('senior')) cats.push('senior'); }
  return cats.length ? cats : ['social'];
}

const UT_KEYWORDS = [
  ['Puducherry', ['puducherry', 'pondicherry', 'karaikal', 'mahe', 'yanam']], ['Delhi', ['delhi']], ['Jammu & Kashmir', ['jammu', 'kashmir']], ['Ladakh', ['ladakh']],
  ['Chandigarh', ['chandigarh']], ['Andaman & Nicobar Islands', ['andaman', 'nicobar']], ['Lakshadweep', ['lakshadweep']],
  ['Dadra & Nagar Haveli and Daman & Diu', ['dadra', 'nagar haveli', 'daman', 'diu']]
];
function resolveUnknownState(name, details, elig) {
  const text = (name + ' ' + details + ' ' + elig).toLowerCase();
  let best = null, bestN = 0;
  for (const [canon, kws] of UT_KEYWORDS) {
    const n = kws.reduce((a, k) => a + count(new RegExp('\\b' + k + '\\b'), text), 0);
    if (n > bestN) { best = canon; bestN = n; }
  }
  return best;
}

const SKIP_AGE = /\b(child|children|daughter|girl child|son|sons|boy|boys|ward|infant|newborn|baby|kids?|spouse|husband|wife|parents?|father|mother|dependents?|experience)\b/i;
const AGE_CTX = /\b(age|aged|years old|years of age|year old|old)\b/i;
const R_RANGE = /(\d{1,2})\s*(?:years?|yrs?)?\s*(?:and|to|-|–|—)\s*(\d{1,2})\s*(?:years?|yrs?)/i;
const R_MIN = [
  /(?:minimum|at least|atleast|not less than|above|over|completed|attained|more than|older than|greater than|crossed|min\.?|lower age limit(?: is| of)?)\s*(?:the\s*)?(?:age\s*(?:of)?\s*)?(\d{1,2})\s*(?:\+|years?|yrs?)/i,
  /(\d{1,2})\s*(?:years?|yrs?)\s*(?:and|or)\s*(?:above|older|more|over|plus)/i,
  /(\d{1,2})\s*\+\s*(?:years?|yrs?)?/i
];
const R_MAX = [
  /(?:maximum|not (?:more|older|exceed\w*|above)(?: than)?|below|under|less than|up to|upto|not beyond|not exceeding|max\.?|younger than|upper age limit(?: is| of)?|age limit(?: is| of)?)\s*(?:the\s*)?(?:age\s*(?:of)?\s*)?(\d{1,2})\s*(?:years?|yrs?)/i,
  /(\d{1,2})\s*(?:years?|yrs?)\s*(?:and|or)\s*(?:below|younger|less|under)/i
];

function deriveAge(name, tags, elig) {
  const mins = [], maxs = [];
  for (const s of sentences(elig)) {
    if (!AGE_CTX.test(s) || SKIP_AGE.test(s)) continue;
    for (const m of all(R_RANGE, s)) { const a = +m[1], b = +m[2]; if (a >= 0 && a < b && b <= 110) { mins.push(a); maxs.push(b); } }
    for (const rx of R_MIN) for (const m of all(rx, s)) { const v = +m[1]; if (v >= 5 && v <= 100) mins.push(v); }
    for (const rx of R_MAX) for (const m of all(rx, s)) { const v = +m[1]; if (v >= 5 && v <= 110) maxs.push(v); }
  }
  let lo = mins.length ? Math.min(...mins) : null;
  let hi = maxs.length ? Math.max(...maxs) : null;
  if (lo === null && hi === null && (SENIOR_RE.test(name) || /senior citizen|old age/i.test(tags))) lo = 60;
  if (lo !== null && hi !== null && lo > hi) { lo = null; hi = null; }
  return [lo !== null ? lo : 0, hi !== null ? hi : 120];
}

const AMT = /(?:rs\.?|₹|inr)\s*([\d,]+(?:\.\d+)?)\s*(lakh|lac|lakhs|lacs|crore|crores)?/i;
const AMT_UNIT = /([\d.]+)\s*(lakh|lac|lakhs|lacs|crore|crores)\b/i;
const LIMIT_WORDS = /not (?:exceed|more than|be more than|above|beyond)|does not exceed|should not exceed|less than|below|up to|upto|within|maximum|\bmax\b|limit|ceiling|under|lower than|not exceeding|at or below|should be less/i;
const MONTHLY = /per month|monthly|p\.m|per mensem|a month/i;

function toRupees(num, unit) {
  const c = String(num).replace(/,/g, '');
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(c)) return null;
  let v = parseFloat(c);
  const u = (unit || '').toLowerCase();
  if (u.startsWith('lakh') || u.startsWith('lac')) v *= 1e5; else if (u.startsWith('crore')) v *= 1e7;
  return v;
}

function deriveIncome(elig) {
  const vals = [];
  for (const s of sentences(elig)) {
    if (!/income/i.test(s) || !LIMIT_WORDS.test(s)) continue;
    if (/income tax|income-tax|taxpayer/i.test(s) && !/family|household|annual/i.test(s)) continue;
    const found = all(AMT, s).map((m) => toRupees(m[1], m[2])).concat(all(AMT_UNIT, s).map((m) => toRupees(m[1], m[2])));
    const monthly = MONTHLY.test(s);
    for (let v of found) {
      if (v === null) continue;
      if (monthly) v *= 12;
      if (v >= 6000 && v <= 5e7) vals.push(v);
    }
  }
  return vals.length ? Math.trunc(Math.max(...vals)) : null;
}

const FEMALE_IND_NAME = /women|woman|mahila|beti|ladli|ladki|kanya|girl|widow|mother|matru|maternity|pregnan|lactating|bride|daughter|lakshmi bai|stree|nari/i;
const FEMALE_IND_TAG = /women|woman|girl|widow|female|mother|pregnan|lactating/i;
const FEMALE_TXT = /woman|women|female|girl|widow|mother|lady|\bshe\b|\bher\b/i;
const MALE_TXT = /\b(men|male|man|boys?|husband|gents?|both)\b|\bor\s+transgender/i;
function deriveGenders(name, tags, elig) {
  if (/transgender|third gender/i.test(name + ' ' + tags)) return ['other'];
  if ((FEMALE_IND_NAME.test(name) || FEMALE_IND_TAG.test(tags)) && FEMALE_TXT.test(elig) && !MALE_TXT.test(elig)) return ['female'];
  return ['all'];
}

const DIS_NAME = /disab|divyang|handicap|blind|\bdeaf\b|visually|specially.abled|\bpwd\b|differently.abled|physically challenged|orthopaedic/i;
const DIS_FIRST = /(?:should|must|has to|shall)\s+(?:be|have|possess|suffer)[^.]{0,90}(?:disab|divyang|blind|deaf|handicap|impair|physically challenged)/i;
const derivePwd = (name, tags, elig) => DIS_NAME.test(name) || DIS_FIRST.test(sentences(elig).slice(0, 2).join(' '));

const OCC = {
  farmer: /farmer|kisan|agricultur\w* (?:worker|labour)|cultivator|fisher(?:man|men|folk)|dairy|livestock|horticultur|sericultur|beekeep|poultry|shepherd|pashu/i,
  student: /\bstudents?\b|scholarship|scholar\b|fellowship|pursuing|studying|enrolled in|\bpupil|research scholar/i,
  'self-employed': /entrepreneur|msme|enterprise|start-?up|artisan|weaver|handicraft|trader|shopkeeper|street vendor|self[- ]employ|business/i,
  laborer: /labou?rer|workers?\b|construction|building (?:and other )?workers?|unorgani[sz]ed|rickshaw|domestic|beedi|handloom|gig\b|porter/i,
  retired: /senior citizen|pensioner|retired|old[- ]age|elderly/i,
  unemployed: /unemployed|job[- ]?seeker|jobless|unemployment (?:allowance|assistance)/i,
  homemaker: /homemaker|housewife|home maker/i
};
function deriveOccupations(name, tags, elig) {
  const strongTxt = name + ' ' + sentences(elig).slice(0, 1).join(' ');
  const strong = [], weak = [];
  for (const [occ, rx] of Object.entries(OCC)) {
    if (rx.test(strongTxt)) strong.push(occ);
    else if (rx.test(tags + ' ' + elig.slice(0, 600))) weak.push(occ);
  }
  return [strong, weak];
}

const CASTE = {
  sc: /scheduled castes?|\bsc\b|dalit|harijan/i, st: /scheduled tribes?|\bst\b|tribal|adivasi/i,
  obc: /\bobc\b|other backward|backward class|\bmbc\b|denotified|nomadic/i, ews: /economically weaker/i, general: /general category|unreserved/i
};
const CASTE_CUE = /belong|member|from|categor|communit|caste|tribe|class/i;
function deriveCastes(name, elig) {
  const txt = name + ' ' + sentences(elig).slice(0, 2).join(' ');
  if (/minorit|all categories|irrespective of (?:caste|category)|any category/i.test(txt)) return ['all'];
  if (!CASTE_CUE.test(txt)) return ['all'];
  const found = Object.keys(CASTE).filter((k) => CASTE[k].test(txt));
  return found.length ? found : ['all'];
}
function deriveAreas(name, elig) {
  const first = sentences(elig).slice(0, 2).join(' ') + ' ' + name;
  const rural = /rural (?:area|resident|household|woman|women)|resident of (?:a )?(?:village|rural)|village(?:s)? only/i.test(first);
  const urban = /urban (?:area|resident|local bod|slum|poor)|resident of (?:an )?urban|municipal/i.test(first);
  if (rural && !urban) return ['rural', 'semi-urban'];
  if (urban && !rural) return ['urban', 'semi-urban'];
  return ['all'];
}

function inrFmt(v) {
  const s = String(Math.round(v));
  if (s.length <= 3) return s;
  let head = s.slice(0, -3); const tail = s.slice(-3); const parts = [];
  while (head.length > 2) { parts.unshift(head.slice(-2)); head = head.slice(0, -2); }
  if (head) parts.unshift(head);
  return parts.concat([tail]).join(',');
}
function deriveBenefitAmount(benefits) {
  let best = null, bestSent = '';
  for (const s of sentences(benefits)) {
    for (const m of all(AMT, s).concat(all(AMT_UNIT, s))) {
      const v = toRupees(m[1], m[2]);
      if (v === null || v < 100 || v > 1e7) continue;
      if (best === null || v > best) { best = v; bestSent = s; }
    }
  }
  if (best === null) return [0, 'As per scheme guidelines'];
  let per = '', value = best;
  if (MONTHLY.test(bestSent)) { per = ' / month'; value = best * 12; } else if (/per (?:year|annum)|annual|yearly|p\.a/i.test(bestSent)) per = ' / year';
  return [Math.trunc(value), 'Up to ₹' + inrFmt(best) + per];
}

const BEN = {
  loan: /\bloans?\b|\bcredit\b|interest subvention|interest subsidy|margin money|refinanc|\bemi\b/i,
  'fee-waiver': /fee waiver|waiver of (?:tuition )?fees?|fee reimbursement|tuition fees?|exemption (?:from|of) (?:tuition )?fees?|free education|reimburse(?:ment)? of (?:tuition|fees?)|fee concession/i,
  'in-kind': /free (?:laptop|bicycle|cycle|tablet|kit|uniform|books|saree|machine|equipment|tool|sewing|scooty|house|housing|ration|supply)|distribution of|equipment|machinery|tool ?kit|bicycle|laptop|tablet|smartphone|sewing machine|scooter|seeds|saplings|vehicle|wheelchair|hearing aid|tricycle|sanitary/i,
  dbt: /financial assistance|\bcash\b|scholarship|stipend|pension|honorarium|\bgrant\b|allowance|incentive|prize|award|subsidy|reimbursement|\bdbt\b|lump ?sum|one[- ]time|per month|bank account/i
};
function deriveBenefitType(name, tags, benefits) {
  const txt = name + ' ' + tags + ' ' + benefits;
  const c = {}; for (const k of Object.keys(BEN)) c[k] = count(BEN[k], txt);
  if (c.loan >= 2 && c.loan >= c.dbt) return 'loan';
  if (c['fee-waiver'] >= 2 && c['fee-waiver'] >= Math.floor(c.dbt / 2)) return 'fee-waiver';
  if (c['in-kind'] >= 3 && c['in-kind'] > c.dbt) return 'in-kind';
  if (c.dbt === 0) {
    const order = ['loan', 'fee-waiver', 'in-kind']; let best = order[0];
    for (const k of order) if (c[k] > c[best]) best = k;
    return Math.max(...Object.values(c)) ? best : 'dbt';
  }
  return 'dbt';
}

const ON = /official website|online|portal|visit the website|apply online|log ?in|register on|https?:\/\//i;
const OFF = /offline|submit[^.]{0,60}(?:at|to|with) (?:the )?(?:office|block|district|tehsil|department|collector|bdo)|visit (?:the )?(?:nearest|concerned|district|block|office)|\bcsc\b|common service cent|in person|by post|by hand|department office|village secretariat|panchayat/i;
function deriveMethod(app) {
  const on = count(ON, app), off = count(OFF, app);
  return (!app || (off && off > on)) ? 'csc' : 'online';
}
function deriveUrl(app) {
  const m = app.match(/https?:\/\/[^\s)<>\]"']+/);
  return m ? m[0].replace(/[.,;:)]+$/, '') : '';
}
function deriveSteps(app) {
  let parts = app.split(/\bStep\s*\d+\s*(?:\(Optional\))?\s*[:\-.)]\s*/i).map((p) => p.trim()).filter(Boolean);
  if (count(/\bStep\s*\d+/i, app) < 2 || parts.length < 2) return null;
  if (!/^\s*Step\s*\d/i.test(app) && parts.length) parts = parts.slice(1);
  const steps = parts.map((p) => {
    const sents = sentences(p);
    let title = sents.length ? sents[0] : p;
    if (title.length > 110) title = title.slice(0, 107).trimEnd() + '…';
    return { t: title, x: (sents.length > 1 || p.length > 110) ? p : '' };
  });
  return steps.length ? steps : null;
}
function deriveDocs(doc) {
  if (!doc) return null;
  let items = null;
  if (count(/(?:^|\s)\d{1,2}\s*[.)\-]\s*[A-Za-z]/, doc) >= 2) items = doc.split(/(?:^|\s)\d{1,2}\s*[.)\-]\s*(?=[A-Za-z])/);
  else if ((doc.match(/\. /g) || []).length >= 2) items = doc.split(/\.\s+/);
  if (!items) return null;
  items = items.map((i) => i.replace(/\s+/g, ' ').replace(/^[ .;,-]+|[ .;,-]+$/g, '')).filter((i) => i.length >= 3 && i.length <= 170);
  return items.length >= 2 ? items.slice(0, 25) : null;
}

const MIN_RX = /\b((?:Ministry|Department|Directorate|Board|Corporation|Commission|Authority|Mission|Agency|Council|Society) of [A-Z][A-Za-z&\-' ]{3,90}?)(?=[,.;:()]|\s+(?:Govt|Government|in|under|is|has|was|to|for|by|which|that|with|implemented|launched|aims|provides|offers|through|as|at|on|from|vide|of the)\b|$)/;
const SMALL = new Set(['of', 'and', '&', 'for', 'the', 'in']);
function deriveMinistry(details) {
  const m = details.slice(0, 600).match(MIN_RX);
  if (!m) return '';
  const kept = [];
  for (const w of m[1].split(/\s+/)) { if (/^[A-Z]/.test(w) || SMALL.has(w.toLowerCase())) kept.push(w); else break; }
  while (kept.length && SMALL.has(kept[kept.length - 1].toLowerCase())) kept.pop();
  let v = kept.join(' ');
  if (v.endsWith('of Micro')) v += ', Small & Medium Enterprises';
  if (v.length < 8 || v.length > 80 || /De-notified|Scheme|Yojana/.test(v)) return '';
  return v;
}
function shortDesc(details) {
  let out = '';
  for (const s of sentences(details)) { out = (out + ' ' + s).trim(); if (out.length >= 140) break; }
  if (out.length > 260) out = out.slice(0, 257).replace(/\s+\S*$/, '') + '…';
  return out;
}
function tagList(tags) {
  const seen = new Set(), out = [];
  for (const t0 of String(tags || '').split(',')) { const t = clean(t0); if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); } }
  return out;
}

/* Walks the raw array: rows without scheme_name are state / category headings; rows with one are schemes. */
function parseRows(data) {
  let state = null; const rows = [];
  for (const r of data) {
    const t0 = r[KEY] || ''; const indent = t0.length - t0.trimStart().length; const t = t0.trim();
    if (r.scheme_name) rows.push([state, r]); else if (indent === 0) state = t;
  }
  return rows;
}

function deriveScheme(grp, r) {
  const name = cleanName(r.scheme_name);
  let details = clean(r.details);
  const benefits = clean(r.benefits), elig = clean(r.eligibility);
  details = details.replace(/^(?:Objective|Objectives|Overview|Introduction|About the scheme|Description)\s*:?\s+(?=[A-Z"“])/, '');
  const app = clean(r.application), docsTxt = clean(r.documents), tagsRaw = clean(r.tags);
  const level = r.level || (grp === 'Central' ? 'Central' : 'State');
  let state = null;
  if (level !== 'Central') {
    if (grp && !['Unknown', 'Central', ''].includes(grp)) state = grp; else state = resolveUnknownState(name, details, elig);
  }
  const [minAge, maxAge] = deriveAge(name, tagsRaw, elig);
  const [occ, occSoft] = deriveOccupations(name, tagsRaw, elig);
  const [benefitValue, benefitText] = deriveBenefitAmount(benefits);
  const tags = tagList(tagsRaw).slice(0, 6);
  const ministry = deriveMinistry(details);
  const categories = deriveCategories(r, name, elig);
  return {
    slug: r.slug, name, group: level === 'Central' ? 'central' : 'state', level, state,
    sourceCategory: grp || '', sourceSubCategory: clean(r.schemeCategory),
    categories, tags, description: shortDesc(details), ministry,
    details, benefits, eligibility: elig, application: app, documentsText: docsTxt,
    documents: deriveDocs(docsTxt) || [], steps: deriveSteps(app) || [], portalUrl: deriveUrl(app),
    benefitType: deriveBenefitType(name, tagsRaw, benefits), benefitText, benefitValue,
    applicationMethod: deriveMethod(app),
    rules: {
      minAge, maxAge, incomeLimit: deriveIncome(elig), genders: deriveGenders(name, tagsRaw, elig), occupations: occ.length ? occ : ['all'],
      relatedOccupations: occSoft, castes: deriveCastes(name, elig), areas: deriveAreas(name, elig), pwdOnly: derivePwd(name, tagsRaw, elig)
    },
    searchText: [name, ministry, state || '', tags.join(' '), categories.join(' '), details.slice(0, 600)].join(' ').toLowerCase()
  };
}

module.exports = { deriveScheme, parseRows, slugify, clean };
