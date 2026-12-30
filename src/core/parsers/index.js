// Detect the export format of a file and parse it.
import { parseWosPlain, parseWosTab } from './wos.js';
import { parseScopusCsv } from './scopus.js';
import { parseBibtex } from './bibtex.js';
import { parsePubmed } from './pubmed.js';
import { parseLensCsv, parseDimensionsCsv, parseOpenAlexCsv, parseOpenAlexJson } from './other.js';
import { parseRecordTable, looksLikeRecordTable, guessDatabase, mapColumns } from './table.js';
import { parseCsvRows } from '../csv.js';

export const FORMATS = {
  'wos-plain': { label: 'Web of Science plain text', db: 'WoS', parse: parseWosPlain },
  'wos-tab': { label: 'Web of Science tab-delimited', db: 'WoS', parse: parseWosTab },
  'scopus-csv': { label: 'Scopus CSV', db: 'Scopus', parse: parseScopusCsv },
  'scopus-bib': { label: 'Scopus BibTeX', db: 'Scopus', parse: (t, f) => parseBibtex(t, f, 'Scopus') },
  bibtex: { label: 'BibTeX (other)', db: 'BibTeX', parse: (t, f) => parseBibtex(t, f, 'BibTeX') },
  pubmed: { label: 'PubMed MEDLINE', db: 'PubMed', parse: parsePubmed },
  'lens-csv': { label: 'Lens.org CSV', db: 'Lens', parse: parseLensCsv },
  'dimensions-csv': { label: 'Dimensions CSV', db: 'Dimensions', parse: parseDimensionsCsv },
  'openalex-csv': { label: 'OpenAlex CSV', db: 'OpenAlex', parse: parseOpenAlexCsv },
  'openalex-json': { label: 'OpenAlex JSON', db: 'OpenAlex', parse: parseOpenAlexJson },
  table: { label: 'Table (columns matched by name)', db: 'Table', parse: (t, f) => parseRecordTable(t, f, guessDatabase(headerOf(t))).records },
};

// Formats that are tables; if their usual columns are not found, columns are matched by name instead.
const TABULAR = new Set(['scopus-csv', 'lens-csv', 'dimensions-csv', 'openalex-csv', 'wos-tab']);

/** The header row of a table (the second line for Dimensions, which starts with a note). */
function headerOf(text) {
  const t = String(text).replace(/^\uFEFF/, '');
  const first = t.split(/\r?\n/, 1)[0];
  const body = /^"?About the data/i.test(first) ? t.slice(first.length + 1) : t;
  const nl = body.search(/\r?\n/);
  // read up to the first few lines so a header with a quoted line break is still whole
  return (parseCsvRows(nl > 0 ? body.slice(0, Math.min(body.length, 20000)) : body)[0] || []).map((h) => h.trim());
}

