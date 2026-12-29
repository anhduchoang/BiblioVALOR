// Merge › Pairs to review: tick boxes, Select all, and deciding the ticked pairs together.
import './dom-shim.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (u) => ({ text: async () => readFileSync(join(root, u), 'utf8') });
const vd = await import('../src/ui/views-data.js');
const { store, merged } = await import('../src/ui/state.js');
await vd.loadSample();

const walk = (n, out = []) => { out.push(n); for (const c of n.children || []) walk(c, out); return out; };
const fire = (el, type) => (el.listeners[type] || []).forEach((f) => f({ target: el, currentTarget: el }));
const render = () => walk(vd.viewMerge(() => {}));
const boxes = (nodes) => nodes.filter((n) => n.tagName === 'INPUT' && n.attrs?.type === 'checkbox');
const button = (nodes, label) => nodes.find((n) => n.tagName === 'BUTTON' && n.textContent === label);

test('every pair has a tick box, and Select all ticks them all', () => {
  const pairs = merged().reviewPairs;
  assert.ok(pairs.length >= 2, 'the synthetic sample has pairs to review');
  const nodes = render();
  const all = boxes(nodes);
  const selectAll = all.find((b) => b.attrs['aria-label'] === 'Select all pairs');
  const perPair = all.filter((b) => b.attrs['aria-label'] === 'Tick this pair');
  assert.equal(perPair.length, pairs.length);
  assert.ok(button(nodes, 'Same paper: merge ticked').disabled, 'nothing ticked yet');
  selectAll.checked = true;
  fire(selectAll, 'change');
  assert.ok(perPair.every((b) => b.checked));
  assert.equal(button(nodes, 'Same paper: merge ticked').disabled, false);
  selectAll.checked = false;
  fire(selectAll, 'change');
  assert.ok(perPair.every((b) => !b.checked));
});

test('ticked pairs are decided together, and a decision can be cleared', () => {
  const keys = merged().reviewPairs.map((p) => p.key);
  let nodes = render();
  const perPair = boxes(nodes).filter((b) => b.attrs['aria-label'] === 'Tick this pair');
  perPair[0].checked = true; fire(perPair[0], 'change');
  perPair[1].checked = true; fire(perPair[1], 'change');
  button(nodes, 'Same paper: merge ticked').click();
  const d = store.state.decisions;
  assert.ok(d.accepted.includes(keys[0]) && d.accepted.includes(keys[1]));
  assert.ok(!d.accepted.includes(keys[2]));
  nodes = render();
  const again = boxes(nodes).filter((b) => b.attrs['aria-label'] === 'Tick this pair');
  assert.ok(again.every((b) => !b.checked), 'ticks clear once the pairs are decided');
  again[0].checked = true; fire(again[0], 'change');
  button(nodes, 'Clear decision on ticked').click();
  assert.ok(!store.state.decisions.accepted.includes(keys[0]));
  assert.ok(store.state.decisions.accepted.includes(keys[1]));
  assert.equal(merged().reviewPairs.find((p) => p.key === keys[0]).decision, 'not reviewed');
});

test('a record that is not real can be removed from a pair, counted, and restored', async () => {
  const { prismaCounts } = await import('../src/core/screen.js');
  const d = store.state.decisions;
  d.accepted = []; d.rejected = []; d.removed = [];
  store.changed('merge');
  const before = merged();
  const pair = before.reviewPairs[0];
  const read = before.report.read;
  let nodes = render();
  button(nodes, 'Remove right (not real)').click();
  assert.deepEqual(d.removed, [pair.b.uid]);
  const after = merged();
  assert.equal(after.report.read, read, 'records read still counts every record');
  assert.equal(after.report.removedByUser, 1);
  assert.equal(after.removedRecords[0].uid, pair.b.uid);
  assert.ok(!after.records.some((r) => (r.mergedFrom || [r.uid]).includes(pair.b.uid)), 'the removed record is in no merged document');
  assert.ok(!after.reviewPairs.some((p) => p.a.uid === pair.b.uid || p.b.uid === pair.b.uid), 'its pairs leave the review list');
  const files = store.state.files.map((f) => ({ db: f.db, count: f.records.length }));
  const pc = prismaCounts({ files, merge: after.report, steps: [], included: after.records.length });
  assert.equal(pc.removedOther, 1);
  assert.equal(pc.screened, pc.identified - pc.duplicatesRemoved - 1);
  nodes = render();
  button(nodes, 'Restore all').click();
  assert.deepEqual(d.removed, []);
  assert.equal(merged().report.removedByUser, 0);
});

test('ticked pairs can lose their right-hand record in one go', () => {
  const d = store.state.decisions;
  d.removed = []; store.changed('merge');
  const pairs = merged().reviewPairs;
  const nodes = render();
  const perPair = boxes(nodes).filter((b) => b.attrs['aria-label'] === 'Tick this pair');
  perPair[0].checked = true; fire(perPair[0], 'change');
  button(nodes, 'Remove right record of ticked').click();
  assert.deepEqual(d.removed, [pairs[0].b.uid]);
  d.removed = []; store.changed('merge');
});
