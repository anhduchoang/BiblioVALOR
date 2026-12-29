// Screening filters (each needs a written reason) and PRISMA 2020 counts.

/**
 * filters: [{type:'years', from, to, reason} | {type:'docTypes', keep:[...], reason} |
 *           {type:'languages', keep:[...], reason} | {type:'retracted', reason}]
 * A filter without a reason is not applied and is reported as skipped.
 */
export function applyFilters(records, filters = []) {
  let current = records;
  const steps = [];
  for (const f of filters) {
    if (!f.reason || !f.reason.trim()) {
      steps.push({ ...f, applied: false, removed: 0, note: 'Not applied: a reason is required.' });
      continue;
    }
    let keep;
    let label;
    if (f.type === 'years') {
      keep = (r) => r.year != null && (f.from == null || r.year >= f.from) && (f.to == null || r.year <= f.to);
      label = `Publication years ${f.from ?? '…'} to ${f.to ?? '…'}`;
    } else if (f.type === 'docTypes') {
      const s = new Set(f.keep);
      keep = (r) => s.has(r.docType);
      label = `Document types: ${f.keep.join(', ')}`;
    } else if (f.type === 'languages') {
      const s = new Set(f.keep.map((x) => x.toLowerCase()));
      keep = (r) => !r.language || s.has(r.language.toLowerCase());
      label = `Languages: ${f.keep.join(', ')}`;
    } else if (f.type === 'retracted') {
      keep = (r) => !r.retracted;
      label = 'Retracted papers excluded';
    } else continue;
    const before = current.length;
    current = current.filter(keep);
    steps.push({ ...f, label, applied: true, removed: before - current.length });
  }
  return { records: current, steps };
}

/**
 * PRISMA 2020 counts from what happened in the app plus what the user typed in.
 * searchCounts: {WoS: 412, ...} as reported by each database's search page (optional).
 */
export function prismaCounts({ files, merge, steps, included, searchCounts = {} }) {
  const fromFiles = {};
  for (const f of files) fromFiles[f.db] = (fromFiles[f.db] || 0) + f.count;
  const identified = Object.values(fromFiles).reduce((s, x) => s + x, 0);
  const excluded = steps.filter((s) => s.applied).map((s) => ({ reason: s.label, why: s.reason, n: s.removed }));
  return {
    identifiedPerDatabase: Object.entries(fromFiles).map(([db, n]) => ({ db, n, reportedBySearch: searchCounts[db] ?? null })),
    identified,
    duplicatesRemoved: merge ? merge.removed : 0,
    removedOther: merge?.removedByUser || 0,
    screened: identified - (merge ? merge.removed : 0) - (merge?.removedByUser || 0),
    excluded,
    included,
  };
}

/** PRISMA flow diagram as an SVG string. */
export function prismaSvg(p) {
  const W = 760;
  const box = (x, y, w, h, lines, cls = '') =>
    `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#fff" stroke="#10131a" stroke-width="1.2"/>` +
    lines.map((t, i) => `<text x="${x + 12}" y="${y + 22 + i * 18}" font-size="13" font-family="Literata, Georgia, serif" fill="#10131a">${esc(t)}</text>`).join('') +
    '</g>';
  const arrow = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#10131a" stroke-width="1.2" marker-end="url(#ah)"/>`;
  const idLines = ['Records identified from databases:', ...p.identifiedPerDatabase.map((d) => `  ${d.db}: n = ${d.n}${d.reportedBySearch != null ? ` (search page: ${d.reportedBySearch})` : ''}`)];
  const h1 = 30 + idLines.length * 18;
  const exLines = ['Records excluded:', ...(p.excluded.length ? p.excluded.map((e) => `  ${e.reason}: n = ${e.n}`) : ['  none'])];
  const hEx = 30 + exLines.length * 18;
  let y = 20;
  let svg = '';
  svg += box(20, y, 400, h1, idLines);
  const rmLines = [`Duplicates removed: n = ${p.duplicatesRemoved}`, ...(p.removedOther ? [`Removed as not real records: n = ${p.removedOther}`] : [])];
  svg += box(460, y, 280, 30 + rmLines.length * 18, rmLines);
  svg += arrow(420, y + 24, 460, y + 24);
  svg += arrow(220, y + h1, 220, y + h1 + 30);
  y += h1 + 30;
  svg += box(20, y, 400, 48, [`Records screened: n = ${p.screened}`]);
  svg += box(460, y, 280, hEx, exLines);
  svg += arrow(420, y + 24, 460, y + 24);
  svg += arrow(220, y + 48, 220, y + 48 + 30);
  y += Math.max(48, hEx) + 30;
  svg += box(20, y, 400, 48, [`Studies included in the analysis: n = ${p.included}`]);
  const H = y + 70;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><marker id="ah" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10131a"/></marker></defs><rect width="${W}" height="${H}" fill="#fff"/>${svg}</svg>`;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
