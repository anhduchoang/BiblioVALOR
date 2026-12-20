// Performance analysis: descriptives, annual production, authors, sources, documents,
// countries and keywords, with fair (tie-aware) rankings and rank-gap columns.
import { countBy, sum, mean, uniq } from './util.js';
import { ranks } from './stats.js';

/**
 * h-index of a list of citation counts: the largest h such that h items have at least h citations each (Hirsch, 2005).
 * @param {*} cites
 */
export function hIndex(cites) {
  const c = [...cites].sort((a, b) => b - a);
  let h = 0;
  while (h < c.length && c[h] >= h + 1) h++;
  return h;
}

/**
 * g-index of a list of citation counts: the largest g such that the top g items together have at least g squared citations (Egghe, 2006).
 * @param {*} cites
 */
export function gIndex(cites) {
  const c = [...cites].sort((a, b) => b - a);
  let g = 0;
  let total = 0;
  for (let i = 0; i < c.length; i++) {
    total += c[i];
    if (total >= (i + 1) ** 2) g = i + 1;
  }
  return g;
}

/** Year of the data export; a year equal to it (or later) is counted as partial. */
export function descriptives(records, { exportYear } = {}) {
  const years = records.map((r) => r.year).filter(Boolean);
  const minY = Math.min(...years);
  const maxY = Math.max(...years);
  const authors = uniq(records.flatMap((r) => r.authors));
  const single = records.filter((r) => r.authors.length === 1);
  const singleAuthors = uniq(single.flatMap((r) => r.authors));
  const intl = records.filter((r) => r.countries.length > 1).length;
  const nowY = exportYear || maxY;
  const lastFull = exportYear && maxY >= exportYear ? exportYear - 1 : maxY;
  const count = countBy(years);
  const first = count.get(minY) || 0;
  const last = count.get(lastFull) || 0;
  const span = lastFull - minY;
  const growth = span > 0 && first > 0 ? ((last / first) ** (1 / span) - 1) * 100 : NaN;
  return {
    timespan: `${minY}–${maxY}`,
    firstYear: minY,
    lastYear: maxY,
    documents: records.length,
    sources: uniq(records.map((r) => r.source).filter(Boolean)).length,
    annualGrowthRate: growth,
    growthYears: `${minY}–${lastFull}`,
    meanDocAge: mean(records.filter((r) => r.year).map((r) => nowY - r.year)),
    meanCitationsPerDoc: mean(records.map((r) => r.tc)),
    references: sum(records.map((r) => r.references.length)),
    authorKeywords: uniq(records.flatMap((r) => r.authorKeywords)).length,
    indexKeywords: uniq(records.flatMap((r) => r.indexKeywords)).length,
    authors: authors.length,
    singleAuthoredDocs: single.length,
    authorsOfSingleAuthoredDocs: singleAuthors.length,
    coAuthorsPerDoc: mean(records.map((r) => r.authors.length)),
    internationalCoAuthorshipPct: (intl / records.length) * 100,
    partialYear: exportYear && maxY >= exportYear ? maxY : null,
  };
}

/**
 * Documents and mean citations per year, from the first to the last publication year. Years at or after the export year are marked as partial, so that growth rates can leave them out.
 * @param {*} records
 * @param {Object} [options] Options: `exportYear`.
 */
export function annualProduction(records, { exportYear } = {}) {
  const years = records.map((r) => r.year).filter(Boolean);
  const minY = Math.min(...years);
  const maxY = Math.max(...years);
  const out = [];
  for (let y = minY; y <= maxY; y++) {
    const recs = records.filter((r) => r.year === y);
    const age = (exportYear || maxY + 1) - y;
    out.push({
      year: y,
      documents: recs.length,
      meanCitations: recs.length ? mean(recs.map((r) => r.tc)) : 0,
      meanCitationsPerYear: recs.length && age > 0 ? mean(recs.map((r) => r.tc)) / age : 0,
      partial: !!(exportYear && y >= exportYear),
    });
  }
  return out;
}

/**
 * Rank a table, extending the top-N cut-off to include ties.
 * primary: column to rank by; tieBreak: column used when primary is equal (never alphabetical).
 */
export function fairTopN(rows, primary, tieBreak, n) {
  const sorted = [...rows].sort((a, b) => b[primary] - a[primary] || (tieBreak ? b[tieBreak] - a[tieBreak] : 0));
  if (sorted.length <= n) return sorted.map((r, i) => ({ ...r, rank: i + 1, tieExtended: false }));
  const cut = sorted[n - 1];
  const out = [];
  let rank = 0;
  let prev = null;
  sorted.forEach((r, i) => {
    const same = prev && prev[primary] === r[primary] && (!tieBreak || prev[tieBreak] === r[tieBreak]);
    if (!same) rank = i + 1;
    prev = r;
    const tiedWithCut = r[primary] === cut[primary] && (!tieBreak || r[tieBreak] === cut[tieBreak]);
    if (i < n || tiedWithCut) out.push({ ...r, rank, tieExtended: i >= n });
  });
  return out;
}

