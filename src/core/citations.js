// Local citations: how often each paper is cited by the other papers in the data set.
// References are matched to records by DOI, by database id (OpenAlex, Lens), or by first author,
// year and a title, volume or page check.
import { normalizeDoi, normalizeText, stripAccents } from './util.js';

function refSurnameYear(ref) {
  const s = stripAccents(ref).toUpperCase();
  const year = (s.match(/\b(19|20)\d{2}\b/) || [])[0];
  const sur = (s.match(/^[\s*]*([A-Z'\-]+(?: [A-Z'\-]+)??)[ ,]/) || [])[1];
  return { year: year ? +year : null, surname: sur ? sur.split(' ')[0] : '' };
}

/**
 * Counts, for every record, how often it is cited by the other records in the data set (local citations, LC), and stores the count in `record.lc`. References are matched by DOI, by database id, or by first author and year with a title, volume or page check.
 * @param {*} records
 */
export function computeLocalCitations(records) {
  const byDoi = new Map();
  const byId = new Map();
  const bySurYear = new Map();
  for (const r of records) {
    if (r.doi) byDoi.set(r.doi, r);
    for (const id of [r.extId, ...(r.extIds || [])]) if (id) byId.set(id, r);
    const sur = (r.authors[0] || '').split(' ')[0];
    if (sur && r.year) {
      const k = `${sur}|${r.year}`;
      if (!bySurYear.has(k)) bySurYear.set(k, []);
      bySurYear.get(k).push(r);
    }
  }
  const titleHead = new Map(records.map((r) => [r.uid, normalizeText(r.title).split(' ').slice(0, 5).join(' ')]));
  let refsTotal = 0;
  let matched = 0;
  const lc = new Map(records.map((r) => [r.uid, 0]));
  const localRefs = new Map();
  for (const r of records) {
    const cited = new Set();
    for (const ref of r.references) {
      refsTotal++;
      let hit = null;
      const doi = normalizeDoi(ref);
      if (doi && byDoi.has(doi)) hit = byDoi.get(doi);
      if (!hit && byId.has(ref.trim())) hit = byId.get(ref.trim());
      if (!hit && !doi) {
        const { surname, year } = refSurnameYear(ref);
        const cands = bySurYear.get(`${surname}|${year}`) || [];
        if (cands.length) {
          const nref = normalizeText(ref);
          hit =
            cands.find((c) => titleHead.get(c.uid).length > 10 && nref.includes(titleHead.get(c.uid))) ||
            cands.find((c) => c.volume && c.pages && new RegExp(`\\bV${c.volume}\\b`).test(ref) && new RegExp(`\\bP${String(c.pages).split('-')[0]}\\b`).test(ref)) ||
            null;
        }
      }
      if (hit && hit.uid !== r.uid && !cited.has(hit.uid)) {
        cited.add(hit.uid);
        matched++;
        lc.set(hit.uid, lc.get(hit.uid) + 1);
      }
    }
    localRefs.set(r.uid, [...cited]);
  }
  const out = records.map((r) => ({ ...r, lc: lc.get(r.uid), localRefs: localRefs.get(r.uid) }));
  return { records: out, stats: { refsTotal, matched, papersWithRefs: records.filter((r) => r.references.length).length } };
}
