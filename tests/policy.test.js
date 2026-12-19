// Policy uptake round trip: export the merged data with policy columns, fill it, read it back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSample } from './helpers.js';
import { parseCsv, toCsv } from '../src/core/csv.js';
import { mergedExport, parsePolicyTable, resolvePolicy, POLICY_COLUMNS } from '../src/core/policy.js';
import { weightedImpact } from '../src/core/impact.js';

const { records } = loadSample();

test('the export has one row per document and the chosen policy columns, empty', () => {
  const csv = mergedExport(records, { policyColumns: ['policy_mentions', 'policy_bodies'] });
  const { header, records: rows } = parseCsv(csv);
  assert.equal(rows.length, records.length);
  assert.deepEqual(header.slice(0, 2), ['bibliovalor_id', 'doi']);
  assert.ok(header.includes('policy_mentions') && header.includes('policy_bodies') && !header.includes('policy_level'));
  assert.ok(rows.every((r) => r.policy_mentions === ''));
  assert.equal(POLICY_COLUMNS.filter((c) => c.default).length, 3);
});

test('round trip: fill the template, upload it, and the scores change', () => {
  const csv = mergedExport(records, { policyColumns: ['policy_mentions', 'policy_documents', 'policy_level'] });
  const { header, records: rows } = parseCsv(csv);
  // a user fills in counts: many mentions for papers by one author, none known for the rest
  const target = 'BERGSTROM K';
  const byId = new Map(records.map((r) => [r.uid, r]));
  for (const row of rows) {
    const r = byId.get(row.bibliovalor_id);
    if (r.authors.includes(target)) {
      row.policy_mentions = '40';
      row.policy_documents = '12';
      row.policy_level = 'national';
    } else if (r.year === 2015) row.policy_mentions = '0';
  }
  // keep one row without its id, matched by DOI instead, and one without id or DOI, matched by title
  rows[0].bibliovalor_id = '';
  rows[1].bibliovalor_id = '';
  rows[1].doi = '';
  const filled = toCsv(rows, header);
  const table = parsePolicyTable(filled);
  assert.deepEqual(table.numeric.sort(), ['citations', 'policy_documents', 'policy_mentions'].filter((c) => table.columns.includes(c)).sort());
  assert.ok(!table.numeric.includes('policy_level'));
  const res = resolvePolicy(records, table, 'policy_mentions');
  assert.equal(res.matched, records.length);
  assert.equal(res.unmatched, 0);
  const targetDocs = records.filter((r) => r.authors.includes(target)).length;
  assert.equal(Object.values(res.map).filter((v) => v === 40).length, targetDocs);
  // empty cells are not filled values
  assert.ok(res.filled < records.length);
  const base = { level: 'authors', minDocs: 2, exportYear: 2026, runs: 20 };
  const before = weightedImpact(records, base);
  const after = weightedImpact(records, { ...base, policyMap: res.map });
  assert.equal(before.available.policyUptake, 'no policy file');
  assert.equal(after.available.policyUptake, 'ok');
  const rank = (r) => r.rows.find((x) => x.actor === target).rank;
  assert.ok(rank(after) < rank(before), `${target} should rank higher with policy uptake (${rank(before)} → ${rank(after)})`);
  // re-export keeps what was uploaded
  const again = parseCsv(mergedExport(records, { policyColumns: ['policy_mentions'], prefill: res.values })).records;
  assert.equal(again.filter((r) => r.policy_mentions === '40').length, targetDocs);
});

test('an outside file with only DOI and a count also works', () => {
  const doc = records.find((r) => r.doi);
  const t = parsePolicyTable(`DOI,Overton policy citations\nhttps://doi.org/${doc.doi},7\n10.0000/not.in.set,3\n`);
  assert.deepEqual(t.numeric, ['Overton policy citations']);
  const res = resolvePolicy(records, t, 'Overton policy citations');
  assert.equal(res.map[doc.uid], 7);
  assert.equal(res.unmatched, 1);
});

test('a file without an id, DOI or title column is refused with a reason', () => {
  const t = parsePolicyTable('name,count\nx,1\n');
  assert.ok(t.warnings.some((w) => /bibliovalor_id, DOI or title/.test(w)));
});
