// Web of Science exports: plain text (field-tagged) and tab-delimited.
import { makeRecord } from '../model.js';
import { parseCsvRows } from '../csv.js';
import { splitList, toInt } from '../util.js';

/** Turn a WoS tag map into common record fields. Values are arrays of lines. */
function fromTags(t) {
  const one = (k) => (t[k] ? t[k].join(' ').trim() : '');
  const list = (k) => (t[k] ? t[k] : []);
  const joinedList = (k, sep = /;/) => splitList((t[k] || []).join(' '), sep);
  // C1: each line one affiliation in plain text; tab-delimited joins with "; ["
  let affs = list('C1');
  if (affs.length === 1 && /;\s*\[/.test(affs[0])) affs = affs[0].split(/;\s*(?=\[)/);
  const aff = affs.map((a) => a.replace(/^\[[^\]]*\]\s*/, '').trim()).filter(Boolean);
  // "[Hansen, Emma; Reyes, Miguel] Univ ..." names which authors work where
  const authorAffiliations = [];
  for (const a of affs) {
    const m = a.match(/^\[([^\]]*)\]\s*(.+)$/);
    if (m) for (const name of m[1].split(';')) if (name.trim()) authorAffiliations.push({ name: name.trim(), aff: m[2].trim() });
  }
  let ea = null;
  const eaStr = one('EA');
  if (eaStr) {
    const m = eaStr.match(/(19|20)\d{2}/);
    if (m) ea = +m[0];
  }
  const orcids = joinedList('OI')
    .map((x) => (x.match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/) || [])[0])
    .filter(Boolean);
  const bp = one('BP');
  const ep = one('EP');
  return {
    title: one('TI'),
    authors: list('AU').length > 1 ? list('AU') : joinedList('AU'),
    authorsFull: list('AF').length > 1 ? list('AF') : joinedList('AF'),
    year: toInt(one('PY')) ?? ea,
    earlyAccessYear: ea,
    source: one('SO'),
    doi: one('DI'),
    abstract: one('AB'),
    authorKeywords: joinedList('DE'),
    indexKeywords: joinedList('ID'),
    references: list('CR').length > 1 ? list('CR') : joinedList('CR'),
    tc: toInt(one('TC')) ?? toInt(one('Z9')) ?? 0,
    affiliations: aff,
    authorAffiliations,
    orcids,
    docType: one('DT'),
    language: one('LA'),
    volume: one('VL'),
    issue: one('IS'),
    pages: bp ? (ep ? `${bp}-${ep}` : bp) : one('AR'),
    extId: one('UT'),
  };
}

/**
 * Reads a Web of Science plain-text export (tagged fields) into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseWosPlain(text, file = '') {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  const records = [];
  let cur = null;
  let tag = null;
  for (const line of lines) {
    if (/^ER\s*$/.test(line)) {
      if (cur) records.push(cur);
      cur = null;
      tag = null;
      continue;
    }
    if (/^(FN|VR|EF)\b/.test(line)) continue;
    const m = line.match(/^([A-Z][A-Z0-9])(?: (.*))?$/);
    if (m) {
      tag = m[1];
      if (!cur) cur = {};
      (cur[tag] ||= []).push((m[2] || '').trim());
    } else if (/^ {2,3}\S/.test(line) && cur && tag) {
      cur[tag].push(line.trim());
    }
  }
  if (cur && Object.keys(cur).length) records.push(cur);
  return records.map((t) => {
    const f = fromTags(t);
    const r = makeRecord(f, 'WoS', file);
    r.extId = f.extId;
    return r;
  });
}

/**
 * Reads a Web of Science tab-delimited export into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parseWosTab(text, file = '') {
  const rows = parseCsvRows(String(text).replace(/^\uFEFF/, ''), '\t');
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim());
  return rows.slice(1).map((row) => {
    const t = {};
    header.forEach((h, i) => {
      const v = (row[i] || '').trim();
      if (v) t[h] = [v];
    });
    const f = fromTags(t);
    const r = makeRecord(f, 'WoS', file);
    r.extId = f.extId;
    return r;
  });
}
