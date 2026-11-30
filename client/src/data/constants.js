import { inr } from '../utils/format.js';

export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman & Nicobar Islands', 'Chandigarh', 'Dadra & Nagar Haveli and Daman & Diu', 'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];

/* Sector categories. ids match the backend; `objective` labels feed the finder wizard cards. */
export const CATEGORIES = [
  { id: 'agriculture', label: 'Agriculture', icon: 'sprout', tone: 'green', objective: { label: 'Farming & Agriculture', sub: 'Kisan credit, tools' } },
  { id: 'education', label: 'Education', icon: 'grad', tone: 'blue', objective: { label: 'Education & Grants', sub: 'Scholarships & loans' } },
  { id: 'healthcare', label: 'Healthcare', icon: 'medical', tone: 'red', objective: { label: 'Healthcare', sub: 'Ayushman, insurance' } },
  { id: 'business', label: 'Business & MSME', icon: 'store', tone: 'purple', objective: { label: 'Small Business', sub: 'Credit, subsidy & finance' } },
  { id: 'women', label: 'Women & Child', icon: 'users', tone: 'orange', objective: { label: 'Women & Child', sub: 'Maternity, girl child' } },
  { id: 'housing', label: 'Housing', icon: 'home', tone: 'indigo', objective: { label: 'Affordable Housing', sub: 'PMAY interest subsidy' } },
  { id: 'senior', label: 'Senior Citizens', icon: 'senior', tone: 'blue', objective: { label: 'Pensions & Senior Citizens', sub: 'Social security funds' } },
  { id: 'skills', label: 'Skills & Jobs', icon: 'briefcase', tone: 'red', objective: { label: 'Skill Development', sub: 'Training & stipends' } },
  { id: 'social', label: 'Social Welfare', icon: 'heart', tone: 'purple', objective: { label: 'Social Welfare & Empowerment', sub: 'Relief, welfare, inclusion' } },
  { id: 'sports', label: 'Sports & Culture', icon: 'star', tone: 'orange', objective: { label: 'Sports & Culture', sub: 'Awards, training, arts' } },
  { id: 'tech', label: 'Science, IT & Digital', icon: 'laptop', tone: 'indigo', objective: { label: 'Science, IT & Digital', sub: 'Research, digital, telecom' } },
  { id: 'civic', label: 'Transport, Tourism & Utilities', icon: 'landmark', tone: 'green', objective: { label: 'Transport, Travel & Utilities', sub: 'Mobility, tourism, sanitation' } }
];
export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) || null;
export const categoryLabel = (id) => (categoryById(id) || { label: id }).label;

export const BENEFIT_TYPES = { dbt: 'Direct Cash (DBT)', 'fee-waiver': 'Fee Waiver', loan: 'Loan / Credit', 'in-kind': 'In-kind Asset / Device' };
export const METHODS = { online: 'Online / Paperless', csc: 'Offline / CSC / Office' };
export const NATIONAL_PORTAL = 'https://www.myscheme.gov.in/schemes/';

/* ---- eligibility form options (same values the backend engine understands) ---- */
export const INCOME = [
  { id: 'b1', label: 'Below ₹1,50,000 / yr', short: '< ₹1.5L' },
  { id: 'b2', label: '₹1,50,000 – ₹3,00,000 / yr (Priority Household)', short: '< ₹3L' },
  { id: 'b3', label: '₹3,00,000 – ₹6,00,000 / yr', short: '₹3L – ₹6L' },
  { id: 'b4', label: '₹6,00,000 – ₹10,00,000 / yr', short: '₹6L – ₹10L' },
  { id: 'b5', label: 'Above ₹10,00,000 / yr', short: '> ₹10L' }
];
export const OCCUPATIONS = [['student', 'Student / Scholar'], ['farmer', 'Farmer / Agricultural worker'], ['self-employed', 'Self-employed / Business owner'], ['salaried', 'Salaried employee'], ['unemployed', 'Unemployed / Job seeker'], ['homemaker', 'Homemaker'], ['laborer', 'Daily-wage / Unorganised worker'], ['retired', 'Retired / Pensioner']];
export const SOCIAL_CATEGORIES = [['general', 'General / Unreserved'], ['ews', 'EWS (Economically Weaker Section)'], ['obc', 'OBC (Non-Creamy Layer)'], ['sc', 'Scheduled Caste (SC)'], ['st', 'Scheduled Tribe (ST)']];
export const GENDERS = [['female', 'Female'], ['male', 'Male'], ['other', 'Other']];
export const AREAS = [['urban', 'Urban'], ['semi-urban', 'Semi-Urban'], ['rural', 'Rural']];
const labelOf = (list, id) => { const f = list.find((x) => x[0] === id); return f ? f[1] : id || ''; };
export const incomeOf = (id) => INCOME.find((b) => b.id === id) || null;

