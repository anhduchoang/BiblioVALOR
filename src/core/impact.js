// Weighted impact analysis (first version, for discussion).
// A composite indicator for actors (experts, institutions or countries) who produce policy
// knowledge. It combines their place in the co-authorship network, the citations of their work,
// its uptake in policy documents and their ties across sectors, with weights the user sets.
// Steps follow the OECD/JRC Handbook on Constructing Composite Indicators (2008):
// choose factors, normalise, weight, aggregate, then test how the ranking depends on those choices.
import { actorNetwork } from './validation/position.js';
import { itemsPerDoc } from './network/graph.js';
import { ranks, kendallTauB, spearman } from './stats.js';
import { sectorOf } from './social.js';
import { rng, mean, quantile } from './util.js';
import { normalizeDoi } from './util.js';
import { parseCsv } from './csv.js';

export const FACTORS = [
  { key: 'production', label: 'Production', help: 'Documents the actor (co-)authored.', weight: 1 },
  { key: 'citations', label: 'Scholarly citations', help: 'Citations the database reports for those documents.', weight: 2 },
  { key: 'localCitations', label: 'Citations within the field', help: 'Citations from other documents in this dataset.', weight: 1 },
  { key: 'policyUptake', label: 'Policy uptake', help: 'The policy uptake of the documents (for example mentions in policy documents), from a file you fill in and upload.', weight: 3 },
  { key: 'centrality', label: 'Network centrality', help: 'Eigenvector centrality in the co-authorship network: tied to actors who are themselves well connected.', weight: 2 },
  { key: 'brokerage', label: 'Brokerage', help: 'Betweenness centrality: lies on the shortest paths between other actors.', weight: 2 },
  { key: 'crossSector', label: 'Cross-sector ties', help: 'Share of documents written with government, international, non-governmental or industry partners.', weight: 2 },
  { key: 'recency', label: 'Recent activity', help: 'Share of documents in the last five years of the data.', weight: 0 },
];

export const NORMALISATIONS = [
  ['rank', 'Percentile rank (robust to a few very large values)'],
  ['minmax', 'Min–max (keeps distances)'],
  ['logminmax', 'Log, then min–max (softens large values)'],
  ['zscore', 'z-score (arithmetic mean only)'],
];
export const AGGREGATIONS = [
  ['arithmetic', 'Weighted arithmetic mean (strengths make up for weaknesses)'],
  ['geometric', 'Weighted geometric mean (a weak factor pulls the score down)'],
];

export const POLICY_TERMS = ['policy', 'policies', 'reform', 'governance', 'regulation', 'government', 'ministry', 'curriculum', 'accountability', 'decision making', 'decision-making', 'evidence-based'];

/** Read a policy-uptake file: a CSV with a DOI column and a count column. Returns {map, rows, doiColumn, countColumn, warnings}. */
export function parsePolicyFile(text) {
  const { header, records: rows } = parseCsv(text);
  const low = header.map((h) => h.toLowerCase());
  const doiCol = low.findIndex((h) => /doi/.test(h));
  let cntCol = low.findIndex((h, i) => i !== doiCol && /(policy|mention|overton|count|citation)/.test(h));
  if (cntCol < 0) cntCol = low.findIndex((h, i) => i !== doiCol);
  const warnings = [];
  const map = {};
  if (doiCol < 0) warnings.push('No column with "DOI" in its name was found.');
  else
    for (const r of rows) {
      const doi = normalizeDoi(r[header[doiCol]]);
      const v = Number(String(r[header[cntCol]] ?? '').replace(/[^\d.\-]/g, ''));
      if (doi && Number.isFinite(v)) map[doi] = (map[doi] || 0) + v;
    }
  return { map, doiColumn: header[doiCol] || '', countColumn: header[cntCol] || '', entries: Object.keys(map).length, warnings };
}

/** Keep documents that look like policy knowledge: any term in the title, keywords or abstract. */
export function policyScope(records, terms = POLICY_TERMS) {
  const res = terms.map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!res.length) return records;
  return records.filter((r) => {
    const text = `${r.title} ${r.authorKeywords.join(' ')} ${r.indexKeywords.join(' ')} ${r.abstract}`.toLowerCase();
    return res.some((t) => text.includes(t));
  });
}

