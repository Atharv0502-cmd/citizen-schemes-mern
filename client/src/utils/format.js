const nf = new Intl.NumberFormat('en-IN');
export const inr = (n) => '₹' + nf.format(Math.round(n));
export const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDateTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const debounceFn = (fn, ms = 250) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.cancel = () => clearTimeout(t); return d; };

/* The dataset has no application deadlines, so the UI says so instead of implying a scheme is open. */
export const deadlineInfo = (s) => ({ label: s.statusLabel || 'Check official portal for dates', tone: 'blue', days: null });

/* Windowed pagination list: [1, '…', 4, 5, 6, '…', 40] */
export function pageList(page, pages) {
  const nums = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) { nums.add(2); nums.add(3); nums.add(4); }
  if (page >= pages - 2) { nums.add(pages - 1); nums.add(pages - 2); nums.add(pages - 3); }
  const list = [...nums].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = []; let prev = 0;
  list.forEach((n) => { if (n - prev > 1) out.push('gap' + n); out.push(n); prev = n; });
  return out;
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* Demo-only CSC lookup: validates the PIN and returns a clearly labelled sample result (no real centre directory exists). */
export const cscLookup = (pin) => {
  if (!/^[1-9]\d{5}$/.test(String(pin).trim())) return null;
  return { name: 'Sample CSC / Kendra Counter', address: 'Near Tehsil / Block Office (sample address)', pin: String(pin).trim(), hours: 'Mon–Sat, 9:00 AM – 6:00 PM' };
};

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const isMobile = (v) => /^[6-9]\d{9}$/.test(v);
export const strongPw = (v) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v);
export const STATUS_LABELS = { submitted: 'Submitted', document_verification: 'Document verification', department_verification: 'Department verification', approved: 'Approved', rejected: 'Rejected', payment_processed: 'Payment processed', withdrawn: 'Withdrawn' };
export const STATUS_TONE = { submitted: 'blue', document_verification: 'orange', department_verification: 'orange', approved: 'green', rejected: 'red', payment_processed: 'green', withdrawn: 'grey' };
