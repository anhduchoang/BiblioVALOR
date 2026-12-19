import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leiden, clustersConnected } from '../src/core/network/leiden.js';
import { betweenness } from '../src/core/network/centrality.js';
import { adjustedRand, nmi, kendallTauB, spearman } from '../src/core/stats.js';
import { buildNetwork } from '../src/core/network/graph.js';

// Zachary's karate club
const E=[[1,2],[1,3],[1,4],[1,5],[1,6],[1,7],[1,8],[1,9],[1,11],[1,12],[1,13],[1,14],[1,18],[1,20],[1,22],[1,32],[2,3],[2,4],[2,8],[2,14],[2,18],[2,20],[2,22],[2,31],[3,4],[3,8],[3,9],[3,10],[3,14],[3,28],[3,29],[3,33],[4,8],[4,13],[4,14],[5,7],[5,11],[6,7],[6,11],[6,17],[7,17],[9,31],[9,33],[9,34],[10,34],[14,34],[15,33],[15,34],[16,33],[16,34],[19,33],[19,34],[20,34],[21,33],[21,34],[23,33],[23,34],[24,26],[24,28],[24,30],[24,33],[24,34],[25,26],[25,28],[25,32],[26,32],[27,30],[27,34],[28,34],[29,32],[29,34],[30,33],[30,34],[31,33],[31,34],[32,33],[32,34],[33,34]];
const adj = Array.from({ length: 34 }, () => new Map());
for (const [a, b] of E) {
  adj[a - 1].set(b - 1, 1);
  adj[b - 1].set(a - 1, 1);
}

test('Leiden reaches the best known modularity on the karate club (0.4198)', () => {
  for (const seed of [1, 2, 3]) {
    const r = leiden(adj, { seed });
    assert.ok(Math.abs(r.quality - 0.4198) < 0.001, `seed ${seed}: ${r.quality}`);
    assert.equal(r.communities, 4);
    assert.ok(clustersConnected(adj, r.membership));
  }
});

test('betweenness matches reference values', () => {
  const b = betweenness(adj);
  assert.ok(Math.abs(b[0] - 0.4376) < 1e-3);
  assert.ok(Math.abs(b[33] - 0.3041) < 1e-3);
});

test('agreement statistics', () => {
  assert.equal(adjustedRand([0, 0, 1, 1], [1, 1, 0, 0]), 1);
  assert.ok(Math.abs(nmi([0, 0, 1, 1], [5, 5, 7, 7]) - 1) < 1e-9);
  assert.ok(adjustedRand([0, 0, 1, 1, 2, 2], [0, 1, 0, 1, 0, 1]) < 0.1);
  assert.equal(kendallTauB([1, 2, 3, 4], [1, 2, 3, 4]), 1);
  assert.equal(kendallTauB([1, 2, 3, 4], [4, 3, 2, 1]), -1);
  assert.ok(Math.abs(spearman([1, 2, 3, 4, 5], [2, 4, 6, 8, 100]) - 1) < 1e-9);
});

test('association strength and thresholds', () => {
  const docs = [['a', 'b'], ['a', 'b'], ['a', 'c'], ['b', 'c'], ['d']];
  const g = buildNetwork(docs, { minOcc: 2, normalization: 'association' });
  assert.deepEqual([...g.labels].sort(), ['a', 'b', 'c']);
  const ia = g.labels.indexOf('a');
  const ib = g.labels.indexOf('b');
  assert.equal(g.raw[ia].get(ib), 2);
});
