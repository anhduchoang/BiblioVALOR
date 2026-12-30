// Merge records from several files and databases, removing duplicates.
// Step 1: same DOI. Step 2: same or very similar title, same first author, year within one.
// Uncertain pairs go to a review list; they are merged only when the user accepts them.
import { normalizeText, diceSimilarity, trigrams, uniq } from './util.js';
import { spearman } from './stats.js';

export const DEFAULT_PRIORITY = ['WoS', 'Scopus', 'OpenAlex', 'Dimensions', 'Lens', 'PubMed', 'BibTeX'];

class UnionFind {
  constructor(n) {
    this.p = Array.from({ length: n }, (_, i) => i);
  }
  find(x) {
    while (this.p[x] !== x) x = this.p[x] = this.p[this.p[x]];
    return x;
  }
  union(a, b) {
    a = this.find(a);
    b = this.find(b);
    if (a !== b) this.p[Math.max(a, b)] = Math.min(a, b);
  }
}

function firstSurname(r) {
  return (r.authors[0] || '').split(' ')[0];
}

/**
 * @param {Array} records all parsed records
 * @param {Object} opts { priority: string[], acceptedPairs: Set<string>, rejectedPairs: Set<string>, autoThreshold, reviewThreshold }
 */
export function mergeRecords(records, opts = {}) {
  const priority = opts.priority || DEFAULT_PRIORITY;
  const accepted = opts.acceptedPairs || new Set();
  const rejected = opts.rejectedPairs || new Set();
  const autoT = opts.autoThreshold ?? 0.95;
  const reviewT = opts.reviewThreshold ?? 0.85;
  const n = records.length;
  const uf = new UnionFind(n);
  const how = new Map(); // index -> 'doi' | 'title'

  // Step 1: DOI
  const byDoi = new Map();
  records.forEach((r, i) => {
    if (!r.doi) return;
    if (byDoi.has(r.doi)) {
      uf.union(byDoi.get(r.doi), i);
      how.set(i, 'doi');
    } else byDoi.set(r.doi, i);
  });

  // Step 1b: the database's own record id (WoS UT, Scopus EID, OpenAlex work id, PMID). Two exports
  // of one database, such as a WoS text file and its Excel export, share these even where DOIs are missing.
  const byExt = new Map();
  records.forEach((r, i) => {
    if (!r.extId) return;
    const key = `${r.db}|${String(r.extId).toUpperCase()}`;
    if (byExt.has(key)) {
      uf.union(byExt.get(key), i);
      if (!how.has(i)) how.set(i, 'id');
    } else byExt.set(key, i);
  });

  // DOIs held by each group so far (keyed by union-find root)
  const groupDois = new Map();
  records.forEach((r, i) => {
    if (!r.doi) return;
    const root = uf.find(i);
    if (!groupDois.has(root)) groupDois.set(root, new Set());
    groupDois.get(root).add(r.doi);
  });
  const doisDiffer = (x, y) => !!(x && y && x.size && y.size && ![...x].some((d) => y.has(d)));

  // Step 2: titles, within year blocks
  const norm = records.map((r) => normalizeText(r.title));
  const tri = records.map((r) => trigrams(r.title));
  const byYear = new Map();
  records.forEach((r, i) => {
    const y = r.year ?? 0;
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(i);
  });
  const reviewPairs = [];
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    if (!norm[i]) continue;
    const y = records[i].year ?? 0;
    for (const yy of [y - 1, y, y + 1]) {
      for (const j of byYear.get(yy) || []) {
        if (j <= i || !norm[j]) continue;
        const a = records[i];
        const b = records[j];
        if (a.doi && b.doi && a.doi !== b.doi) continue; // different DOIs are different papers
        if (uf.find(i) === uf.find(j)) continue;
        // A record without a DOI must not join two groups that hold different DOIs on its own:
        // such a pair (often one paper with two DOIs) goes to the review list instead.
        const conflict = doisDiffer(groupDois.get(uf.find(i)), groupDois.get(uf.find(j)));
        const key = `${a.uid}|${b.uid}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const lenRatio = Math.min(norm[i].length, norm[j].length) / Math.max(norm[i].length, norm[j].length);
        if (lenRatio < 0.6) continue;
        const sim = norm[i] === norm[j] ? 1 : diceSimilarity(tri[i], tri[j]);
        if (sim < reviewT) continue;
        const sameAuthor = firstSurname(a) && firstSurname(a) === firstSurname(b);
        const sameYear = a.year === b.year;
        const auto = !conflict && ((sim >= autoT && sameAuthor && sameYear) || (sim === 1 && sameAuthor));
        const pairKey = [a.uid, b.uid].sort().join('|');
        if ((auto && !rejected.has(pairKey)) || accepted.has(pairKey)) {
          const ri = uf.find(i);
          const rj = uf.find(j);
          uf.union(i, j);
          groupDois.set(uf.find(i), new Set([...(groupDois.get(ri) || []), ...(groupDois.get(rj) || [])]));
          how.set(j, 'title');
          if (!auto) reviewPairs.push({ key: pairKey, a, b, similarity: sim, sameAuthor, sameYear, decision: 'merged' });
        } else {
          reviewPairs.push({ key: pairKey, a, b, similarity: sim, sameAuthor, sameYear, doiConflict: conflict, decision: rejected.has(pairKey) ? 'kept apart' : 'not reviewed' });
        }
      }
    }
  }

  // Build clusters
  const clusters = new Map();
  for (let i = 0; i < n; i++) {
    const root = uf.find(i);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root).push(i);
  }
  const rank = (db) => {
    const k = priority.indexOf(db);
    return k < 0 ? priority.length : k;
  };
  const merged = [];
  let withinSource = 0;
  let crossDoi = 0;
  let crossTitle = 0;
  const overlap = new Map(); // "WoS+Scopus" -> count
  for (const idxs of clusters.values()) {
    const recs = idxs.map((i) => records[i]).sort((x, y) => rank(x.db) - rank(y.db));
    const dbs = uniq(recs.map((r) => r.db));
    withinSource += recs.length - dbs.length;
    if (dbs.length > 1) {
      if (idxs.some((i) => how.get(i) === 'title')) crossTitle++;
      else crossDoi++;
    }
    const comboKey = [...dbs].sort((x, y) => rank(x) - rank(y)).join(' + ');
    overlap.set(comboKey, (overlap.get(comboKey) || 0) + 1);
    merged.push(combine(recs));
  }

  // Citation counts compared where two databases hold the same paper
  const tcPairs = {};
  for (const r of merged) {
    const dbs = Object.keys(r.tcBySource);
    for (let x = 0; x < dbs.length; x++)
      for (let y = x + 1; y < dbs.length; y++) {
        const [d1, d2] = [dbs[x], dbs[y]].sort((p, q) => rank(p) - rank(q));
        const k = `${d1} vs ${d2}`;
        (tcPairs[k] ||= []).push([r.tcBySource[d1], r.tcBySource[d2]]);
      }
  }
  const tcComparison = Object.entries(tcPairs).map(([k, pairs]) => {
    const [d1, d2] = k.split(' vs ');
    const a = pairs.map((p) => p[0]);
    const b = pairs.map((p) => p[1]);
    const diffs = pairs.map((p) => p[1] - p[0]);
    return {
      comparison: k,
      papers: pairs.length,
      meanFirst: a.reduce((s, x) => s + x, 0) / a.length,
      meanSecond: b.reduce((s, x) => s + x, 0) / b.length,
      meanDifference: diffs.reduce((s, x) => s + x, 0) / diffs.length,
      spearman: pairs.length > 2 ? spearman(a, b) : NaN,
      firstDb: d1,
      secondDb: d2,
    };
  });

  const perDb = {};
  for (const r of records) perDb[r.db] = (perDb[r.db] || 0) + 1;
  return {
    records: merged,
    reviewPairs,
    report: {
      input: records.length,
      output: merged.length,
      removed: records.length - merged.length,
      perDatabase: perDb,
      duplicatesWithinSource: withinSource,
      matchedAcrossByDoi: crossDoi,
      matchedAcrossByTitle: crossTitle,
      overlap: [...overlap].map(([combo, count]) => ({ combo, count })).sort((x, y) => y.count - x.count),
      pendingReview: reviewPairs.filter((p) => p.decision === 'not reviewed').length,
      tcComparison,
      priority,
    },
  };
}

const SCALAR = ['title', 'year', 'earlyAccessYear', 'source', 'doi', 'abstract', 'docType', 'language', 'volume', 'issue', 'pages'];

/** Combine duplicate records; recs are sorted by database priority. Field provenance is kept. */
export function combine(recs) {
  const base = recs[0];
  if (recs.length === 1) {
    const r = { ...base, provenance: {} };
    for (const f of SCALAR) if (r[f]) r.provenance[f] = base.db;
    return r;
  }
  const out = { ...base, provenance: {}, sources: uniq(recs.flatMap((r) => r.sources)), tcBySource: {}, mergedFrom: recs.map((r) => r.uid) };
  for (const f of SCALAR) {
    const src = recs.find((r) => r[f] !== '' && r[f] != null);
    out[f] = src ? src[f] : base[f];
    if (src) out.provenance[f] = src.db;
  }
  const longest = (field) => recs.reduce((best, r) => ((r[field] || []).length > (best[field] || []).length ? r : best), recs[0]);
  for (const f of ['authors', 'authorsFull', 'references', 'affiliations']) {
    const src = f === 'authors' || f === 'authorsFull' ? recs.find((r) => r[f].length) || base : longest(f);
    out[f] = src[f];
    out.provenance[f] = src.db;
  }
  out.countries = uniq(recs.find((r) => r.countries.length)?.countries || []);
  out.institutions = uniq(recs.find((r) => r.institutions.length)?.institutions || []);
  for (const f of ['authorKeywords', 'indexKeywords']) {
    const seen = new Map();
    for (const r of recs) for (const k of r[f]) if (!seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), k);
    out[f] = [...seen.values()];
  }
  out.orcids = uniq(recs.flatMap((r) => r.orcids));
  out.authorAffiliations = longest('authorAffiliations').authorAffiliations || [];
  for (const r of recs) for (const [db, tc] of Object.entries(r.tcBySource)) out.tcBySource[db] = Math.max(out.tcBySource[db] ?? 0, tc);
  out.tc = base.tc;
  out.provenance.tc = base.db;
  out.extIds = uniq(recs.map((r) => r.extId).filter(Boolean));
  return out;
}