/** Normalise one factor across actors to 0..1 (z-score gives unbounded values). */
export function normaliseValues(values, method) {
  const n = values.length;
  if (!n) return [];
  if (method === 'rank') {
    if (n === 1) return [1];
    const r = ranks(values); // 1 = smallest, ties averaged
    return r.map((x) => (x - 1) / (n - 1));
  }
  const v = method === 'logminmax' ? values.map((x) => Math.log1p(Math.max(0, x))) : values;
  if (method === 'zscore') {
    const m = mean(v);
    const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1)) || 1;
    return v.map((x) => (x - m) / sd);
  }
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  return v.map((x) => (hi > lo ? (x - lo) / (hi - lo) : 0));
}

/** Raw factor values per actor. */
export function impactFactors(records, { level = 'institutions', minDocs = 2, topN = 300, policyMap = null, exportYear } = {}) {
  const net = actorNetwork(records, { level, minDocs, topN });
  const { g, tc, lc, ndocs, cent } = net;
  const field = level;
  const docs = itemsPerDoc(records, field);
  const index = new Map(g.labels.map((l, i) => [l, i]));
  const n = g.labels.length;
  const policy = new Array(n).fill(0);
  const cross = new Array(n).fill(0);
  const recent = new Array(n).fill(0);
  const sectors = g.labels.map(() => new Map());
  const years = records.map((r) => r.year).filter(Number.isFinite);
  const lastYear = Math.min(exportYear || Infinity, years.length ? Math.max(...years) : 0);
  const hasPolicy = policyMap && Object.keys(policyMap).length > 0;
  let docsWithPolicy = 0;
  records.forEach((r, k) => {
    const secs = r.affiliations.map(sectorOf);
    const nonAcademic = secs.some((s) => ['government', 'international organisation', 'non-governmental organisation', 'industry'].includes(s));
    const mixed = nonAcademic && secs.some((s) => s === 'academic' || s === 'research institute');
    const pm = hasPolicy ? policyMap[r.uid] ?? (r.doi ? policyMap[r.doi] : undefined) ?? 0 : 0;
    if (pm > 0) docsWithPolicy++;
    for (const a of docs[k]) {
      const i = index.get(a);
      if (i === undefined) continue;
      policy[i] += pm;
      if (mixed) cross[i]++;
      if (r.year && r.year > lastYear - 5) recent[i]++;
      if (level !== 'institutions') for (const sct of secs) sectors[i].set(sct, (sectors[i].get(sct) || 0) + 1);
    }
  });
  const actors = g.labels.map((label, i) => ({
    actor: label,
    sector: level === 'institutions' ? sectorOf(label) : [...sectors[i]].sort((a, b) => b[1] - a[1])[0]?.[0] || 'other',
    group: net.membership[i],
    values: {
      production: ndocs[i],
      citations: tc[i],
      localCitations: lc[i],
      policyUptake: policy[i],
      centrality: cent.eigenvector[i],
      brokerage: cent.betweenness[i],
      crossSector: ndocs[i] ? cross[i] / ndocs[i] : 0,
      recency: ndocs[i] ? recent[i] / ndocs[i] : 0,
    },
  }));
  const available = {};
  for (const f of FACTORS) {
    const vals = actors.map((a) => a.values[f.key]);
    available[f.key] = f.key === 'policyUptake' && !hasPolicy ? 'no policy file' : vals.length > 1 && Math.max(...vals) > Math.min(...vals) ? 'ok' : 'no variation';
  }
  return { actors, available, docsWithPolicy, hasPolicy, net };
}

