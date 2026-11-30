import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';
import Skeletons from './Skeletons.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { schemeService } from '../services/index.js';
import { BENEFIT_TYPES, METHODS, ageText, incomeText, isProfileComplete } from '../data/constants.js';
import { deadlineInfo } from '../utils/format.js';

/* Fixed bottom bar + side-by-side comparison modal. Pass `profile` to show the user's match % per scheme (only when the wizard is complete). */
export default function CompareBar({ profile }) {
  const cmp = useCompare(); const toast = useToast();
  const cache = useRef(new Map());
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null); // { details: [], pct: [] }
  const ids = cmp.ids;

  useEffect(() => {
    let live = true;
    const need = ids.filter((id) => !cache.current.has(id));
    const apply = () => live && setList(ids.map((id) => cache.current.get(id)).filter(Boolean));
    if (!need.length) { apply(); return () => { live = false; }; }
    schemeService.bySlugs(need).then((r) => { r.items.forEach((s) => cache.current.set(s.id, s)); apply(); }).catch(() => {});
    return () => { live = false; };
  }, [ids]);

  const openTable = async () => {
    if (list.length < 2) { toast('Select at least 2 schemes to compare.', 'error'); return; }
    setOpen(true); setRows(null);
    try {
      const complete = isProfileComplete(profile);
      const [details, pct] = await Promise.all([
        Promise.all(list.map((s) => schemeService.detail(s.id).then((r) => r.scheme))),
        Promise.all(list.map((s) => (complete ? schemeService.evaluate(s.id, profile).then((r) => (r.result.eligible ? r.result.percent : 0)) : null)))
      ]);
      setRows({ details, pct });
    } catch (e) { setOpen(false); toast('Could not load comparison details. Please try again.', 'error'); }
  };

  if (!ids.length) return null;
  const names = list.map((s) => s.name.replace(/\s*\(.*?\)\s*/g, ' ').split(' - ')[0].trim());
  const docs = (d) => {
    if (d && d.documents) return <ul className="plain-list">{d.documents.slice(0, 6).map((x, i) => <li key={i}>{x}</li>)}{d.documents.length > 6 && <li className="muted">+ {d.documents.length - 6} more</li>}</ul>;
    return d && d.documentsText ? <span className="small">{d.documentsText.slice(0, 220)}{d.documentsText.length > 220 ? '…' : ''}</span> : <span className="muted">See official guidelines</span>;
  };
  const ROWS = rows && [
    ['Eligibility Match', (s, i) => { const p = rows.pct[i]; return p == null ? <span className="muted">Complete the wizard to see your match</span> : (p ? <><strong>{p}%</strong> for your profile</> : <span className="muted">Not matched to your profile</span>); }],
    ['Maximum Benefits', (s) => <>{s.maximumBenefit}<br /><span className="muted small">{BENEFIT_TYPES[s.benefitType]}</span></>],
    ['Income Requirements', (s) => incomeText(s)],
    ['Age Requirements', (s) => ageText(s)],
    ['Required Documents', (s, i) => docs(rows.details[i])],
    ['Application Method', (s) => METHODS[s.applicationMethod]],
    ['Deadline', (s) => deadlineInfo(s).label]
  ];
  return (
    <>
      <div className="compare-bar" role="region" aria-label="Scheme comparison">
        <span className="compare-ico"><Icon name="scale" size={16} /></span>
        <div className="compare-text"><span className="small">{ids.length} of {cmp.max} Schemes Selected for Side-by-Side Analysis</span>
          <strong>{names.map((n, i) => <span key={i}>{i > 0 && <em> vs </em>}{n}</span>)}</strong></div>
        <button type="button" className="link-btn" onClick={() => cmp.clear()}>Clear</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={openTable}>Compare Entitlements &amp; Rules <Icon name="arrow" size={14} /></button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} wide label="Scheme comparison">
        <h2>Compare Entitlements &amp; Rules</h2>
        {!rows ? <><p className="muted">Loading scheme details…</p><Skeletons n={1} /></> : (
          <>
            <p className="muted small">Income and age limits are derived from each scheme&apos;s eligibility text and are indicative. Verify on the official portal.</p>
            <div className="table-scroll"><table className="compare-table"><thead><tr><th scope="col">Criteria</th>{list.map((s) => <th scope="col" key={s.id}><Link to={`/schemes/${s.id}`} onClick={() => setOpen(false)}>{s.name}</Link><span className="muted small">{s.ministry}</span></th>)}</tr></thead>
              <tbody>{ROWS.map((r) => <tr key={r[0]}><th scope="row">{r[0]}</th>{list.map((s, i) => <td key={s.id}>{r[1](s, i)}</td>)}</tr>)}</tbody></table></div>
          </>
        )}
      </Modal>
    </>
  );
}
