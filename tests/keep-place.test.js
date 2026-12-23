// Redrawing the open screen (after ticking a box) keeps the scroll position and focus;
// the Clean screen can select and clear all author name variants at once.
import './dom-shim.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (u) => ({ text: async () => readFileSync(join(root, u), 'utf8') });
const { rememberPlace, restorePlace } = await import('../src/ui/dom.js');

function fakeScreen() {
  const boxes = [0, 1, 2].map((i) => ({ i, focused: false, focus(opts) { this.focused = true; this.opts = opts; } }));
  const scrollers = [{ scrollLeft: 0, scrollTop: 0 }];
  return { boxes, scrollers, contains: (el) => boxes.includes(el), querySelectorAll: (sel) => (sel.startsWith('input') ? boxes : scrollers) };
}

test('keep place: scroll position, inner table scroll and focus come back after a redraw', () => {
  const before = fakeScreen();
  before.scrollers[0].scrollLeft = 120;
  globalThis.scrollX = 0; globalThis.scrollY = 1840;
  globalThis.document.activeElement = before.boxes[2];
  const place = rememberPlace(before);
  assert.deepEqual([place.y, place.focus], [1840, 2]);

  const after = fakeScreen();
  let scrolled = null;
  const old = globalThis.scrollTo;
  globalThis.scrollTo = (x, y) => { scrolled = [x, y]; };
  restorePlace(after, place);
  globalThis.scrollTo = old;
  assert.deepEqual(scrolled, [0, 1840], 'page goes back to where it was, not the top');
  assert.equal(after.scrollers[0].scrollLeft, 120);
  assert.ok(after.boxes[2].focused && after.boxes[2].opts.preventScroll, 'the same box has focus, without scrolling');
  delete globalThis.document.activeElement;
});

test('keep place: app.js keeps the place when the same screen is drawn again', () => {
  const src = readFileSync(join(root, 'src/ui/app.js'), 'utf8');
  assert.match(src, /const same = name === lastRendered/);
  assert.match(src, /if \(keep\) restorePlace\(main, keep\)/);
});

test('clean: author name variants have Select all and Clear all', async () => {
  const vd = await import('../src/ui/views-data.js');
  const { store } = await import('../src/ui/state.js');
  await vd.loadOpenSample(); // the open sample has author name variants; the synthetic one has none
  const find = (n, text) => { if (n.tagName === 'BUTTON' && n.textContent.startsWith(text)) return n; for (const c of n.children || []) { const f = find(c, text); if (f) return f; } return null; };
  const el = vd.viewClean(() => {});
  const all = find(el, 'Select all');
  assert.ok(all, 'Select all button');
  all.click();
  const n = Object.keys(store.state.decisions.thesaurus.authors).length;
  assert.ok(n > 0, 'variants selected');
  find(vd.viewClean(() => {}), 'Clear all').click();
  assert.equal(Object.keys(store.state.decisions.thesaurus.authors).length, 0);
});

test('start: a bare address opens the Project screen, whatever was saved', () => {
  const src = readFileSync(join(root, 'src/ui/app.js'), 'utf8');
  assert.match(src, /const want = location\.hash\.slice\(1\) \|\| data\?\.route \|\| 'project';/);
  assert.doesNotMatch(src, /restored \? 'performance'/);
});

test('project: the Project screen says how to cite BiblioVALOR', async () => {
  const vd = await import('../src/ui/views-data.js');
  const text = vd.viewProject(() => {}).textContent;
  assert.ok(text.includes('Please cite: A.-D. Hoang. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv:2612.34500. https://doi.org/10.48550/arXiv.2612.34500 How to cite BiblioVALOR gives the full reference, the software record and the methods to cite with it.'));
});

test('samples: trying the open sample replaces the synthetic one instead of adding to it', async () => {
  const vd = await import('../src/ui/views-data.js');
  const { store } = await import('../src/ui/state.js');
  store.reset();
  await vd.loadSample();
  await vd.loadOpenSample();
  assert.deepEqual(store.state.files.map((f) => f.name), [vd.OPEN_SAMPLE]);
  assert.equal(store.state.policy.name, '');
  assert.match(store.state.project.title, /^Open sample/);
  assert.deepEqual(store.state.decisions.k2k.searchTerms, ['learning styles']);
  await vd.loadSample();
  assert.deepEqual(store.state.files.map((f) => f.name), ['synthetic-wos.txt', 'synthetic-scopus.csv']);
  assert.match(store.state.project.title, /^Synthetic sample/);
});