/** Score actors from normalised factor values. Returns scores and each factor's contribution. */
export function scoreActors(actors, weights, { normalisation = 'rank', aggregation = 'arithmetic', available = {} } = {}) {
  const keys = FACTORS.map((f) => f.key).filter((k) => (weights[k] || 0) > 0 && (available[k] ?? 'ok') === 'ok');
  const W = keys.reduce((s, k) => s + weights[k], 0);
  const agg = normalisation === 'zscore' ? 'arithmetic' : aggregation;
  const norm = {};
  for (const k of keys) norm[k] = normaliseValues(actors.map((a) => a.values[k]), normalisation);
  return actors.map((a, i) => {
    const parts = {};
    let score;
    if (!W) score = 0;
    else if (agg === 'geometric') {
      let lg = 0;
      for (const k of keys) {
        const x = Math.max(norm[k][i], 0) + 0.01;
        lg += (weights[k] / W) * Math.log(x);
        parts[k] = (weights[k] / W) * Math.log(x);
      }
      score = Math.exp(lg);
    } else {
      score = 0;
      for (const k of keys) {
        parts[k] = (weights[k] / W) * norm[k][i];
        score += parts[k];
      }
    }
    const normalised = Object.fromEntries(keys.map((k) => [k, norm[k][i]]));
    return { score, parts, normalised };
  });
}

function rankOrder(scores) {
  const order = scores.map((s, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);
  const rank = new Array(scores.length);
  order.forEach((i, r) => (rank[i] = r + 1));
  return rank;
}

/**
 * Full analysis: scores, ranks and a sensitivity test.
 * Sensitivity: (1) random weights within ±spread of the chosen ones, (2) every normalisation and
 * aggregation pair, (3) leaving out one factor at a time.
 */
export function weightedImpact(records, opts = {}) {
  const { weights = Object.fromEntries(FACTORS.map((f) => [f.key, f.weight])), normalisation = 'rank', aggregation = 'arithmetic', runs = 300, spread = 0.5, seed = 1, top = 10 } = opts;
  const base = impactFactors(records, opts);
  const { actors, available } = base;
  if (!actors.length) return { ...base, rows: [], sensitivity: null, used: [] };
  const used = FACTORS.filter((f) => (weights[f.key] || 0) > 0 && available[f.key] === 'ok').map((f) => f.key);
  const scored = scoreActors(actors, weights, { normalisation, aggregation, available });
  const scores = scored.map((s) => s.score);
  const rank = rankOrder(scores);
  const n = actors.length;
  const topK = Math.min(top, n);
  const baseTop = new Set(rank.map((r, i) => (r <= topK ? i : -1)).filter((i) => i >= 0));
  // (1) random weights
  const rand = rng(seed);
  const rankRuns = actors.map(() => []);
  const taus = [];
  const overlaps = [];
  for (let t = 0; t < runs; t++) {
    const w = {};
    for (const k of used) w[k] = weights[k] * (1 - spread + 2 * spread * rand());
    const sc = scoreActors(actors, w, { normalisation, aggregation, available }).map((s) => s.score);
    const rk = rankOrder(sc);
    rk.forEach((r, i) => rankRuns[i].push(r));
    taus.push(kendallTauB(scores, sc));
    overlaps.push(rk.filter((r, i) => r <= topK && baseTop.has(i)).length / topK);
  }
  // (2) methods
  const methods = [];
  for (const [nm] of NORMALISATIONS)
    for (const [ag] of AGGREGATIONS) {
      if (nm === 'zscore' && ag === 'geometric') continue;
      const sc = scoreActors(actors, weights, { normalisation: nm, aggregation: ag, available }).map((s) => s.score);
      const rk = rankOrder(sc);
      methods.push({ normalisation: nm, aggregation: ag, tau: kendallTauB(scores, sc), topOverlap: rk.filter((r, i) => r <= topK && baseTop.has(i)).length / topK, chosen: nm === normalisation && ag === (normalisation === 'zscore' ? 'arithmetic' : aggregation) });
    }
  // (3) leave one factor out
  const leaveOut = used.map((k) => {
    const w = { ...weights, [k]: 0 };
    const sc = scoreActors(actors, w, { normalisation, aggregation, available }).map((s) => s.score);
    const rk = rankOrder(sc);
    const moved = actors.map((a, i) => ({ actor: a.actor, from: rank[i], to: rk[i] })).filter((m) => m.from <= topK || m.to <= topK).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
    return { factor: k, rho: spearman(scores, sc), topOverlap: rk.filter((r, i) => r <= topK && baseTop.has(i)).length / topK, biggestMove: moved[0] && moved[0].to !== moved[0].from ? moved[0] : null };
  });
  const rows = actors.map((a, i) => {
    const rr = rankRuns[i];
    const total = Object.values(scored[i].parts).reduce((s, x) => s + Math.abs(x), 0) || 1;
    const lead = Object.entries(scored[i].parts).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0];
    return {
      actor: a.actor,
      sector: a.sector,
      group: a.group,
      score: scores[i],
      rank: rank[i],
      rankLow: quantile(rr, 0.05),
      rankHigh: quantile(rr, 0.95),
      topShare: rr.filter((r) => r <= topK).length / rr.length,
      leadFactor: lead ? lead[0] : '',
      leadShare: lead ? Math.abs(lead[1]) / total : 0,
      ...a.values,
      normalised: scored[i].normalised,
      parts: scored[i].parts,
    };
  }).sort((a, b) => a.rank - b.rank);
  const meanTau = mean(taus);
  const meanOverlap = mean(overlaps);
  const stableTop = rows.filter((r) => r.rank <= topK && r.topShare >= 0.9).length;
  const flag = meanTau >= 0.8 && meanOverlap >= 0.8 ? 'holds' : meanTau >= 0.6 ? 'check' : 'weak';
  return {
    ...base,
    used,
    weights,
    normalisation,
    aggregation: normalisation === 'zscore' ? 'arithmetic' : aggregation,
    rows,
    sensitivity: { runs, spread, meanTau, meanOverlap, top: topK, stableTop, methods, leaveOut, flag },
  };
}

