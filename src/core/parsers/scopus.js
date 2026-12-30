// Scopus CSV export.
import { makeRecord } from '../model.js';
import { parseCsv } from '../csv.js';
import { splitList, toInt } from '../util.js';

function col(rec, ...names) {
  for (const n of names) {
    for (const k of Object.keys(rec)) if (k.toLowerCase() === n.toLowerCase()) return rec[k];
  }
  return '';
}

/** Scopus "Authors" is "A; B" in new exports and "Hoang A.D., Nguyen T." in old ones. */
function splitScopusAuthors(s) {
  if (!s || /\[No author name available\]/i.test(s)) return [];
  if (s.includes(';')) return splitList(s);
  return splitList(s, /,\s*/);
}

/**
 * Split Scopus "References". Exports from 2025 on separate the authors inside a reference with
 * ";" too ("Chang C-Y.; Kuo S-Y.; Hwang G-H., Title, Source, 25, 1, pp. 15-27, (2022)"), so a plain
 * split on ";" cuts one reference into author fragments. In that format (references end with the
 * year in brackets), a fragment with no comma and no year is an author name and is joined to the
 * reference it opens. Older exports ("Shulman, L.S., Title (1986) ...") are split on ";" as before.
 */
export function splitScopusReferences(s) {
  const parts = splitList(s);
  const endsWithYear = (p) => /\((?:1[5-9]|20)\d{2}\)\s*$/.test(p);
  if (!parts.some(endsWithYear)) return parts;
  const isName = (p) => !p.includes(',') && !/\((?:1[5-9]|20)\d{2}\)/.test(p) && p.length <= 80;
  const out = [];
  let pending = [];
  for (const p of parts) {
    if (isName(p)) {
      pending.push(p);
      continue;
    }
    out.push(pending.length ? `${pending.join(', ')}, ${p}` : p);
    pending = [];
  }
  if (pending.length) out.push(pending.join(', '));
  return out;
}

/**
 * Reads a Scopus CSV export into records of the common data model, including references, affiliations and the EID.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseScopusCsv(text, file = '') {
  const { records } = parseCsv(text); // comma, or semicolon when saved from a spreadsheet
  return records.map((r) => {
    const full = splitList(col(r, 'Author full names')).map((x) => x.replace(/\s*\(\d+\)\s*$/, ''));
    const authors = splitScopusAuthors(col(r, 'Authors'));
    const ps = col(r, 'Page start');
    const pe = col(r, 'Page end');
    const f = {
      title: col(r, 'Title'),
      authors: full.length === authors.length && full.length ? full : authors,
      authorsFull: full.length ? full : authors,
      year: toInt(col(r, 'Year')),
      source: col(r, 'Source title'),
      doi: col(r, 'DOI'),
      abstract: /^\[no abstract available\]$/i.test(col(r, 'Abstract')) ? '' : col(r, 'Abstract'),
      authorKeywords: splitList(col(r, 'Author Keywords')),
      indexKeywords: splitList(col(r, 'Index Keywords')),
      references: splitScopusReferences(col(r, 'References')),
      tc: toInt(col(r, 'Cited by')) ?? 0,
      affiliations: splitList(col(r, 'Affiliations')),
      // "Murphy S., Univ Westbridge, Leeds, United Kingdom; Chen W., ..." names which authors work where
      authorAffiliations: splitList(col(r, 'Authors with affiliations')).map((x) => {
        const i = x.indexOf(',');
        return i > 0 ? { name: x.slice(0, i).trim(), aff: x.slice(i + 1).trim() } : null;
      }).filter((x) => x && x.aff),
      docType: col(r, 'Document Type'),
      language: col(r, 'Language of Original Document'),
      volume: col(r, 'Volume'),
      issue: col(r, 'Issue'),
      pages: ps ? (pe ? `${ps}-${pe}` : ps) : col(r, 'Art. No.'),
    };
    const rec = makeRecord(f, 'Scopus', file);
    rec.extId = col(r, 'EID');
    return rec;
  });
}
