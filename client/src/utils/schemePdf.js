import { buildPdf } from './pdf.js';
import { incomeOf, describeProfile, portalUrl } from '../data/constants.js';
import { schemeService } from '../services/index.js';

/* Downloadable summary PDF of matched schemes (port of the prototype's buildSummaryPdf). items: [{ scheme, percent }] */
export function buildSummaryPdf(profile, items, total = items.length) {
  const d = describeProfile(profile);
  const blocks = [
    { text: 'CitizenSchemes - Scheme Summary', size: 18, bold: true, gap: 6 },
    { text: 'Matches are indicative (rules derived from scheme text) and not an official eligibility decision. Confirm on the official portal.', size: 9, gap: 10 },
    { text: 'Generated on ' + new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), size: 9, gap: 10 },
    { text: 'Applicant profile (self-declared)', size: 12, bold: true },
    { text: `Gender: ${d.gender} | Age: ${d.age} | State: ${d.state} | Area: ${d.area}`, size: 10 },
    { text: `Occupation: ${d.occupation} | Category: ${d.category} | PWD: ${d.pwd}`, size: 10 },
    { text: `Household income bracket: ${incomeOf(profile.income) ? incomeOf(profile.income).label : '-'}`, size: 10, gap: 10 },
    { text: `${total} matching scheme(s)`, size: 12, bold: true, gap: 6 }
  ];
  items.slice(0, 150).forEach((r, i) => {
    const s = r.scheme;
    blocks.push({ text: `${i + 1}. ${s.name} (${r.percent}% match)`, size: 11, bold: true, gap: 1 });
    blocks.push({ text: `${s.ministry} | ${s.jurisdiction}${s.stateName ? ' - ' + s.stateName : ''} | Benefit: ${s.maximumBenefit}`, size: 9, gap: 1 });
    blocks.push({ text: s.description, size: 9, gap: 1 });
    blocks.push({ text: 'Deadline / status: ' + (s.statusLabel || 'Check official portal for dates'), size: 9, gap: 8 });
  });
  if (!items.length) blocks.push({ text: 'No schemes matched this profile.', size: 10 });
  return buildPdf(blocks);
}

export const jurisdictionLabel = (s) => (s.jurisdiction === 'State' ? (s.stateName || 'State') + ' State Govt' : 'Central Govt');

/* Guidelines PDF for one scheme: loads the full record from the API first. */
export async function buildGuidelinesPdf(s) {
  const d = (await schemeService.detail(s.id)).scheme;
  const cut = (t, n = 3500) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' … (see the official portal for the full text)' : t);
  const blocks = [
    { text: s.name, size: 16, bold: true, gap: 4 },
    { text: s.ministry + ' | ' + jurisdictionLabel(s), size: 10, gap: 4 },
    { text: 'Summary generated from the scheme dataset. Always refer to the official guidelines and portal before applying.', size: 9, gap: 10 },
    { text: 'About the scheme', size: 12, bold: true }, { text: cut(d.details), size: 10, gap: 8 },
    { text: 'Benefits', size: 12, bold: true }, { text: cut(d.benefits) || 'See official guidelines.', size: 10, gap: 8 },
    { text: 'Eligibility', size: 12, bold: true }, { text: cut(d.eligibility) || 'See official guidelines.', size: 10, gap: 8 },
    { text: 'Required documents', size: 12, bold: true }
  ];
  if (d.documents) d.documents.forEach((x) => blocks.push({ text: '- ' + x, size: 10, gap: 2 }));
  else blocks.push({ text: cut(d.documentsText) || 'See official guidelines.', size: 10 });
  blocks.push({ text: 'How to apply', size: 12, bold: true });
  if (d.steps) d.steps.forEach((st, i) => blocks.push({ text: (i + 1) + '. ' + (st.x || st.t), size: 10, gap: 2 }));
  else blocks.push({ text: cut(d.application) || 'See official guidelines.', size: 10 });
  blocks.push({ text: 'Official portal: ' + portalUrl(s, d), size: 10, gap: 6 }, { text: 'Helpline: 1800-11-0022', size: 10 });
  return buildPdf(blocks);
}
