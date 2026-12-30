// Any CSV or tab-separated table of bibliographic records, read by matching column names to fields.
// Used when a file is not one of the known exports, and as a rescue when a known export's columns
// have been renamed (a new export version, or a copy saved from a spreadsheet), so that a file is
// never refused just because one column name changed.
import { makeRecord } from '../model.js';
import { parseCsv } from '../csv.js';
import { splitList, toInt } from '../util.js';

/** Column names each field can come from, in order of preference. Compared without case, spaces or punctuation. */
export const FIELD_ALIASES = {
  title: ['title', 'article title', 'document title', 'ti', 'display_name', 'work title', 'item title', 'publication title of the item'],
  // the short form first: it matches what WoS plain text (AU) and Scopus give, so records from two exports meet
  authors: ['authors', 'au', 'author', 'author/s', 'author full names', 'af', 'author names', 'author_names', 'authorships.author.display_name', 'creators', 'creator'],
  year: ['year', 'publication year', 'publication_year', 'py', 'pubyear', 'pub year', 'year published', 'date', 'publication date', 'publication_date', 'date published', 'issued'],
  source: ['source title', 'source', 'journal', 'journal title', 'so', 'publication title', 'publication', 'journal/book', 'container title', 'source_display_name', 'primary_location.source.display_name', 'anthology title', 'venue'],
  doi: ['doi', 'di', 'digital object identifier'],
  abstract: ['abstract', 'ab', 'abstract note', 'description', 'summary'],
  authorKeywords: ['author keywords', 'keywords', 'keyword', 'de', 'manual tags', 'tags', 'subject', 'keywords.display_name'],
  indexKeywords: ['index keywords', 'keywords plus', 'id', 'mesh terms', 'mesh', 'concept', 'concepts', 'topic', 'topics', 'fields of study', 'fields of research', 'automatic tags', 'topics.display_name', 'concepts.display_name'],
  references: ['references', 'cited references', 'cr', 'cites', 'referenced_works', 'reference list', 'works cited'],
  tc: ['cited by', 'times cited', 'times cited, wos core', 'citation count', 'citations', 'tc', 'cited_by_count', 'scholarly citation count', 'citing works count', 'times cited, all databases', 'z9'],
  // Web of Science's "Addresses" (C1) names the country; its "Affiliations" column holds institution names only
  affiliations: ['c1', 'addresses', 'affiliations', 'affiliation', 'institution', 'institutions', 'authors affiliations', 'author affiliations', 'authorships.institutions.display_name'],
  docType: ['document type', 'type', 'publication type', 'item type', 'dt', 'pt'],
  language: ['language', 'language of original document', 'la'],
  volume: ['volume', 'vl', 'biblio.volume'],
  issue: ['issue', 'is', 'issue number', 'biblio.issue'],
  pages: ['pages', 'page', 'pagination', 'bp', 'page start', 'first page', 'biblio.first_page', 'art. no.'],
  country: ['country', 'countries', 'authorships.countries'],
  id: ['eid', 'ut', 'ut (unique wos id)', 'lens id', 'publication id', 'work id', 'pmid', 'accession number', 'key', 'id'],
};

const norm = (s) => String(s || '').toLowerCase().replace(/^\uFEFF/, '').replace(/[^a-z0-9]+/g, '');

/** Which column each field comes from, given a header row. Returns { field: columnName }. */
export function mapColumns(header) {
  const byNorm = new Map();
  for (const h of header) if (!byNorm.has(norm(h))) byNorm.set(norm(h), h);
  const used = new Set();
  const map = {};
  for (const [field, names] of Object.entries(FIELD_ALIASES)) {
    for (const n of names) {
      const col = byNorm.get(norm(n));
      if (col && !used.has(col)) {
        map[field] = col;
        used.add(col);
        break;
      }
    }
  }
  return map;
}

/** True when a header row looks like a table of bibliographic records: a title column and a year or author column. */
export function looksLikeRecordTable(header) {
  const m = mapColumns(header);
  return !!(m.title && (m.year || m.authors));
}

/** The separator used inside a cell for lists: "|" (OpenAlex), ";" (most exports) or ", " for authors as a last resort. */
function listSeparator(values) {
  const sample = values.filter(Boolean).slice(0, 200);
  const has = (re) => sample.filter((v) => re.test(v)).length;
  if (has(/\|/) > sample.length * 0.2) return /\|/;
  return /;/;
}

/** Read a table whose columns are matched by name. Returns { records, mapping, header }. */
export function parseRecordTable(text, file = '', db = 'Table') {
  const { header, records: rows } = parseCsv(text);
  const mapping = mapColumns(header);
  const get = (r, f) => (mapping[f] ? r[mapping[f]] ?? '' : '');
  const seps = {};
  for (const f of ['authors', 'authorKeywords', 'indexKeywords', 'references', 'affiliations', 'country']) seps[f] = listSeparator(rows.map((r) => get(r, f)));
  // "[Doe, J; Tran, M] Example Univ, Hanoi, Vietnam" (WoS addresses): the bracketed author names go
  const list = (r, f) => splitList(f === 'affiliations' ? String(get(r, f)).replace(/\[[^\]]*\]\s*/g, '') : get(r, f), seps[f]);
  const records = rows
    .filter((r) => get(r, 'title'))
    .map((r) => {
      const yearText = get(r, 'year');
      const rec = makeRecord(
        {
          title: get(r, 'title'),
          authors: list(r, 'authors'),
          year: toInt(String(yearText).match(/(1[5-9]|20)\d{2}/)?.[0] ?? ''),
          source: get(r, 'source'),
          doi: get(r, 'doi'),
          abstract: get(r, 'abstract'),
          authorKeywords: list(r, 'authorKeywords'),
          indexKeywords: list(r, 'indexKeywords'),
          references: list(r, 'references'),
          tc: toInt(get(r, 'tc')) ?? 0,
          affiliations: list(r, 'affiliations'),
          docType: get(r, 'docType'),
          language: get(r, 'language'),
          volume: get(r, 'volume'),
          issue: get(r, 'issue'),
          pages: get(r, 'pages'),
        },
        db,
        file,
      );
      const countries = list(r, 'country');
      if (countries.length && !rec.countries.length) rec.countries = [...new Set(countries)];
      const id = get(r, 'id');
      if (id) rec.extId = (String(id).match(/\bW\d+\b/) || [id])[0];
      return rec;
    });
  return { records, mapping, header };
}

/** A guess at which database a table came from, from its column names, for labels only. */
export function guessDatabase(header) {
  const h = header.map(norm);
  const has = (x) => h.includes(norm(x));
  if (has('EID') || has('Source title') && has('Cited by')) return 'Scopus';
  if (has('UT') || has('UT (Unique WOS ID)') || (has('TI') && has('SO'))) return 'WoS';
  if (has('Lens ID')) return 'Lens';
  if (has('Publication ID')) return 'Dimensions';
  if (has('Work ID') || has('publication_year')) return 'OpenAlex';
  if (has('PMID')) return 'PubMed';
  return 'Table';
}
