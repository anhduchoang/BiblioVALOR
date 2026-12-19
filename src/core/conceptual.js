// Conceptual structure beyond the co-word map: thematic evolution across periods and
// factorial analysis (correspondence analysis of the document-term matrix with Ward clustering).
import { analyseNetwork, DEFAULT_NETWORK } from './network/analysis.js';
import { itemsPerDoc } from './network/graph.js';
import { uniq } from './util.js';

/** Split records into periods. cuts are the first years of the second, third, ... periods. */
export function periods(records, cuts = []) {
  const years = records.map((r) => r.year).filter(Number.isFinite);
  if (!years.length) return [];
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  const starts = [lo, ...uniq(cuts.map(Number).filter((c) => c > lo && c <= hi)).sort((a, b) => a - b)];
  return starts.map((from, i) => {
    const to = i + 1 < starts.length ? starts[i + 1] - 1 : hi;
    return { from, to, label: from === to ? `${from}` : `${from}–${to}`, records: records.filter((r) => r.year >= from && r.year <= to) };
  });
}

/** Suggest cut years that split the records into k periods of similar size. */
export function suggestCuts(records, k = 3) {
  const years = records.map((r) => r.year).filter(Number.isFinite).sort((a, b) => a - b);
  const cuts = [];
  for (let i = 1; i < k; i++) {
    const y = years[Math.floor((i * years.length) / k)];
    if (y && !cuts.includes(y) && y > years[0]) cuts.push(y);
  }
  return cuts;
}

/**
 * Thematic evolution: a co-word map per period, then links between clusters of neighbouring periods.
 * Link strength is the inclusion index on shared terms, |A∩B| / min(|A|,|B|), and a weighted version
 * that counts the occurrences of the shared terms (Cobo et al., 2011).
 */
export function thematicEvolution(records, settings = {}, { cuts = [], minInclusion = 0.1 } = {}) {
  const s = { ...DEFAULT_NETWORK, ...settings };
  const ps = periods(records, cuts).map((p) => {
    const res = p.records.length ? analyseNetwork(p.records, s) : null;
    const occ = new Map(res ? res.nodes.map((n) => [n.label, n.occurrences]) : []);
    return {
      label: p.label,
      from: p.from,
      to: p.to,
      documents: p.records.length,
      terms: res ? res.nodes.length : 0,
      clusters: res ? res.clusters.map((c) => ({ ...c, id: `${p.label}#${c.cluster}`, occ })) : [],
    };
  });
  const links = [];
  for (let t = 0; t + 1 < ps.length; t++) {
    for (const a of ps[t].clusters)
      for (const b of ps[t + 1].clusters) {
        const setB = new Set(b.members);
        const shared = a.members.filter((m) => setB.has(m));
        if (!shared.length) continue;
        const inclusion = shared.length / Math.min(a.members.length, b.members.length);
        const wShared = shared.reduce((x, m) => x + (a.occ.get(m) || 0) + (b.occ.get(m) || 0), 0);
        const wMin = Math.min(a.occurrences, b.occurrences) * 2;
        const weightedInclusion = wMin ? Math.min(1, wShared / wMin) : 0;
        if (inclusion >= minInclusion) links.push({ from: a.id, to: b.id, fromPeriod: t, toPeriod: t + 1, shared, inclusion, weightedInclusion, sharedOccurrences: wShared });
      }
  }
  for (const p of ps) for (const c of p.clusters) delete c.occ;
  // A theme with no incoming link is new; one with no outgoing link ends in that period.
  for (let t = 0; t < ps.length; t++)
    for (const c of ps[t].clusters) {
      c.isNew = t > 0 && !links.some((l) => l.to === c.id);
      c.ends = t < ps.length - 1 && !links.some((l) => l.from === c.id);
    }
  return { settings: s, periods: ps, links };
}

// ---- Factorial analysis ----

/** Eigen decomposition of a symmetric matrix by cyclic Jacobi rotations. Returns values (desc) and vectors (columns). */
export function symmetricEigen(A, { tol = 1e-12, maxSweeps = 100 } = {}) {
  const n = A.length;
  const a = A.map((r) => [...r]);
  const v = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
    if (off < tol) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k][p];
          const vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
  }
  const order = a.map((r, i) => i).sort((x, y) => a[y][y] - a[x][x]);
  return { values: order.map((i) => a[i][i]), vectors: v.map((row) => order.map((i) => row[i])) };
}

/** Ward hierarchical clustering of points (arrays of numbers). Returns membership for k clusters. */
export function wardClusters(points, k) {
  let clusters = points.map((p, i) => ({ members: [i], centre: [...p], n: 1 }));
  const cost = (a, b) => {
    let d = 0;
    for (let i = 0; i < a.centre.length; i++) d += (a.centre[i] - b.centre[i]) ** 2;
    return ((a.n * b.n) / (a.n + b.n)) * d;
  };
  while (clusters.length > Math.max(1, k)) {
    let best = [0, 1, Infinity];
    for (let i = 0; i < clusters.length; i++)
      for (let j = i + 1; j < clusters.length; j++) {
        const c = cost(clusters[i], clusters[j]);
        if (c < best[2]) best = [i, j, c];
      }
    const [i, j] = best;
    const a = clusters[i];
    const b = clusters[j];
    const n = a.n + b.n;
    const merged = { members: [...a.members, ...b.members], n, centre: a.centre.map((x, d) => (x * a.n + b.centre[d] * b.n) / n) };
    clusters = clusters.filter((_, x) => x !== i && x !== j);
    clusters.push(merged);
  }
  // number clusters by size, largest first
  clusters.sort((a, b) => b.n - a.n);
  const membership = new Array(points.length).fill(0);
  clusters.forEach((c, ci) => c.members.forEach((m) => (membership[m] = ci)));
  return membership;
}

