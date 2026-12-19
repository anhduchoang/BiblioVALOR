// The open sample (real OpenAlex records) parses and runs through the main analyses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseFile } from '../src/core/parsers/index.js';
import { mergeRecords } from '../src/core/merge.js';
import { computeLocalCitations } from '../src/core/citations.js';
import { descriptives, countryTable } from '../src/core/performance.js';
import { coCitation } from '../src/core/intellectual.js';
import { countryCollaboration } from '../src/core/social.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'samples', 'learning-styles');
const text = readFileSync(join(dir, 'learning-styles-openalex.json'), 'utf8');
const ids = readFileSync(join(dir, 'pashler-citers-ids.txt'), 'utf8').split('\n').filter(Boolean);
const log = JSON.parse(readFileSync(join(dir, 'build-log.json'), 'utf8'));

test('open sample: every record comes from the archived ID list', () => {
  const res = parseFile(text, 'learning-styles-openalex.json');
  assert.equal(res.format, 'openalex-json');
  assert.equal(res.records.length, log.written);
  const want = new Set(ids);
  for (const r of res.records) assert.ok(want.has(r.extId), r.extId);
  assert.equal(ids.length - res.records.length, log.missing_ids.length);
});

test('open sample: authors, countries, keywords and references are filled in', () => {
  const recs = parseFile(text, 'x.json').records;
  const share = (f) => recs.filter(f).length / recs.length;
  assert.ok(share((r) => r.authors.length) > 0.95);
  assert.ok(share((r) => r.authorKeywords.length) > 0.95);
  assert.ok(share((r) => r.references.length) > 0.9);
  assert.ok(share((r) => (r.countries || []).length) > 0.8);
});

test('open sample: main analyses run on it', () => {
  const m = mergeRecords(parseFile(text, 'x.json').records);
  const recs = computeLocalCitations(m.records).records;
  const d = descriptives(recs, { exportYear: 2026 });
  assert.equal(d.firstYear, 2010);
  assert.equal(d.lastYear, 2025);
  assert.ok(countryTable(recs).length > 30);
  assert.ok(coCitation(recs).nodes.length > 20);
  assert.ok(countryCollaboration(recs).countries.length > 30);
});
