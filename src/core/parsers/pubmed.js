// PubMed MEDLINE (.nbib / .txt) export. PubMed gives no citation counts or references.
import { makeRecord } from '../model.js';
import { toInt, uniq } from '../util.js';

/**
 * Reads a PubMed export in MEDLINE format into records of the common data model.
 * @param {*} text
 * @param {*} [file='']
 */
export function parsePubmed(text, file = '') {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  const recs = [];
  let cur = null;
  let tag = null;
  for (const line of lines) {
    const m = line.match(/^([A-Z]{2,4})\s*- (.*)$/);
    if (m) {
      tag = m[1];
      if (tag === 'PMID') {
        if (cur) recs.push(cur);
        cur = {};
      }
      if (!cur) cur = {};
      (cur[tag] ||= []).push(m[2].trim());
    } else if (/^\s{6}\S/.test(line) && cur && tag) {
      const arr = cur[tag];
      arr[arr.length - 1] += ' ' + line.trim();
    } else if (!line.trim()) {
      tag = null;
    }
  }
  if (cur) recs.push(cur);
  return recs.map((t) => {
    const one = (k) => (t[k] ? t[k][0] : '');
    const doiLine = [...(t.LID || []), ...(t.AID || [])].find((x) => /\[doi\]/.test(x)) || '';
    const rec = makeRecord(
      {
        title: one('TI').replace(/\.$/, ''),
        authors: t.FAU || t.AU || [],
        authorsFull: t.FAU || t.AU || [],
        year: toInt((one('DP').match(/\d{4}/) || [])[0]),
        source: one('JT') || one('TA'),
        doi: doiLine.replace(/\s*\[doi\]/, ''),
        abstract: one('AB'),
        authorKeywords: t.OT || [],
        indexKeywords: uniq((t.MH || []).map((x) => x.replace(/\*/g, '').split('/')[0].trim())),
        references: [],
        tc: 0,
        affiliations: uniq(t.AD || []),
        docType: (t.PT || []).includes('Review') ? 'Review' : (t.PT || [])[0] || '',
        language: one('LA'),
        volume: one('VI'),
        issue: one('IP'),
        pages: one('PG'),
      },
      'PubMed',
      file,
    );
    rec.extId = one('PMID');
    return rec;
  });
}
