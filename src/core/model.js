// The common record that every parser produces. Field names follow plain English;
// the WoS tag that inspired each field is noted for users who know bibliometrix.
import { normalizeAuthor, countryOf, institutionOf } from './names.js';
import { normalizeDoi, uniq } from './util.js';

/**
 * @typedef {Object} BibRecord
 * @property {string} uid            internal id
 * @property {string} db             database the record came from (WoS, Scopus, ...)
 * @property {string[]} sources      databases holding the record after merging
 * @property {string} file           file name it was read from
 * @property {string} title          TI
 * @property {string[]} authors      AU, normalized "SURNAME INITIALS"
 * @property {string[]} authorsFull  AF, as written
 * @property {number|null} year      PY (issue year)
 * @property {number|null} earlyAccessYear  EA year when the database gives one
 * @property {string} source         SO, journal or book title, upper case
 * @property {string} doi            DI, bare lower case
 * @property {string} abstract       AB
 * @property {string[]} authorKeywords DE
 * @property {string[]} indexKeywords  ID (Keywords Plus, Scopus index keywords, MeSH)
 * @property {string[]} references   CR, raw reference strings
 * @property {number} tc             TC, citations reported by the database
 * @property {Object<string,number>} tcBySource
 * @property {string[]} affiliations C1
 * @property {string[]} countries    one per affiliation found
 * @property {string[]} institutions one per affiliation found
 * @property {Array<{author: string, institution: string}>} authorAffiliations  which author works where, when the export says
 * @property {string[]} orcids
 * @property {string} docType        DT, harmonised later
 * @property {string} language       LA
 * @property {string} volume
 * @property {string} issue
 * @property {string} pages
 * @property {Object<string,string>} provenance  which database supplied each field after merging
 */

let counter = 0;

/**
 * Builds a record in the common data model from the fields one parser read, the database name and the file name. Author names are normalised and a unique id is assigned.
 * @param {*} fields
 * @param {*} db
 * @param {*} file
 */
export function makeRecord(fields, db, file) {
  const authorsFull = (fields.authorsFull || fields.authors || []).map((a) => String(a).trim()).filter(Boolean);
  const authorsRaw = fields.authors && fields.authors.length ? fields.authors : authorsFull;
  const authors = authorsRaw.map(normalizeAuthor).filter(Boolean);
  const affiliations = (fields.affiliations || []).map((a) => String(a).trim()).filter(Boolean);
  const rec = {
    uid: `${db}-${++counter}`,
    db,
    sources: [db],
    file: file || '',
    title: (fields.title || '').replace(/\s+/g, ' ').trim(),
    authors,
    authorsFull,
    year: Number.isFinite(fields.year) ? fields.year : null,
    earlyAccessYear: Number.isFinite(fields.earlyAccessYear) ? fields.earlyAccessYear : null,
    source: (fields.source || '').replace(/\s+/g, ' ').trim().toUpperCase(),
    doi: normalizeDoi(fields.doi),
    abstract: (fields.abstract || '').replace(/\s+/g, ' ').trim(),
    authorKeywords: uniq((fields.authorKeywords || []).map((k) => k.trim()).filter(Boolean)),
    indexKeywords: uniq((fields.indexKeywords || []).map((k) => k.trim()).filter(Boolean)),
    references: (fields.references || []).map((r) => r.trim()).filter(Boolean),
    tc: Number.isFinite(fields.tc) ? fields.tc : 0,
    tcBySource: {},
    affiliations,
    countries: uniq(affiliations.map(countryOf).filter(Boolean)),
    institutions: uniq(affiliations.map(institutionOf).filter(Boolean)),
    authorAffiliations: (fields.authorAffiliations || []).map((x) => ({ author: normalizeAuthor(x.name), institution: institutionOf(x.aff) })).filter((x) => x.author && x.institution),
    orcids: fields.orcids || [],
    docType: (fields.docType || '').trim(),
    language: (fields.language || '').trim(),
    volume: fields.volume || '',
    issue: fields.issue || '',
    pages: fields.pages || '',
    provenance: {},
  };
  rec.tcBySource[db] = rec.tc;
  return rec;
}

/** Reset the uid counter (tests). */
export function resetUids() {
  counter = 0;
}
