// Clustering methods: best of several random starts, and VOSviewer's clustering technique,
// checked against clusters that VOSviewer 1.6.22 itself produced (tests/fixtures).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leiden, qualityOf, vosSimilarity, clusterNetwork, DEFAULT_STARTS } from '../src/core/network/leiden.js';
import { adjustedRand } from '../src/core/stats.js';
import { analyseNetwork } from '../src/core/network/analysis.js';
import { loadSample } from './helpers.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/vosviewer-1.6.22.json', import.meta.url), 'utf8'));
const toRaw = (net) => {
  const raw = net.labels.map(() => new Map());
  for (const [a, b, w] of net.edges) {
    raw[a].set(b, w);
    raw[b].set(a, w);
  }
  return raw;
};

test('VOSviewer similarity is association strength with total link strength', () => {
  const raw = [new Map([[1, 2], [2, 1]]), new Map([[0, 2]]), new Map([[0, 1]])];
  const s = vosSimilarity(raw);
  // total link strengths 3, 2, 1; 2m = 6
  assert.equal(s[0].get(1), (6 * 2) / (3 * 2));
  assert.equal(s[2].get(0), (6 * 1) / (1 * 3));
});

for (const [name, net] of Object.entries(fixture.networks)) {
  for (const [res, vos] of Object.entries(net.vosviewer)) {
    test(`VOS clustering reproduces VOSviewer 1.6.22 on ${name} at resolution ${res}`, () => {
      const raw = toRaw(net);
      const r = clusterNetwork({ raw, adj: raw }, { algorithm: 'vos', resolution: +res, seed: 1 });
      assert.equal(adjustedRand(r.membership, vos), 1);
    });
  }
}

test('more random starts never give a worse partition, and the result repeats', () => {
  const raw = toRaw(fixture.networks.openSample);
  const adj = vosSimilarity(raw);
  for (const seed of [1, 7, 42]) {
    const one = leiden(adj, { seed, starts: 1, quality: 'cpm' });
    const ten = leiden(adj, { seed, starts: 10, quality: 'cpm' });
    assert.ok(ten.quality >= one.quality - 1e-9);
    assert.deepEqual(leiden(adj, { seed, starts: 10, quality: 'cpm' }).membership, ten.membership);
  }
  assert.equal(DEFAULT_STARTS, 10);
  assert.equal(leiden(adj, { quality: 'cpm' }).starts, 10);
  const q = qualityOf(adj, leiden(adj, { quality: 'cpm' }).membership, { quality: 'cpm' });
  assert.ok(Number.isFinite(q));
});

test('the co-occurrence network offers VOSviewer clustering', () => {
  const { records } = loadSample();
  const vos = analyseNetwork(records, { algorithm: 'vos' });
  const mod = analyseNetwork(records, { algorithm: 'leiden' });
  assert.equal(vos.qualityName, 'VOS quality');
  assert.equal(mod.qualityName, 'modularity');
  assert.ok(vos.clusters.length >= 1);
  assert.equal(vos.nodes.length, mod.nodes.length);
});
