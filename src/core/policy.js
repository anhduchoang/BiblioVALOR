// Policy uptake data that users fill in themselves: export the merged records with empty
// policy uptake columns, let the user fill them, and read the file back.
import { toCsv, parseCsv } from './csv.js';
import { normalizeDoi, normalizeText } from './util.js';

/** Columns users can add for policy uptake. All are counts except level and source, which are text. */
export const POLICY_COLUMNS = [
  { key: 'policy_mentions', label: 'Policy mentions', help: 'Times the document is cited or mentioned in policy documents.', numeric: true, default: true },
  { key: 'policy_documents', label: 'Distinct policy documents', help: 'Number of different policy documents that cite it.', numeric: true, default: true },
  { key: 'policy_bodies', label: 'Distinct policy bodies', help: 'Number of different governments, agencies or organisations that cite it.', numeric: true, default: true },
  { key: 'policy_level', label: 'Highest policy level', help: 'Text: local, national or international.', numeric: false, default: false },
  { key: 'policy_source', label: 'Where the counts come from', help: 'Text: for example Overton, Altmetric, or your own search.', numeric: false, default: false },
];

const META = [
  { key: 'bibliovalor_id', label: 'bibliovalor_id', get: (r) => r.uid },
  { key: 'doi', label: 'doi', get: (r) => r.doi || '' },
  { key: 'title', label: 'title', get: (r) => r.title },
  { key: 'year', label: 'year', get: (r) => r.year ?? '' },
  { key: 'authors', label: 'authors', get: (r) => r.authors.join('; ') },
  { key: 'source', label: 'source', get: (r) => r.source },
  { key: 'databases', label: 'databases', get: (r) => (r.sources || [r.db]).join('; ') },
  { key: 'document_type', label: 'document_type', get: (r) => r.docType || '' },
  { key: 'citations', label: 'citations', get: (r) => r.tc ?? 0 },
  { key: 'author_keywords', label: 'author_keywords', get: (r) => r.authorKeywords.join('; ') },
  { key: 'affiliations', label: 'affiliations', get: (r) => r.affiliations.join('; ') },
];

/**
 * The merged records as one CSV. With policyColumns, empty columns are added for the user to fill;
 * values already loaded (prefill: Map uid -> {column: value}) are written in so nothing is lost.
 */
export function mergedExport(records, { policyColumns = [], prefill = null } = {}) {
  const cols = [...META];
  for (const key of policyColumns) {
    const c = POLICY_COLUMNS.find((x) => x.key === key) || { key, label: key };
    cols.push({ key: c.key, label: c.key, get: (r) => prefill?.get(r.uid)?.[c.key] ?? '' });
  }
  return toCsv(records, cols);
}

const ID_COL = /^(bibliovalor[_ ]?id|uid|id|record[_ ]?id)$/i;
const SKIP = /^(doi|title|year|authors?|source|databases?|document[_ ]?type|citations|author[_ ]?keywords|affiliations|abstract)$/i;

/**
 * Read a filled file back. Works with the exported file and with any CSV that has a DOI or title
 * column. Returns the rows, the policy columns found, and which of them hold numbers.
 */
export function parsePolicyTable(text) {
  const { header, records: raw } = parseCsv(text);
  const warnings = [];
  const idCol = header.find((h) => ID_COL.test(h.trim()));
  const doiCol = header.find((h) => /doi/i.test(h));
  const titleCol = header.find((h) => /^title$/i.test(h.trim()));
  const yearCol = header.find((h) => /^year$/i.test(h.trim()));
  if (!idCol && !doiCol && !titleCol) warnings.push('The file needs a bibliovalor_id, DOI or title column so its rows can be matched to documents.');
  const valueCols = header.filter((h) => h && h !== idCol && h !== doiCol && h !== titleCol && h !== yearCol && !SKIP.test(h.trim()));
  const num = (v) => {
    const t = String(v ?? '').trim();
    if (!t) return null;
    const n = Number(t.replace(/,/g, ''));
    return Number.isFinite(n) ? n : NaN;
  };
  const numeric = valueCols.filter((c) => {
    const vals = raw.map((r) => num(r[c])).filter((v) => v !== null);
    return vals.length > 0 && vals.every((v) => !Number.isNaN(v));
  });
  const rows = raw.map((r) => ({
    id: idCol ? String(r[idCol] || '').trim() : '',
    doi: doiCol ? normalizeDoi(r[doiCol]) : '',
    title: titleCol ? r[titleCol] : '',
    year: yearCol ? Number(r[yearCol]) || null : null,
    values: Object.fromEntries(valueCols.map((c) => [c, numeric.includes(c) ? num(r[c]) : String(r[c] ?? '').trim()])),
  }));
  const filled = rows.filter((r) => numeric.some((c) => r.values[c] != null)).length;
  if (!numeric.length) warnings.push('No column with numbers was found besides the document details. Fill in at least one count column, such as policy_mentions.');
  return { rows, columns: valueCols, numeric, filled, warnings };
}

/**
 * Match rows to records (by BiblioVALOR id, then DOI, then title and year) and build the
 * policy uptake value per record for one measure column. Empty cells count as not filled.
 */
export function resolvePolicy(records, table, measure) {
  const byUid = new Map(records.map((r) => [r.uid, r]));
  const byDoi = new Map(records.filter((r) => r.doi).map((r) => [r.doi, r]));
  const byTitle = new Map(records.map((r) => [normalizeText(r.title), r]));
  const map = {};
  const values = new Map();
  let matched = 0;
  let unmatched = 0;
  let filled = 0;
  for (const row of table.rows || []) {
    const r = (row.id && byUid.get(row.id)) || (row.doi && byDoi.get(row.doi)) || (row.title && byTitle.get(normalizeText(row.title)));
    if (!r || (row.year && r.year && row.year !== r.year && !(row.id || row.doi))) {
      unmatched++;
      continue;
    }
    matched++;
    values.set(r.uid, row.values);
    const v = row.values[measure];
    if (typeof v === 'number' && Number.isFinite(v)) {
      map[r.uid] = v;
      filled++;
    }
  }
  return { map, values, matched, unmatched, filled };
}