// ---- Experts and institutions together, linked or not ----

/**
 * Expert–institution links from the documents. Uses the export's own author–affiliation pairs
 * (WoS C1 brackets, Scopus "Authors with affiliations"). Where a document has none, a document
 * with one institution links all its authors to it; otherwise its authors are linked to every
 * institution with a weight split evenly, and the link is marked as inferred.
 */
export function affiliationLinks(records) {
  const m = new Map();
  let exact = 0;
  let inferred = 0;
  const add = (a, i, w, kind) => {
    const k = `${a}|${i}`;
    const cur = m.get(k) || { expert: a, institution: i, weight: 0, documents: 0, exact: 0 };
    cur.weight += w;
    cur.documents += 1;
    if (kind === 'exact') cur.exact += 1;
    m.set(k, cur);
  };
  for (const r of records) {
    if (r.authorAffiliations?.length) {
      exact++;
      const seen = new Set();
      for (const { author, institution } of r.authorAffiliations) {
        const k = `${author}|${institution}`;
        if (seen.has(k)) continue;
        seen.add(k);
        add(author, institution, 1, 'exact');
      }
    } else if (r.institutions.length) {
      inferred++;
      for (const a of r.authors) for (const i of r.institutions) add(a, i, 1 / r.institutions.length, 'inferred');
    }
  }
  return { links: [...m.values()].sort((a, b) => b.weight - a.weight), exactDocuments: exact, inferredDocuments: inferred };
}

/**
 * Score experts and institutions with the same weights. When link is true, each score is blended
 * with the scores of the actors it is linked to: linked = (1 − share) × own + share × weighted mean
 * of the partners' own scores (link weights from affiliationLinks). One step, not iterated, so each
 * number can be traced.
 */
