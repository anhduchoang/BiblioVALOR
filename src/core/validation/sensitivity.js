// Source and threshold sensitivity: do rankings and maps hold when the database or the
// occurrence threshold changes? Rank agreement is measured with Kendall's tau-b.
import { kendallTauB } from '../stats.js';
import { countBy, mean } from '../util.js';
import { itemsPerDoc, buildNetwork } from '../network/graph.js';
import { strength } from '../network/centrality.js';
import { DEFAULT_NETWORK } from '../network/analysis.js';
import { flagFrom, FLAG } from './flags.js';

function rankAgreement(mapA, mapB, top = 20) {
  const topA = [...mapA].sort((x, y) => y[1] - x[1]).slice(0, top).map((x) => x[0]);
  const topB = [...mapB].sort((x, y) => y[1] - x[1]).slice(0, top).map((x) => x[0]);
  const union = [...new Set([...topA, ...topB])];
  const a = union.map((k) => mapA.get(k) || 0);
  const b = union.map((k) => mapB.get(k) || 0);
  const t10A = new Set(topA.slice(0, 10));
  const overlap10 = topB.slice(0, 10).filter((k) => t10A.has(k)).length;
  return { tau: union.length > 2 ? kendallTauB(a, b) : NaN, overlap10, onlyInFirst: topA.slice(0, 10).filter((k) => !topB.includes(k)), onlyInSecond: topB.slice(0, 10).filter((k) => !topA.includes(k)) };
}

/** Rankings of authors (by documents and by citations) and keywords per database versus merged data. */
export function sourceSensitivity(records, { minRecords = 10, keywordField = 'authorKeywords' } = {}) {
  const dbs = [...new Set(records.flatMap((r) => r.sources))];
  if (dbs.length < 2) return { rows: [], flag: FLAG.CHECK, summary: 'Only one database was uploaded, so results cannot be compared across sources. Upload a second export (for example Scopus beside WoS) to run this check.' };
  const authorDocs = (recs) => countBy(recs.flatMap((r) => r.authors));
  const authorCites = (recs, db) => {
    const m = new Map();
    for (const r of recs) for (const a of r.authors) m.set(a, (m.get(a) || 0) + (db ? r.tcBySource[db] ?? 0 : r.tc));
    return m;
  };
  const kw = (recs) => countBy(recs.flatMap((r) => (keywordField === 'both' ? [...r.authorKeywords, ...r.indexKeywords] : r[keywordField])));
  const mergedDocs = authorDocs(records);
  const mergedCites = authorCites(records);
  const mergedKw = kw(records);
  const rows = [];
  for (const db of dbs) {
    const sub = records.filter((r) => r.sources.includes(db));
    if (sub.length < minRecords) continue;
    const p = rankAgreement(authorDocs(sub), mergedDocs);
    const c = rankAgreement(authorCites(sub, db), mergedCites);
    const k = rankAgreement(kw(sub), mergedKw);
    rows.push({ database: db, records: sub.length, shareOfMerged: sub.length / records.length, authorsByDocuments: p, authorsByCitations: c, keywords: k });
  }
  const taus = rows.flatMap((r) => [r.authorsByDocuments.tau, r.authorsByCitations.tau, r.keywords.tau]).filter(Number.isFinite);
  const minTau = taus.length ? Math.min(...taus) : NaN;
  const flag = flagFrom(minTau, 0.7, 0.4);
  return {
    rows,
    minTau,
    flag,
    summary: rows.length
      ? `Compared each database with the merged data. The lowest rank agreement is Kendall's tau ${minTau.toFixed(2)}${flag === FLAG.HOLDS ? ', so the main rankings hold whatever the source.' : ', so some rankings depend on which database is used; the lists below show which names move.'}`
      : 'No database had enough records for a comparison.',
  };
}

/** Keyword map at different occurrence thresholds: does the ranking of central terms hold? */
export function thresholdSensitivity(records, netSettings = {}, deltas = [-1, 1, 2]) {
  const s = { ...DEFAULT_NETWORK, ...netSettings };
  const docs = itemsPerDoc(records, s.field);
  const base = buildNetwork(docs, s);
  const baseStr = new Map(base.labels.map((l, i) => [l, strength(base.raw)[i]]));
  const rows = [];
  for (const d of deltas) {
    const m = s.minOcc + d;
    if (m < 1) continue;
    const g = buildNetwork(docs, { ...s, minOcc: m });
    const str = strength(g.raw);
    const map = new Map(g.labels.map((l, i) => [l, str[i]]));
    const common = base.labels.filter((l) => map.has(l));
    const tau = common.length > 2 ? kendallTauB(common.map((l) => baseStr.get(l)), common.map((l) => map.get(l))) : NaN;
    rows.push({ minOcc: m, nodes: g.labels.length, commonNodes: common.length, tau });
  }
  const taus = rows.map((r) => r.tau).filter(Number.isFinite);
  const flag = flagFrom(taus.length ? Math.min(...taus) : NaN, 0.7, 0.4);
  return { base: { minOcc: s.minOcc, nodes: base.labels.length }, rows, flag, summary: `Ranking of terms by link strength compared with min occurrences ${s.minOcc}: mean Kendall's tau ${mean(taus).toFixed(2)}.` };
}
