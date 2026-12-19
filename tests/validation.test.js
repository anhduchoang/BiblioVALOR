import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSample } from './helpers.js';
import { actorNetwork, positionVsCitations, bridgeActors } from '../src/core/validation/position.js';
import { risingAuthors } from '../src/core/validation/rising.js';
import { clusteringStability } from '../src/core/validation/stability.js';
import { sourceSensitivity } from '../src/core/validation/sensitivity.js';
import { contradictionList } from '../src/core/validation/contradictions.js';
import { analyseNetwork } from '../src/core/network/analysis.js';
import { applyFilters } from '../src/core/screen.js';

const { records } = loadSample();
const net = actorNetwork(records);
const position = positionVsCitations(records, { net });

test('the co-word map recovers the three planted themes', () => {
  const res = analyseNetwork(records);
  assert.equal(res.clusters.length, 3);
  const tops = res.clusters.map((c) => c.topTerms.join(' '));
  assert.ok(tops.some((t) => t.includes('teacher noticing')));
  assert.ok(tops.some((t) => t.includes('lesson study')));
  assert.ok(tops.some((t) => t.includes('mathematics anxiety') || t.includes('working memory')));
});

test('the planted bridge author has the highest betweenness and links all groups', () => {
  const b = bridgeActors(records, { net });
  assert.equal(b.bridges[0].actor, 'TRAN M');
  assert.ok(b.bridges[0].clustersTouched >= 3);
});

test('isolated star and hidden connector are classified', () => {
  const g = (a) => position.rows.find((r) => r.actor === a)?.group;
  assert.equal(g('OKAFOR C'), 'isolated star');
  assert.equal(g('BERGSTROM K'), 'hidden connector');
});

test('the planted rising author tops the rising list', () => {
  const r = risingAuthors(records, { exportYear: 2026 });
  assert.equal(r.rows[0].author, 'LE H');
  assert.equal(r.flag, 'check'); // last slice holds an incomplete year
});

test('clustering is stable on the sample and the default resolution is suggested', () => {
  const st = clusteringStability(records, {}, { seeds: 4, bootstraps: 6 });
  assert.ok(st.overallAri > 0.75);
  assert.equal(st.flag, 'holds');
  assert.ok(st.clusters.every((c) => !c.unstable));
});

test('source sensitivity compares both databases', () => {
  const s = sourceSensitivity(records);
  assert.deepEqual(s.rows.map((r) => r.database).sort(), ['Scopus', 'WoS']);
});

test('the contradiction list flags the uncited highly cited paper and the partial year', () => {
  const c = contradictionList({ records, exportYear: 2026, position });
  assert.ok(c.items.some((i) => i.kind.startsWith('Cited outside') && i.subject.includes('Achievement and mathematics anxiety')));
  assert.ok(c.items.some((i) => i.kind.startsWith('Last year') && i.subject === '2026'));
  assert.ok(c.items.some((i) => i.subject === 'OKAFOR C'));
});

test('a label that does not match its terms is flagged', () => {
  const c = contradictionList({ records, clusterLabels: { 0: 'Assessment policy' }, clusterTopTerms: { 0: ['teacher noticing', 'professional vision'] } });
  assert.ok(c.items.some((i) => i.kind.startsWith('Cluster label')));
});

test('a screening filter without a reason is not applied', () => {
  const r1 = applyFilters(records, [{ type: 'years', from: 2020 }]);
  assert.equal(r1.records.length, records.length);
  const r2 = applyFilters(records, [{ type: 'years', from: 2020, reason: 'Recent work only' }]);
  assert.ok(r2.records.length < records.length);
});
