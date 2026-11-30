/* Minimal PDF writer (text only, A4, Helvetica). ₹ is written as "Rs." because standard PDF fonts have no rupee glyph. */
export const buildPdf = (blocks) => {
    const W = 595, H = 842, M = 50, maxW = W - 2 * M;
    const clean = (s) => String(s).replace(/₹/g, 'Rs. ').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[•●]/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[^\x20-\x7E]/g, '');
    const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const pages = [[]];
    let y = H - M;
    blocks.forEach((b) => {
      const size = b.size || 10, font = b.bold ? 'F2' : 'F1', lh = size * 1.45;
      const cpl = Math.floor(maxW / (size * 0.52));
      const lines = []; let line = '';
      clean(b.text).split(/\s+/).forEach((w) => {
        if ((line + ' ' + w).trim().length > cpl) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
      });
      lines.push(line);
      lines.forEach((l) => {
        if (y - lh < M) { pages.push([]); y = H - M; }
        y -= lh;
        pages[pages.length - 1].push(`BT /${font} ${size} Tf ${M} ${y.toFixed(1)} Td (${esc(l)}) Tj ET`);
      });
      y -= (b.gap == null ? 4 : b.gap);
    });
    const objs = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = `<< /Type /Pages /Kids [${pages.map((_, i) => (5 + i * 2) + ' 0 R').join(' ')}] /Count ${pages.length} >>`;
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
    pages.forEach((p, i) => {
      const content = p.join('\n');
      objs[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
      objs[6 + i * 2] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });
    let out = '%PDF-1.4\n'; const offs = [];
    for (let i = 1; i < objs.length; i++) { offs[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < objs.length; i++) out += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([out], { type: 'application/pdf' });
  };
