// The co-citation screen looks up names of cited OpenAlex ids by itself, and not when the user turned that off.
import './dom-shim.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const asked = [];
globalThis.fetch = async (u) => {
  if (!String(u).startsWith('https://')) return { text: async () => readFileSync(join(root, u), 'utf8') };
  asked.push(u);
  const want = decodeURIComponent(u).match(/openalex:([^&]+)/)[1].split('|');
  return { ok: true, json: async () => ({ results: want.filter((w) => w !== 'W2170644967').map((w) => ({ id: 'https://openalex.org/' + w, publication_year: 1999, authorships: [{ author: { display_name: w === 'W2112955368' ? 'Ann Lee' : 'Ann Lee' + w } }] })) }) };
};
const vd = await import('../src/ui/views-data.js');
const vs = await import('../src/ui/views-structure.js');
const { store } = await import('../src/ui/state.js');
const { getConnections, setConnections } = await import('../src/ui/connections.js');
await vd.loadOpenSample();
const text = (el) => (el.textContent ?? '') + (el.children || []).map(text).join(' ');
const wait = () => new Promise((r) => setTimeout(r, 300));

test('names are looked up automatically, kept, and missing ids marked', async () => {
  location.hash = '#cocitation';
  let redrawn = 0;
  const first = text(vs.viewCocitation(() => redrawn++));
  assert.match(first, /being looked up on OpenAlex/);
  await wait();
  assert.ok(asked.length >= 1 && asked.every((u) => !/api_key/.test(u)));
  assert.equal(redrawn, 1);
  assert.ok(Object.keys(store.state.refNames).length > 10);
  assert.deepEqual(store.state.refNamesMissing, ['W2170644967']);
  // named works can join spellings, which lets other works onto the map; those are looked up next, until none is left
  let second = '';
  for (let round = 0; round < 6; round++) {
    const n = asked.length;
    second = text(vs.viewCocitation(() => {}));
    await wait();
    if (asked.length === n) break;
  }
  const n = asked.length;
  text(vs.viewCocitation(() => {}));
  await wait();
  assert.equal(asked.length, n, 'nothing asked twice');
  assert.doesNotMatch(second.replace(/OpenAlex W2170644967 \(not found\)/g, ''), /OpenAlex W\d/);
  assert.match(second, /LEE A, 1999/);
  assert.match(second, /not found/);
});

test('with the lookup turned off, nothing is sent and a button is offered', async () => {
  store.state.refNames = {};
  store.state.refNamesMissing = [];
  const c = getConnections();
  c.citedNames.enabled = false;
  setConnections(c);
  const n = asked.length;
  const out = text(vs.viewCocitation(() => {}));
  await wait();
  assert.equal(asked.length, n);
  assert.match(out, /Look up names now/);
});
