// Lens.org CSV, Dimensions CSV and OpenAlex CSV/JSON exports.
// Column names vary between export versions, so each field is looked up from a list of candidates.
import { makeRecord } from '../model.js';
import { parseCsv, detectDelimiter } from '../csv.js';
import { splitList, toInt } from '../util.js';

function pick(rec, candidates) {
  for (const c of candidates) if (rec[c] !== undefined && rec[c] !== '') return rec[c];
  const keys = Object.keys(rec);
  for (const c of candidates) {
    const k = keys.find((x) => x.toLowerCase() === c.toLowerCase());
    if (k && rec[k] !== '') return rec[k];
  }
  return '';
}

/**
 * Reads a Lens.org CSV export into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseLensCsv(text, file = '') {
  const { records } = parseCsv(text);
  return records.map((r) => {
    const ps = pick(r, ['Start Page']);
    const pe = pick(r, ['End Page']);
    const rec = makeRecord(
      {
        title: pick(r, ['Title']),
        authors: splitList(pick(r, ['Author/s', 'Authors'])),
        year: toInt(pick(r, ['Publication Year'])),
        source: pick(r, ['Source Title']),
        doi: pick(r, ['DOI']),
        abstract: pick(r, ['Abstract']),
        authorKeywords: splitList(pick(r, ['Keywords'])),
        indexKeywords: splitList(pick(r, ['MeSH Terms', 'Fields of Study'])),
        references: splitList(pick(r, ['References'])),
        tc: toInt(pick(r, ['Citing Works Count', 'Scholarly Citation Count'])) ?? 0,
        affiliations: splitList(pick(r, ['Affiliations', 'Institutions'])),
        docType: pick(r, ['Publication Type']),
        language: pick(r, ['Language']),
        volume: pick(r, ['Volume']),
        issue: pick(r, ['Issue Number']),
        pages: ps ? (pe ? `${ps}-${pe}` : ps) : '',
      },
      'Lens',
      file,
    );
    rec.extId = pick(r, ['Lens ID']);
    return rec;
  });
}

/**
 * Reads a Dimensions CSV export into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseDimensionsCsv(text, file = '') {
  const firstLine = String(text).replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
  const skip = /^"?About the data/i.test(firstLine) ? 1 : 0;
  const body = String(text).replace(/^\uFEFF/, '');
  const { records } = parseCsv(text, { delimiter: detectDelimiter(skip ? body.slice(body.indexOf('\n') + 1) : body), skip });
  return records.map((r) => {
    const rec = makeRecord(
      {
        title: pick(r, ['Title']),
        authors: splitList(pick(r, ['Authors'])),
        year: toInt(pick(r, ['PubYear', 'Publication Year'])),
        source: pick(r, ['Source title', 'Anthology title']),
        doi: pick(r, ['DOI']),
        abstract: pick(r, ['Abstract']),
        authorKeywords: [],
        indexKeywords: splitList(pick(r, ['MeSH terms', 'Fields of Research (ANZSRC 2020)', 'Fields of Research'])),
        references: splitList(pick(r, ['Cited references', 'References'])),
        tc: toInt(pick(r, ['Times cited'])) ?? 0,
        affiliations: splitList(pick(r, ['Authors Affiliations', 'Authors (Raw Affiliation)'])),
        docType: pick(r, ['Publication Type']),
        language: '',
        volume: pick(r, ['Volume']),
        issue: pick(r, ['Issue']),
        pages: pick(r, ['Pagination']),
      },
      'Dimensions',
      file,
    );
    rec.extId = pick(r, ['Publication ID']);
    return rec;
  });
}

function shortOpenAlexId(s) {
  const m = String(s || '').match(/W\d+/);
  return m ? m[0] : '';
}

/**
 * Reads an OpenAlex CSV export into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseOpenAlexCsv(text, file = '') {
  // Two layouts: the older API-style columns (display_name, publication_year, ...) and the
  // openalex.org website export, which uses labels (Title, Author, Year, Cites, Work ID, ...).
  // Either can come back from a spreadsheet saved with semicolons, so the delimiter is detected.
  const { header, records: rows } = parseCsv(text);
  // Look each column up once by its lower-case name; a large export has thousands of rows.
  const lowerKeys = header.map((h) => h.toLowerCase());
  const records = rows.map((row) => {
    const o = {};
    header.forEach((h, i) => (o[lowerKeys[i]] = row[h]));
    return o;
  });
  const multi = (s) => splitList(s, /\|/);
  return records.map((r) => {
    const authors = multi(pick(r, ['authorships.author.display_name', 'author_names', 'authors', 'author']));
    const rec = makeRecord(
      {
        title: pick(r, ['display_name', 'title']),
        authors,
        year: toInt(pick(r, ['publication_year', 'year'])) ?? toInt(String(pick(r, ['publication_date', 'date'])).slice(0, 4)),
        source: pick(r, ['primary_location.source.display_name', 'host_venue.display_name', 'source_display_name', 'source']),
        doi: pick(r, ['doi']),
        abstract: pick(r, ['abstract']),
        authorKeywords: multi(pick(r, ['keywords.display_name', 'keywords', 'keyword'])),
        indexKeywords: multi(pick(r, ['topics.display_name', 'concepts.display_name', 'topic', 'concept'])),
        references: multi(pick(r, ['referenced_works', 'cites'])).map(shortOpenAlexId).filter(Boolean),
        tc: toInt(pick(r, ['cited_by_count', 'citation count'])) ?? 0,
        affiliations: multi(pick(r, ['authorships.institutions.display_name', 'authorships.raw_affiliation_strings', 'institution'])),
        docType: pick(r, ['type']),
        language: pick(r, ['language']),
        volume: pick(r, ['biblio.volume']),
        issue: pick(r, ['biblio.issue']),
        pages: pick(r, ['biblio.first_page']),
      },
      'OpenAlex',
      file,
    );
    const countries = multi(pick(r, ['authorships.countries', 'country'])).map(countryName);
    if (countries.length && !rec.countries.length) rec.countries = [...new Set(countries)];
    rec.extId = shortOpenAlexId(pick(r, ['id', 'work id']));
    return rec;
  });
}

function abstractFromIndex(inv) {
  if (!inv) return '';
  const words = [];
  for (const [w, pos] of Object.entries(inv)) for (const p of pos) words[p] = w;
  return words.filter(Boolean).join(' ');
}

const ISO = { US: 'USA', GB: 'United Kingdom', CN: 'China', VN: 'Vietnam', KR: 'South Korea', DE: 'Germany', FR: 'France', JP: 'Japan', AU: 'Australia', CA: 'Canada', NL: 'Netherlands', ES: 'Spain', IT: 'Italy', IN: 'India', BR: 'Brazil', TW: 'Taiwan', HK: 'Hong Kong', SG: 'Singapore', SE: 'Sweden', NO: 'Norway', FI: 'Finland', DK: 'Denmark', BE: 'Belgium', CH: 'Switzerland', AT: 'Austria', TR: 'Turkey', IR: 'Iran', ID: 'Indonesia', MY: 'Malaysia', TH: 'Thailand', PH: 'Philippines', ZA: 'South Africa', NZ: 'New Zealand', IE: 'Ireland', PT: 'Portugal', PL: 'Poland', RU: 'Russia', MX: 'Mexico', CL: 'Chile', SA: 'Saudi Arabia', AE: 'United Arab Emirates', IL: 'Israel', EG: 'Egypt', NG: 'Nigeria', PK: 'Pakistan', BD: 'Bangladesh' };

let regionNames = null;
function countryName(code) {
  const c = String(code || '').toUpperCase();
  if (ISO[c]) return ISO[c];
  try {
    regionNames ||= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(c) || c;
  } catch {
    return c;
  }
}

/**
 * Reads OpenAlex works in JSON (an array of works or an API page with a `results` array) into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseOpenAlexJson(text, file = '') {
  const data = JSON.parse(text);
  const works = Array.isArray(data) ? data : data.results || [];
  return works.map((w) => {
    const auths = w.authorships || [];
    const rec = makeRecord(
      {
        title: w.display_name || w.title || '',
        authors: auths.map((a) => a.author?.display_name).filter(Boolean),
        year: w.publication_year ?? null,
        source: w.primary_location?.source?.display_name || '',
        doi: w.doi || '',
        abstract: abstractFromIndex(w.abstract_inverted_index),
        authorKeywords: (w.keywords || []).map((k) => k.display_name || k.keyword).filter(Boolean),
        indexKeywords: (w.topics || w.concepts || []).map((k) => k.display_name).filter(Boolean),
        // bare OpenAlex ids, or reference strings written in when BiblioVALOR looked them up
        references: (w.referenced_works || []).map((r) => (/^(https?:\/\/openalex\.org\/)?W\d+$/i.test(String(r).trim()) ? shortOpenAlexId(r) : String(r).trim())).filter(Boolean),
        tc: w.cited_by_count ?? 0,
        affiliations: auths.flatMap((a) => (a.institutions || []).map((i) => (i.country_code ? `${i.display_name}, ${countryName(i.country_code)}` : i.display_name))).filter(Boolean),
        authorAffiliations: auths.flatMap((a) => (a.institutions || []).map((i) => ({ name: a.author?.display_name || '', aff: i.display_name || '' }))),
        orcids: auths.map((a) => a.author?.orcid).filter(Boolean),
        docType: w.type || '',
        language: w.language || '',
        volume: w.biblio?.volume || '',
        issue: w.biblio?.issue || '',
        pages: w.biblio?.first_page || '',
      },
      'OpenAlex',
      file,
    );
    const cc = [...new Set(auths.flatMap((a) => a.countries || []).map(countryName))];
    if (cc.length) rec.countries = cc;
    rec.extId = shortOpenAlexId(w.id);
    return rec;
  });
}