export const emptyProfile = () => ({ objectives: [], age: '', gender: '', area: '', state: '', pwd: '', category: '', occupation: '', income: '' });
const FIELDS = ['age', 'gender', 'area', 'state', 'pwd', 'category', 'occupation', 'income'];
const has = (v) => String(v == null ? '' : v).trim() !== '';
export const isProfileComplete = (p) => !!p && Array.isArray(p.objectives) && p.objectives.length > 0 && FIELDS.every((f) => has(p[f]));
export const profileCompleteness = (p) => (!p ? 0 : ((p.objectives && p.objectives.length ? 1 : 0) + FIELDS.filter((f) => has(p[f])).length) / (FIELDS.length + 1));

/* Human-readable profile chips (recommendations page + PDF) */
export const describeProfile = (p) => ({
  gender: labelOf(GENDERS, p.gender), age: p.age ? p.age + ' yrs' : '', state: p.state, occupation: labelOf(OCCUPATIONS, p.occupation),
  income: incomeOf(p.income) ? incomeOf(p.income).short : '', area: labelOf(AREAS, p.area), category: labelOf(SOCIAL_CATEGORIES, p.category), pwd: p.pwd === 'yes' ? 'Yes' : p.pwd === 'no' ? 'No' : ''
});

/* ---- scheme presentation helpers (the card shape comes from the API) ---- */
export const ageText = (s) => ((s.minimumAge || s.maximumAge < 120) ? (s.minimumAge ? s.minimumAge : 0) + (s.maximumAge < 120 ? ' – ' + s.maximumAge + ' years' : '+ years') : 'No age limit stated');
export const incomeText = (s) => (s.incomeLimit ? 'Up to ' + inr(s.incomeLimit) + ' / yr' : 'No income limit stated');
export const OCC_LABEL = { student: 'Students', farmer: 'Farmers & allied', 'self-employed': 'Self-employed / MSME', laborer: 'Workers / labourers', retired: 'Senior citizens', unemployed: 'Job seekers', homemaker: 'Homemakers', salaried: 'Salaried' };
export const audienceText = (s) => {
  const parts = [];
  if (s.eligibleGenders[0] === 'female') parts.push('Women');
  if (s.pwdOnly) parts.push('Persons with disability');
  s.eligibleCategories.filter((c) => c !== 'all').forEach((c) => parts.push(c.toUpperCase()));
  s.eligibleOccupations.filter((o) => o !== 'all').forEach((o) => parts.push(OCC_LABEL[o] || o));
  return parts.length ? parts.slice(0, 3).join(', ') : 'Open to all (see criteria)';
};
export const highlights = (s) => [
  { icon: 'calendar', label: 'AGE BRACKET', value: ageText(s) },
  { icon: 'rupee', label: 'HOUSEHOLD INCOME', value: incomeText(s) },
  { icon: 'users', label: 'ELIGIBLE GROUP', value: audienceText(s) }
];
export const portalUrl = (s, detail) => (detail && detail.url) || NATIONAL_PORTAL + encodeURIComponent(s.id);
export const FAQS = () => [
  { q: 'Do I have to pay any fee or agent charge to apply?', a: 'No. Government welfare applications do not require any agent or intermediary fee. Report anyone asking for money through the grievance channel on the Help page.' },
  { q: 'Can I apply for multiple schemes at the same time?', a: 'Usually yes, unless a scheme bars duplicate benefits for the same purpose. Check the eligibility section of each scheme.' },
  { q: 'How accurate is the eligibility information shown here?', a: 'It comes from the scheme descriptions in the dataset. Match percentages are indicative, derived from that text. Always confirm eligibility, dates and documents on the official portal before applying.' },
  { q: 'Where can I get help if my application is delayed?', a: 'Call the toll-free helpline 1800-11-0022 (8 AM - 8 PM) or raise a request from the Help page. You can also check progress on the Track Status page.' }
];
