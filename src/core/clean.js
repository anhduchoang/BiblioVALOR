// Cleaning: keyword thesaurus with suggested merges, document types, retractions, year checks.
import { stripAccents, countBy } from './util.js';

/** Tidy one keyword without changing its meaning. */
export function tidyKeyword(k) {
  return stripAccents(String(k))
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d"]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/^[\s'.,;:]+|[\s'.,;:]+$/g, '')
    .trim();
}

const UK_US = [
  [/our\b/g, 'or'], // behaviour, colour, labour, favour
  [/isation/g, 'ization'],
  [/ise\b/g, 'ize'],
  [/ised\b/g, 'ized'],
  [/ising\b/g, 'izing'],
  [/yse\b/g, 'yze'],
  [/tre\b/g, 'ter'], // centre, metre
  [/programme/g, 'program'],
  [/elling\b/g, 'eling'],
  [/elled\b/g, 'eled'],
];

function stem(token) {
  let t = token.replace(/'s$|s'$|'$/, '');
  if (/ies$/.test(t) && t.length > 4) t = t.replace(/ies$/, 'y');
  else if (/(ss|us|is)$/.test(t)) {
    /* keep: process, status, analysis */
  } else if (/s$/.test(t) && t.length > 3) t = t.slice(0, -1);
  return t;
}

/** A matching key: variants that share it are proposed for merging. */
export function variantKey(k) {
  let t = tidyKeyword(k)
    .replace(/\s*\([^)]*\)\s*/g, ' ') // "lesson study (LS)" -> "lesson study"
    .replace(/[-/_]+/g, ' ')
    .replace(/'/g, '')
    .trim();
  for (const [re, rep] of UK_US) t = t.replace(re, rep);
  return t
    .split(/\s+/)
    .map(stem)
    .join(' ');
}

/**
 * Suggest keyword merges from the records. Returns [{target, variants:[{term,count}], reasons:[]}].
 * The most frequent variant becomes the target; the user accepts or edits each suggestion.
 */
export function suggestMerges(records, fields = ['authorKeywords', 'indexKeywords']) {
  const counts = countBy(records.flatMap((r) => fields.flatMap((f) => r[f].map(tidyKeyword))).filter(Boolean));
  const groups = new Map();
  for (const [term, count] of counts) {
    const key = variantKey(term);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ term, count });
  }
  const out = [];
  for (const variants of groups.values()) {
    if (variants.length < 2) continue;
    variants.sort((a, b) => b.count - a.count || a.term.length - b.term.length);
    const target = variants[0].term;
    const reasons = new Set();
    for (const v of variants.slice(1)) {
      if (/\(/.test(v.term) || /\(/.test(target)) reasons.add('acronym in brackets');
      if (/[-/]/.test(v.term) !== /[-/]/.test(target)) reasons.add('hyphen or space');
      if (v.term.replace(/s\b/g, '') === target.replace(/s\b/g, '') || /'/.test(v.term)) reasons.add('singular or plural');
      if (/our\b|is(e|ation)/.test(v.term + target)) reasons.add('UK or US spelling');
    }
    if (!reasons.size) reasons.add('same word stems');
    out.push({ target, variants, reasons: [...reasons] });
  }
  return out.sort((a, b) => b.variants.reduce((s, v) => s + v.count, 0) - a.variants.reduce((s, v) => s + v.count, 0));
}

const DOC_TYPES = [
  [/retract/i, 'Retracted'],
  [/erratum|correction/i, 'Correction'],
  [/review/i, 'Review'],
  [/proceedings|conference/i, 'Proceedings Paper'],
  [/book chapter|incollection|inbook|book-chapter/i, 'Book Chapter'],
  [/^book$/i, 'Book'],
  [/editorial/i, 'Editorial'],
  [/letter/i, 'Letter'],
  [/note/i, 'Note'],
  [/article|journal-article|journal article/i, 'Article'],
];

/**
 * Maps a database document type (for example "Article; Early Access" or "ar") to one of the harmonised types used across databases, or capitalises it when no rule fits.
 * @param {*} dt
 */
export function harmonizeDocType(dt) {
  const s = String(dt || '').trim();
  if (!s) return 'Unknown';
  for (const [re, label] of DOC_TYPES) if (re.test(s)) return label;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/**
 * Tells whether a record is a retraction or a retracted item, from its document type or title.
 * @param {*} r
 */
export function isRetracted(r) {
  return /^retracted\b|\(retracted article\)|retraction note/i.test(r.title) || /retract/i.test(r.docType);
}

/**
 * Apply the thesaurus and cleaning settings, returning new records (the originals are kept).
 * thesaurus: { keywords: {variant: target}, removeKeywords: string[], authors: {variant: target} }
 */
export function applyCleaning(records, thesaurus = {}) {
  const kw = new Map(Object.entries(thesaurus.keywords || {}).map(([k, v]) => [tidyKeyword(k), tidyKeyword(v)]));
  const remove = new Set((thesaurus.removeKeywords || []).map(tidyKeyword));
  const au = new Map(Object.entries(thesaurus.authors || {}));
  const mapKw = (list) => {
    const out = [];
    const seen = new Set();
    for (const k of list) {
      let t = tidyKeyword(k);
      if (kw.has(t)) t = kw.get(t);
      if (!t || remove.has(t) || seen.has(t)) continue;
      seen.add(t);
      out.push(t);
    }
    return out;
  };
  return records.map((r) => ({
    ...r,
    authorKeywords: mapKw(r.authorKeywords),
    indexKeywords: mapKw(r.indexKeywords),
    authors: [...new Set(r.authors.map((a) => au.get(a) || a))],
    docType: harmonizeDocType(r.docType),
    retracted: isRetracted(r),
  }));
}

/** Records whose early-access year differs from the issue year. */
export function yearMismatches(records) {
  return records.filter((r) => r.earlyAccessYear && r.year && r.earlyAccessYear !== r.year);
}

/** Similar author keys that may be one person (same surname, one set of initials starts the other). */
export function suggestAuthorMerges(records) {
  const counts = countBy(records.flatMap((r) => r.authors));
  const bySurname = new Map();
  for (const a of counts.keys()) {
    const [sur, ini = ''] = a.split(/ (?=[A-Z]+$)/);
    if (!bySurname.has(sur)) bySurname.set(sur, []);
    bySurname.get(sur).push({ key: a, ini, count: counts.get(a) });
  }
  const out = [];
  for (const [sur, list] of bySurname) {
    if (list.length < 2) continue;
    for (const x of list)
      for (const y of list) {
        if (x === y || !x.ini || !y.ini) continue;
        if (y.ini.length > x.ini.length && y.ini.startsWith(x.ini)) out.push({ variant: x.key, target: y.key, counts: [x.count, y.count], surname: sur });
      }
  }
  return out;
}