export function weightedImpactBoth(records, opts = {}) {
  const { link = false, linkShare = 0.3, weights = Object.fromEntries(FACTORS.map((f) => [f.key, f.weight])), normalisation = 'rank', aggregation = 'arithmetic', runs = 300, spread = 0.5, seed = 1, top = 10, minDocs = 2 } = opts;
  const ex = impactFactors(records, { ...opts, level: 'authors', minDocs });
  const inst = impactFactors(records, { ...opts, level: 'institutions', minDocs });
  const aff = affiliationLinks(records);
  const exIdx = new Map(ex.actors.map((a, i) => [a.actor, i]));
  const inIdx = new Map(inst.actors.map((a, i) => [a.actor, i]));
  const pairs = aff.links.filter((l) => exIdx.has(l.expert) && inIdx.has(l.institution));
  const exPartners = ex.actors.map(() => []);
  const inPartners = inst.actors.map(() => []);
  for (const l of pairs) {
    exPartners[exIdx.get(l.expert)].push([inIdx.get(l.institution), l.weight]);
    inPartners[inIdx.get(l.institution)].push([exIdx.get(l.expert), l.weight]);
  }
  const blend = (own, partners, other) =>
    own.map((s, i) => {
      const p = partners[i];
      const wsum = p.reduce((x, [, w]) => x + w, 0);
      if (!link || !wsum) return s;
      return (1 - linkShare) * s + (linkShare * p.reduce((x, [j, w]) => x + w * other[j], 0)) / wsum;
    });
  const scoreBoth = (w, nm = normalisation, ag = aggregation) => {
    const se = scoreActors(ex.actors, w, { normalisation: nm, aggregation: ag, available: ex.available }).map((s) => s.score);
    const si = scoreActors(inst.actors, w, { normalisation: nm, aggregation: ag, available: inst.available }).map((s) => s.score);
    return { e: blend(se, exPartners, si), i: blend(si, inPartners, se), ownE: se, ownI: si };
  };
  const used = FACTORS.filter((f) => (weights[f.key] || 0) > 0 && (ex.available[f.key] === 'ok' || inst.available[f.key] === 'ok')).map((f) => f.key);
  const base = scoreBoth(weights);
  const rand = rng(seed);
  const runsE = ex.actors.map(() => []);
  const runsI = inst.actors.map(() => []);
  const tausE = [];
  const tausI = [];
  for (let t = 0; t < runs; t++) {
    const w = {};
    for (const k of used) w[k] = weights[k] * (1 - spread + 2 * spread * rand());
    const sc = scoreBoth(w);
    rankOrder(sc.e).forEach((r, i) => runsE[i].push(r));
    rankOrder(sc.i).forEach((r, i) => runsI[i].push(r));
    tausE.push(kendallTauB(base.e, sc.e));
    tausI.push(kendallTauB(base.i, sc.i));
  }
  const detail = (fx) => scoreActors(fx.actors, weights, { normalisation, aggregation, available: fx.available });
  const rowsOf = (fx, scores, own, rr, partners, otherActors) => {
    const rank = rankOrder(scores);
    const det = detail(fx);
    const topK = Math.min(top, scores.length);
    return fx.actors.map((a, i) => ({
      actor: a.actor,
      sector: a.sector,
      score: scores[i],
      ownScore: own[i],
      rank: rank[i],
      rankLow: rr[i].length ? quantile(rr[i], 0.05) : rank[i],
      rankHigh: rr[i].length ? quantile(rr[i], 0.95) : rank[i],
      topShare: rr[i].length ? rr[i].filter((r) => r <= topK).length / rr[i].length : 0,
      partners: partners[i].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([j]) => otherActors[j].actor),
      group: a.group,
      ...a.values,
      normalised: det[i].normalised,
      parts: det[i].parts,
    })).sort((x, y) => x.rank - y.rank);
  };
  const experts = rowsOf(ex, base.e, base.ownE, runsE, exPartners, inst.actors);
  const institutions = rowsOf(inst, base.i, base.ownI, runsI, inPartners, ex.actors);
  // how much linking moved the ranking
  const moved = (rows, own, actors) => {
    const before = rankOrder(own);
    const pos = new Map(actors.map((a, i) => [a.actor, before[i]]));
    return rows.map((r) => ({ actor: r.actor, from: pos.get(r.actor), to: r.rank })).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))[0] || null;
  };
  const linkEffect = link
    ? { experts: spearman(base.ownE, base.e), institutions: spearman(base.ownI, base.i), biggestExpertMove: moved(experts, base.ownE, ex.actors), biggestInstitutionMove: moved(institutions, base.ownI, inst.actors) }
    : null;
  return {
    link,
    linkShare,
    used,
    experts,
    institutions,
    links: pairs,
    affiliation: { exactDocuments: aff.exactDocuments, inferredDocuments: aff.inferredDocuments },
    available: { experts: ex.available, institutions: inst.available },
    sensitivity: { runs, spread, meanTauExperts: mean(tausE), meanTauInstitutions: mean(tausI) },
    linkEffect,
    nets: { experts: ex.net, institutions: inst.net },
  };
}