/** Author table with full and fractional counts, h, g, m, global and local citations, rank gap. */
export function authorTable(records, { exportYear } = {}) {
  const map = new Map();
  for (const r of records) {
    const k = r.authors.length;
    r.authors.forEach((a, idx) => {
      if (!map.has(a)) map.set(a, { author: a, documents: 0, fractional: 0, firstAuthored: 0, cites: [], lc: 0, firstYear: Infinity, years: [] });
      const e = map.get(a);
      e.documents++;
      e.fractional += 1 / k;
      if (idx === 0) e.firstAuthored++;
      e.cites.push(r.tc);
      e.lc += r.lc || 0;
      if (r.year) {
        e.firstYear = Math.min(e.firstYear, r.year);
        e.years.push(r.year);
      }
    });
  }
  const nowY = exportYear || Math.max(...records.map((r) => r.year || 0));
  const rows = [...map.values()].map((e) => {
    const h = hIndex(e.cites);
    return {
      author: e.author,
      documents: e.documents,
      fractional: e.fractional,
      firstAuthored: e.firstAuthored,
      tc: sum(e.cites),
      lc: e.lc,
      h,
      g: gIndex(e.cites),
      m: Number.isFinite(e.firstYear) ? h / (nowY - e.firstYear + 1) : 0,
      firstYear: Number.isFinite(e.firstYear) ? e.firstYear : null,
    };
  });
  addRankGap(rows, 'documents', 'tc');
  return rows;
}

/** Adds productionRank, citationRank and rankGap (positive = cited more than its output suggests). */
export function addRankGap(rows, prodKey, citeKey) {
  const pr = ranks(rows.map((r) => -r[prodKey]));
  const cr = ranks(rows.map((r) => -r[citeKey]));
  rows.forEach((r, i) => {
    r.productionRank = pr[i];
    r.citationRank = cr[i];
    r.rankGap = pr[i] - cr[i];
  });
  return rows;
}

/**
 * One row per source (journal, book series or proceedings) with documents, global and local citations, h-index and first year, plus the gap between its rank by documents and by citations.
 * @param {*} records
 */
export function sourceTable(records) {
  const map = new Map();
  for (const r of records) {
    if (!r.source) continue;
    if (!map.has(r.source)) map.set(r.source, { source: r.source, documents: 0, cites: [], lc: 0, firstYear: Infinity });
    const e = map.get(r.source);
    e.documents++;
    e.cites.push(r.tc);
    e.lc += r.lc || 0;
    if (r.year) e.firstYear = Math.min(e.firstYear, r.year);
  }
  const rows = [...map.values()].map((e) => ({ source: e.source, documents: e.documents, tc: sum(e.cites), lc: e.lc, h: hIndex(e.cites), firstYear: e.firstYear }));
  addRankGap(rows, 'documents', 'tc');
  return rows;
}

/**
 * One row per document with global and local citations, citations per year, the local-to-global citation ratio, and global and local citation ranks.
 * @param {*} records
 * @param {Object} [options] Options: `exportYear`.
 */
export function documentTable(records, { exportYear } = {}) {
  const nowY = exportYear || Math.max(...records.map((r) => r.year || 0));
  const rows = records.map((r) => ({
    uid: r.uid,
    document: `${(r.authors[0] || 'Anonymous').split(' ')[0]} (${r.year ?? 'n.d.'}) ${r.title}`,
    title: r.title,
    firstAuthor: r.authors[0] || '',
    year: r.year,
    source: r.source,
    doi: r.doi,
    tc: r.tc,
    lc: r.lc || 0,
    tcPerYear: r.year ? r.tc / (nowY - r.year + 1) : 0,
    lcShare: r.tc ? (r.lc || 0) / r.tc : 0,
  }));
  const gr = ranks(rows.map((r) => -r.tc));
  const lr = ranks(rows.map((r) => -r.lc));
  rows.forEach((r, i) => {
    r.globalRank = gr[i];
    r.localRank = lr[i];
  });
  return rows;
}

/** Countries by first affiliation; SCP = single-country paper, MCP = multiple-country paper. */
export function countryTable(records) {
  const map = new Map();
  for (const r of records) {
    const c = r.countries[0];
    if (!c) continue;
    if (!map.has(c)) map.set(c, { country: c, documents: 0, scp: 0, mcp: 0, tc: 0, participations: 0 });
    const e = map.get(c);
    e.documents++;
    e.tc += r.tc;
    if (r.countries.length > 1) e.mcp++;
    else e.scp++;
  }
  for (const r of records)
    for (const c of r.countries) {
      if (!map.has(c)) map.set(c, { country: c, documents: 0, scp: 0, mcp: 0, tc: 0, participations: 0 });
      map.get(c).participations++;
    }
  return [...map.values()].map((e) => ({ ...e, mcpShare: e.documents ? e.mcp / e.documents : 0 }));
}

/**
 * Occurrences of each keyword in the chosen field (author keywords, index keywords or both), most frequent first.
 * @param {*} records
 * @param {*} [field='authorKeywords']
 */
export function keywordTable(records, field = 'authorKeywords') {
  const get = field === 'both' ? (r) => uniq([...r.authorKeywords, ...r.indexKeywords]) : (r) => r[field];
  const counts = countBy(records.flatMap(get));
  return [...counts].map(([keyword, occurrences]) => ({ keyword, occurrences })).sort((a, b) => b.occurrences - a.occurrences);
}