/**
 * Correspondence analysis of the binary document-term matrix (the approach bibliometrix calls MCA),
 * then Ward clustering of the terms on the first dimensions.
 */
export function factorialAnalysis(records, { field = 'authorKeywords', minOcc = 5, topN = 50, k = 3, dims = 2 } = {}) {
  const docsItems = itemsPerDoc(records, field);
  const df = new Map();
  for (const items of docsItems) for (const t of items) df.set(t, (df.get(t) || 0) + 1);
  const terms = [...df].filter(([, c]) => c >= minOcc).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, topN).map(([t]) => t);
  const index = new Map(terms.map((t, i) => [t, i]));
  const rows = [];
  docsItems.forEach((items, d) => {
    const ids = uniq(items.map((t) => index.get(t)).filter((x) => x !== undefined));
    if (ids.length >= 2) rows.push({ d, ids });
  });
  const K = terms.length;
  if (K < 3 || rows.length < 3) return { terms: [], documents: [], inertia: [], clusters: [], note: 'Too few terms or documents for a factorial analysis. Lower the minimum occurrences.' };
  const N = rows.reduce((s, r) => s + r.ids.length, 0);
  const colSum = new Array(K).fill(0);
  for (const r of rows) for (const j of r.ids) colSum[j]++;
  const c = colSum.map((x) => x / N);
  // C = S^T S with S_ij = (p_ij - r_i c_j) / sqrt(r_i c_j); computed without forming S.
  const C = Array.from({ length: K }, () => new Array(K).fill(0));
  for (const r of rows) {
    const ri = r.ids.length / N;
    const has = new Set(r.ids);
    const s = new Array(K);
    for (let j = 0; j < K; j++) s[j] = ((has.has(j) ? 1 / N : 0) - ri * c[j]) / Math.sqrt(ri * c[j]);
    for (let a = 0; a < K; a++) {
      if (s[a] === 0) continue;
      for (let b = a; b < K; b++) C[a][b] += s[a] * s[b];
    }
  }
  for (let a = 0; a < K; a++) for (let b = 0; b < a; b++) C[a][b] = C[b][a];
  const { values, vectors } = symmetricEigen(C);
  const total = values.reduce((s, x) => s + Math.max(0, x), 0) || 1;
  const nd = Math.min(dims, K - 1);
  const coords = terms.map((_, j) => Array.from({ length: nd }, (_, s) => (vectors[j][s] * Math.sqrt(Math.max(0, values[s]))) / Math.sqrt(c[j])));
  const membership = wardClusters(coords, Math.min(k, K));
  const termRows = terms.map((t, j) => ({ term: t, occurrences: df.get(t), dim1: coords[j][0], dim2: coords[j][1] ?? 0, cluster: membership[j] }));
  // Documents: row principal coordinates, assigned to the nearest cluster centre
  const kk = Math.max(...membership) + 1;
  const centres = Array.from({ length: kk }, (_, ci) => {
    const pts = coords.filter((_, j) => membership[j] === ci);
    return Array.from({ length: nd }, (_, s) => pts.reduce((x, p) => x + p[s], 0) / pts.length);
  });
  const documents = rows.map((r) => {
    const ri = r.ids.length / N;
    const has = new Set(r.ids);
    const pos = Array.from({ length: nd }, (_, s) => {
      let x = 0;
      for (let j = 0; j < K; j++) x += (((has.has(j) ? 1 / N : 0) - ri * c[j]) / Math.sqrt(ri * c[j])) * vectors[j][s];
      return x / Math.sqrt(ri);
    });
    let best = 0;
    let bd = Infinity;
    centres.forEach((ce, ci) => {
      const d = ce.reduce((x, v, s) => x + (v - pos[s]) ** 2, 0);
      if (d < bd) {
        bd = d;
        best = ci;
      }
    });
    const rec = records[r.d];
    return { uid: rec.uid, title: rec.title, year: rec.year, tc: rec.tc, dim1: pos[0], dim2: pos[1] ?? 0, cluster: best };
  });
  const clusters = Array.from({ length: kk }, (_, ci) => {
    const ts = termRows.filter((t) => t.cluster === ci).sort((a, b) => b.occurrences - a.occurrences);
    const ds = documents.filter((d) => d.cluster === ci).sort((a, b) => b.tc - a.tc);
    return { cluster: ci, terms: ts.map((t) => t.term), label: ts.slice(0, 3).map((t) => t.term).join(' · '), documents: ds.length, topDocuments: ds.slice(0, 5) };
  });
  return {
    terms: termRows,
    documents,
    inertia: values.slice(0, 5).map((v) => Math.max(0, v) / total),
    clusters,
    note: 'Inertia shares from a correspondence analysis of an indicator matrix understate how much the map explains; read them as relative, not absolute.',
  };
}
