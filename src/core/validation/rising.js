// Rising authors: change in network position and in citations per year across time slices.
import { buildNetwork } from '../network/graph.js';
import { degree, betweenness } from '../network/centrality.js';
import { mean } from '../util.js';
import { FLAG } from './flags.js';

/** Split [first, last] into k slices of near-equal length, or use explicit cut years. */
export function makeSlices(records, k = 3, cuts = null) {
  const years = records.map((r) => r.year).filter(Boolean);
  const y0 = Math.min(...years);
  const y1 = Math.max(...years);
  if (cuts && cuts.length) {
    const c = [...cuts].sort((a, b) => a - b).filter((x) => x > y0 && x <= y1);
    const bounds = [y0, ...c, y1 + 1];
    return bounds.slice(0, -1).map((from, i) => ({ from, to: bounds[i + 1] - 1 }));
  }
  const span = y1 - y0 + 1;
  const out = [];
  for (let i = 0; i < k; i++) {
    const from = y0 + Math.round((i * span) / k);
    const to = y0 + Math.round(((i + 1) * span) / k) - 1;
    if (to >= from) out.push({ from, to });
  }
  return out;
}

/**
 * opts: { slices: 3, cuts, exportYear, minDocs: 2, top: 15, recentOnly: false }
 * Score = mean of the z-scores of (a) change in degree share and (b) change in citations per year,
 * between the last slice and the one before it.
 */
export function risingAuthors(records, opts = {}) {
  const { exportYear, minDocs = 2, top = 15, recentOnly = false } = opts;
  const slices = makeSlices(records, opts.slices || 3, opts.cuts);
  const nowY = exportYear || Math.max(...records.map((r) => r.year || 0)) + 1;
  const perSlice = slices.map((s) => {
    const recs = records.filter((r) => r.year >= s.from && r.year <= s.to);
    const g = buildNetwork(recs.map((r) => r.authors), { minOcc: 1, topN: 5000, normalization: 'none' });
    const deg = degree(g.raw);
    const btw = g.labels.length <= 1500 ? betweenness(g.raw) : g.labels.map(() => NaN);
    const n = g.labels.length;
    const stats = new Map();
    g.labels.forEach((a, i) => stats.set(a, { degShare: n > 1 ? deg[i] / (n - 1) : 0, degree: deg[i], betweenness: btw[i], docs: 0, cpy: [] }));
    for (const r of recs)
      for (const a of r.authors) {
        if (!stats.has(a)) stats.set(a, { degShare: 0, degree: 0, betweenness: 0, docs: 0, cpy: [] });
        const e = stats.get(a);
        e.docs++;
        e.cpy.push(r.tc / Math.max(1, nowY - r.year + 1));
      }
    return { ...s, documents: recs.length, stats };
  });
  const L = perSlice.length - 1;
  if (L < 1) return { slices, rows: [], flag: FLAG.CHECK, summary: 'At least two time slices are needed.' };
  const last = perSlice[L];
  const prev = perSlice[L - 1];
  const firstYear = new Map();
  for (const r of records) for (const a of r.authors) firstYear.set(a, Math.min(firstYear.get(a) ?? Infinity, r.year ?? Infinity));
  const totalDocs = new Map();
  for (const r of records) for (const a of r.authors) totalDocs.set(a, (totalDocs.get(a) || 0) + 1);
  const cand = [...last.stats.keys()].filter((a) => totalDocs.get(a) >= minDocs);
  const rows = cand.map((a) => {
    const L1 = last.stats.get(a);
    const P1 = prev.stats.get(a) || { degShare: 0, degree: 0, betweenness: 0, docs: 0, cpy: [] };
    return {
      author: a,
      firstYear: firstYear.get(a),
      entrant: firstYear.get(a) >= last.from,
      dDegShare: L1.degShare - P1.degShare,
      dCpy: (L1.cpy.length ? mean(L1.cpy) : 0) - (P1.cpy.length ? mean(P1.cpy) : 0),
      evidence: perSlice.map((s) => {
        const e = s.stats.get(a);
        return { slice: `${s.from}–${s.to}`, docs: e?.docs || 0, degree: e?.degree || 0, betweenness: e?.betweenness || 0, citationsPerYear: e && e.cpy.length ? mean(e.cpy) : 0 };
      }),
    };
  });
  const z = (key) => {
    const v = rows.map((r) => r[key]);
    const m = mean(v);
    const sd = Math.sqrt(mean(v.map((x) => (x - m) ** 2))) || 1;
    return v.map((x) => (x - m) / sd);
  };
  const z1 = z('dDegShare');
  const z2 = z('dCpy');
  rows.forEach((r, i) => (r.score = (z1[i] + z2[i]) / 2));
  let list = rows.filter((r) => r.dDegShare > 0 || r.dCpy > 0).sort((a, b) => b.score - a.score);
  if (recentOnly) list = list.filter((r) => r.entrant);
  const partial = exportYear && last.to >= exportYear;
  const thin = last.documents < 0.15 * records.length;
  const flag = partial || thin ? FLAG.CHECK : FLAG.HOLDS;
  return {
    slices: perSlice.map((s) => ({ from: s.from, to: s.to, documents: s.documents, authors: s.stats.size })),
    rows: list.slice(0, top),
    allRows: list,
    flag,
    summary:
      `Compared ${prev.from}–${prev.to} with ${last.from}–${last.to}. ${list.filter((r) => r.entrant).length} of the rising authors first published in the last slice.` +
      (partial ? ' The last slice includes an incomplete year, so recent citations are low for everyone.' : '') +
      (thin ? ' The last slice holds few papers, so treat the list as a lead to check.' : ''),
  };
}