/** Guess the format from the file's first few kilobytes. Returns a FORMATS key or null. */
export function detectFormat(text, fileName = '') {
  const head = String(text).replace(/^\uFEFF/, '').slice(0, 6000);
  const trimmed = head.trimStart();
  const firstLine = trimmed.split(/\r?\n/, 1)[0];
  if (/^(FN |VR |PT [A-Z])/m.test(trimmed.slice(0, 200)) && /\nER\s*\n|\nER\s*$/m.test(text.slice(0, 200000))) return 'wos-plain';
  if (/^PMID- /m.test(trimmed.slice(0, 300))) return 'pubmed';
  if (/^[[{]/.test(trimmed) && /"(display_name|publication_year|authorships)"/.test(head)) return 'openalex-json';
  if (/^(%.*\n|\s)*@\w+\s*[{(]/.test(trimmed)) {
    return /scopus/i.test(head) || /source\s*=\s*\{Scopus\}/i.test(head) ? 'scopus-bib' : 'bibtex';
  }
  if (/^PT\t|\tAU\t.*\tTI\t/.test(firstLine) || (/\tTI\t/.test(firstLine) && /\tSO\t/.test(firstLine))) return 'wos-tab';
  if (/^"?About the data/i.test(firstLine)) return 'dimensions-csv';
  const lower = firstLine.toLowerCase();
  if (lower.includes('lens id')) return 'lens-csv';
  if (lower.includes('publication id') && lower.includes('dimensions')) return 'dimensions-csv';
  if (lower.includes('source title') && (lower.includes('eid') || lower.includes('cited by'))) return 'scopus-csv';
  if (lower.includes('publication_year') || lower.includes('authorships') || lower.includes('display_name')) return 'openalex-csv';
  // The openalex.org website export labels its columns (Title, Author, Year, Cites, Work ID, ...).
  const cols = new Set(firstLine.split(/[,;\t]/).map((c) => c.replace(/^\s*"|"\s*$/g, '').trim().toLowerCase()));
  if (cols.has('work id') && cols.has('title') && (cols.has('year') || cols.has('cites'))) return 'openalex-csv';
  if (/\.nbib$/i.test(fileName)) return 'pubmed';
  // Any other table of records (a renamed export, a reference manager's CSV): match its columns by name
  if (/[,;\t]/.test(firstLine) && looksLikeRecordTable(headerOf(head))) return 'table';
  return null;
}

/** Parse one file's text. Returns {format, label, records, warnings}. */
export function parseFile(text, fileName = '', forcedFormat = null) {
  const format = forcedFormat || detectFormat(text, fileName);
  if (!format) return { format: null, label: 'Unknown format', records: [], warnings: [`Could not recognise the format of ${fileName || 'this file'}.`] };
  const def = FORMATS[format];
  let records = def.parse(text, fileName);
  const warnings = [];
  let label = def.label;
  let usedFormat = format;
  // Rescue: a known table whose usual columns were not found (titles or years mostly missing) is read
  // again by matching column names, so a renamed column never loses the data silently.
  const titled = (rs) => rs.filter((r) => r.title).length;
  const dated = (rs) => rs.filter((r) => r.year).length;
  if (TABULAR.has(format) && (titled(records) < records.length * 0.5 || dated(records) < records.length * 0.5 || !records.length)) {
    const header = headerOf(text);
    const alt = parseRecordTable(text, fileName, def.db);
    if (titled(alt.records) + dated(alt.records) > titled(records) + dated(records)) {
      records = alt.records;
      usedFormat = 'table';
      label = `${def.label} (columns matched by name)`;
      warnings.push(`The usual ${def.label} columns were not all found, so columns were matched by name: ${describeMapping(alt.mapping)}. Please check that the fields look right.`);
    } else if (!records.length && header.length) warnings.push(`Column names found: ${header.slice(0, 15).join(', ')}${header.length > 15 ? ', …' : ''}.`);
  }
  if (usedFormat === 'table' && format === 'table') {
    const db = guessDatabase(headerOf(text));
    if (db !== 'Table') label = `${DB_NAMES[db] || db} table (columns matched by name)`;
    warnings.push(`Columns matched by name: ${describeMapping(mapColumns(headerOf(text)))}.`);
  }
  const n = records.length;
  const share = (fn) => (n ? records.filter(fn).length / n : 0);
  if (!n) warnings.push('No records were found in this file.');
  else {
    if (share((r) => !r.title) > 0.05) warnings.push(`${Math.round(share((r) => !r.title) * 100)}% of records have no title.`);
    if (share((r) => !r.year) > 0.05) warnings.push(`${Math.round(share((r) => !r.year) * 100)}% of records have no year.`);
    if (share((r) => r.references.length > 0) < 0.5 && def.db !== 'PubMed') warnings.push('Most records have no cited references, so local citations and citation-based checks will be weak. Export with "Full record and cited references" (WoS) or "References" ticked (Scopus).');
    if (share((r) => r.authorKeywords.length > 0) < 0.5) warnings.push('Most records have no author keywords.');
  }
  // Fields this file has none of, so a missing column is visible at once
  if (n) {
    const none = fieldCompleteness(records).filter((x) => x.share === 0).map((x) => x.field);
    if (none.length) warnings.push(`Not found in this file: ${none.join(', ')}.`);
  }
  return { format: usedFormat, label, records, warnings };
}

const DB_NAMES = { WoS: 'Web of Science', Scopus: 'Scopus', Lens: 'Lens.org', Dimensions: 'Dimensions', OpenAlex: 'OpenAlex', PubMed: 'PubMed' };
const FIELD_NAMES = { title: 'title', authors: 'authors', year: 'year', source: 'source', doi: 'DOI', abstract: 'abstract', authorKeywords: 'author keywords', indexKeywords: 'index keywords', references: 'references', tc: 'citations', affiliations: 'affiliations', docType: 'document type', id: 'record id' };
function describeMapping(m) {
  return Object.entries(FIELD_NAMES).filter(([f]) => m[f]).map(([f, name]) => `${name} from "${m[f]}"`).join('; ') || 'none';
}

/** Field completeness per database, for the upload report. */
export function fieldCompleteness(records) {
  const fields = [
    ['title', (r) => !!r.title],
    ['authors', (r) => r.authors.length > 0],
    ['year', (r) => !!r.year],
    ['source', (r) => !!r.source],
    ['DOI', (r) => !!r.doi],
    ['abstract', (r) => !!r.abstract],
    ['author keywords', (r) => r.authorKeywords.length > 0],
    ['index keywords', (r) => r.indexKeywords.length > 0],
    ['references', (r) => r.references.length > 0],
    ['affiliations', (r) => r.affiliations.length > 0],
    ['citations', (r) => r.tc > 0],
  ];
  return fields.map(([name, fn]) => ({ field: name, share: records.length ? records.filter(fn).length / records.length : 0 }));
}
