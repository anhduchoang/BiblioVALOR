// BibTeX exports (Scopus, WoS and reference managers).
import { makeRecord } from '../model.js';
import { splitList, toInt } from '../util.js';

/** Split BibTeX text into entries of {type, key, fields}. Handles nested braces and quotes. */
export function parseBibtexEntries(text) {
  const s = String(text).replace(/^\uFEFF/, '');
  const entries = [];
  let i = 0;
  while (i < s.length) {
    const at = s.indexOf('@', i);
    if (at < 0) break;
    const open = s.slice(at).search(/[{(]/);
    if (open < 0) break;
    const type = s.slice(at + 1, at + open).trim().toLowerCase();
    let j = at + open + 1;
    let depth = 1;
    const start = j;
    while (j < s.length && depth > 0) {
      if (s[j] === '{' || s[j] === '(') depth++;
      else if (s[j] === '}' || s[j] === ')') depth--;
      j++;
    }
    const body = s.slice(start, j - 1);
    i = j;
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;
    const comma = body.indexOf(',');
    const key = body.slice(0, comma).trim();
    const fields = {};
    let k = comma + 1;
    while (k < body.length) {
      const m = body.slice(k).match(/^\s*([A-Za-z0-9_\-:.]+)\s*=\s*/);
      if (!m) break;
      const name = m[1].toLowerCase();
      k += m[0].length;
      let value = '';
      if (body[k] === '{') {
        let d = 1;
        let p = k + 1;
        while (p < body.length && d > 0) {
          if (body[p] === '{') d++;
          else if (body[p] === '}') d--;
          p++;
        }
        value = body.slice(k + 1, p - 1);
        k = p;
      } else if (body[k] === '"') {
        let p = k + 1;
        while (p < body.length && !(body[p] === '"' && body[p - 1] !== '\\')) p++;
        value = body.slice(k + 1, p);
        k = p + 1;
      } else {
        const p = body.slice(k).search(/[,\n]/);
        value = body.slice(k, p < 0 ? undefined : k + p);
        k = p < 0 ? body.length : k + p;
      }
      fields[name] = value.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
      const next = body.slice(k).search(/,/);
      k = next < 0 ? body.length : k + next + 1;
    }
    entries.push({ type, key, fields });
  }
  return entries;
}

const TYPE_MAP = { article: 'Article', inproceedings: 'Proceedings Paper', conference: 'Proceedings Paper', book: 'Book', incollection: 'Book Chapter', inbook: 'Book Chapter', phdthesis: 'Thesis', misc: 'Other' };

/**
 * Reads a BibTeX export (Scopus or another source) into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 * @param {*} [db='BibTeX']
 */
export function parseBibtex(text, file = '', db = 'BibTeX') {
  return parseBibtexEntries(text).map(({ type, fields: f }) => {
    const authors = splitList(f.author || '', /\s+and\s+/i);
    const tcMatch = (f.note || '').match(/cited by:?\s*(\d+)/i);
    const rec = makeRecord(
      {
        title: f.title,
        authors,
        authorsFull: authors,
        year: toInt(f.year) ?? toInt(String(f.date || '').match(/(1[5-9]|20)\d{2}/)?.[0] ?? ''), // biblatex writes date = {2020-03}
        source: f.journal || f.journaltitle || f.booktitle || f.publisher || '',
        doi: f.doi,
        abstract: f.abstract,
        authorKeywords: splitList(f.author_keywords || f.keywords || '', /[;,]/),
        indexKeywords: splitList(f['keywords-plus'] || f.index_keywords || '', /[;,]/),
        references: splitList(f.references || f['cited-references'] || f.cited_references || '', /;\s*|\n/),
        tc: toInt(f['times-cited']) ?? (tcMatch ? +tcMatch[1] : 0),
        affiliations: splitList(f.affiliations || f.affiliation || '', /;/),
        docType: f.document_type || f.type || TYPE_MAP[type] || type,
        language: f.language || '',
        volume: f.volume || '',
        issue: f.number || '',
        pages: f.pages || '',
      },
      db,
      file,
    );
    return rec;
  });
}
