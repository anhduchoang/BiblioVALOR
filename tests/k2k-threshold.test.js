// K2K stage 4: the threshold table builds each map as the co-occurrence network screen does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSample } from './helpers.js';
import { thresholdEffect, thresholdWhereCapStops } from '../src/core/k2k.js';
import { analyseNetwork } from '../src/core/network/analysis.js';

const { records } = loadSample();
const base = { field: 'authorKeywords', minOcc: 2, topN: 80, counting: 'full', normalization: 'association', resolution: 1, seed: 1, algorithm: 'leiden', starts: 10 };

test('K2K threshold table: the chosen row is the co-occurrence map', () => {
  for (const algorithm of ['leiden', 'louvain', 'vos']) {
    const s = { ...base, algorithm };
    const net = analyseNetwork(records, s);
    const row = thresholdEffect(records, s, [s.minOcc]).find((e) => e.chosen);
    assert.equal(row.terms, net.nodes.length, algorithm);
    assert.equal(row.clusters, net.clusters.length, algorithm);
    assert.equal(row.ari, 1);
  }
});

test('K2K threshold table: the cap on terms is respected and reported', () => {
  const s = { ...base, minOcc: 1, topN: 15 };
  const rows = thresholdEffect(records, s, [1, 2, 3]);
  for (const r of rows) assert.ok(r.terms <= 15);
  const first = rows[0];
  assert.ok(first.termsAbove > 15 && first.capped);
  const stop = thresholdWhereCapStops(records, s);
  assert.ok(Number.isInteger(stop) && stop > 1);
  const at = thresholdEffect(records, s, [stop])[0];
  assert.ok(at.termsAbove < 15 && !at.capped);
  assert.equal(thresholdWhereCapStops(records, { ...s, topN: 100000 }), null);
});

test('K2K threshold table: clustering settings change the comparison', () => {
  const s = { ...base, minOcc: 1, topN: 40 };
  const a = thresholdEffect(records, s, [1, 3]);
  const b = thresholdEffect(records, { ...s, resolution: 2 }, [1, 3]);
  const netA = analyseNetwork(records, { ...s, minOcc: 3 });
  const netB = analyseNetwork(records, { ...s, minOcc: 3, resolution: 2 });
  assert.equal(a[1].clusters, netA.clusters.length);
  assert.equal(b[1].clusters, netB.clusters.length);
});

test('K2K methods text says when the cap, not the threshold, chose the keywords', async () => {
  const { k2kMethodsText } = await import('../src/core/k2k.js');
  const ctx = (threshold) => ({ k2k: {}, field: 'authorKeywords', coverage: { missing: 0, documents: 10, missingShare: 0 }, thesaurus: { merges: [], occurrenceShare: 0, distinctTouched: 0, distinct: 10 }, threshold, audit: { docRows: [] }, coded: null, labelsChecked: { total: 0, checked: 0 } });
  assert.match(k2kMethodsText(ctx({ minOcc: 3, terms: 80, checked: true, minAri: 0.95, capped: true, termsAbove: 874 })), /kept the 80 most frequent of the 874 keywords with at least 3 occurrences/);
  assert.match(k2kMethodsText(ctx({ minOcc: 3, terms: 60, checked: false })), /kept keywords with at least 3 occurrences \(60 keywords\)/);
});
