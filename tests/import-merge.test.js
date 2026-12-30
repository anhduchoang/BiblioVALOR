import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSample, answerKey } from './helpers.js';
import { parseFile, detectFormat } from '../src/core/parsers/index.js';
import { normalizeAuthor, countryOf } from '../src/core/names.js';
import { parseCsv, toCsv } from '../src/core/csv.js';

const S = loadSample();
const key = answerKey();

test('formats are detected and every record is read', () => {
  assert.equal(S.wos.format, 'wos-plain');
  assert.equal(S.wos.records.length, key.wosRecords);
  assert.equal(S.scopus.format, 'scopus-csv');
  assert.equal(S.scopus.records.length, key.scopusRecords);
  assert.deepEqual(S.wos.warnings, ['Not found in this file: index keywords.']); // the synthetic WoS file has no Keywords Plus
});

test('merging finds the planted duplicates, including those without DOI', () => {
  assert.equal(S.merged.records.length, key.totalUniquePapers);
  const r = S.merged.report;
  assert.equal(r.matchedAcrossByDoi + r.matchedAcrossByTitle, key.overlapping);
  assert.ok(r.matchedAcrossByTitle >= key.overlappingWithoutDoiInScopus);
});

test('uncertain pairs are not merged without a decision', () => {
  for (const p of S.merged.reviewPairs) assert.notEqual(p.decision, 'merged');
});

test('accepting a review pair merges it', async () => {
  const { mergeRecords } = await import('../src/core/merge.js');
  const all = [...S.wos.records, ...S.scopus.records];
  const pair = S.merged.reviewPairs[0];
  if (!pair) return;
  const m = mergeRecords(all, { acceptedPairs: new Set([pair.key]) });
  assert.equal(m.records.length, S.merged.records.length - 1);
});

test('author names are normalised from several styles', () => {
  assert.equal(normalizeAuthor('Hoang, Anh Duc'), 'HOANG AD');
  assert.equal(normalizeAuthor('Hoang A.D.'), 'HOANG AD');
  assert.equal(normalizeAuthor('van der Berg, Jan'), 'VAN DER BERG J');
});

test('countries are read from affiliations', () => {
  assert.equal(countryOf('Harvard Univ, Boston, MA 02115 USA.'), 'USA');
  assert.equal(countryOf('Univ Danang, Da Nang, Vietnam'), 'Vietnam');
  assert.ok(S.records.every((r) => r.countries.length > 0));
});

test('keyword variants are merged by the suggested thesaurus', () => {
  const kws = new Set(S.records.flatMap((r) => r.authorKeywords));
  assert.ok(kws.has('lesson study'));
  assert.ok(!kws.has('lesson study (ls)'));
  assert.ok(!kws.has('professional-development'));
});

test('local citations are matched from cited references', () => {
  assert.ok(S.lc.stats.matched / S.lc.stats.refsTotal > 0.8);
});

test('CSV round trip keeps quotes, commas and line breaks', () => {
  const rows = [{ a: 'x, "y"', b: 'line\nbreak' }];
  const back = parseCsv(toCsv(rows, ['a', 'b'])).records;
  assert.deepEqual(back, rows);
});

test('unknown text is reported, not guessed', () => {
  const r = parseFile('hello world', 'notes.txt');
  assert.equal(r.records.length, 0);
  assert.equal(detectFormat('hello world', 'notes.txt'), null);
});
