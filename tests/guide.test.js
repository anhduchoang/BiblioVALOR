// The user guide: every screen has a page, every page exists, and every link inside the guide lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { GUIDE_PAGES, HELP_FOR_ROUTE, parseMarkdown, parseInline, pageLinks, resolveLink, slug } from '../src/core/guide.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'docs', 'guide');
const read = (p) => readFileSync(join(dir, `${p}.md`), 'utf8');
const pages = Object.fromEntries(GUIDE_PAGES.map(([p]) => [p, parseMarkdown(read(p))]));

test('guide: the page list matches the files in docs/guide', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
  assert.deepEqual(GUIDE_PAGES.map((p) => p[0]).sort(), files);
});

test('guide: every screen in the menu has a guide page', () => {
  const app = readFileSync(join(root, 'src', 'ui', 'app.js'), 'utf8');
  const routes = [...app.matchAll(/route: '([a-z0-9]+)'/g)].map((m) => m[1]).filter((r) => r !== 'guide');
  assert.ok(routes.length > 20);
  for (const r of routes) assert.ok(HELP_FOR_ROUTE[r] && pages[HELP_FOR_ROUTE[r]], `no guide page for ${r}`);
});

test('guide: every link between guide pages points to a page and heading that exist', () => {
  for (const [p, blocks] of Object.entries(pages)) {
    for (const l of pageLinks(blocks)) {
      if (!l.internal) continue;
      const target = l.page || p;
      assert.ok(pages[target], `${p}: link to missing page ${target}`);
      if (l.anchor) assert.ok(pages[target].some((b) => b.t === 'h' && b.id === l.anchor), `${p}: missing anchor ${target}#${l.anchor}`);
    }
  }
});

test('guide: every page starts with a title and the index links to every page', () => {
  for (const [p, blocks] of Object.entries(pages)) assert.equal(blocks[0].t === 'h' && blocks[0].level, 1, p);
  const linked = new Set(pageLinks(pages.index).filter((l) => l.internal).map((l) => l.page));
  for (const [p] of GUIDE_PAGES) if (p !== 'index') assert.ok(linked.has(p), `index does not link to ${p}`);
});

test('guide: the weighted impact page says it is a new method under discussion', () => {
  assert.match(read('weighted-impact'), /New method, first version for discussion/);
});

test('guide: how to cite keeps the footer line and marks the missing items', () => {
  const t = read('how-to-cite');
  assert.ok(t.includes('Hoang, A. D. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv. https://doi.org/10.48550/arXiv.2612.34500'));
  assert.ok(t.includes('https://doi.org/10.48550/arXiv.2612.34500'), 'arXiv paper DOI');
  assert.ok(!t.includes('TO BE ADDED'), 'no placeholders left');
  assert.ok(!t.includes('[TO BE ADDED: Zenodo DOI'), 'Zenodo DOI filled in');
  assert.ok(t.includes('https://doi.org/10.5281/zenodo.25437071'), 'software DOI');
  assert.ok(t.includes('https://github.com/anhduchoang/BiblioVALOR'), 'repository URL');
  assert.ok(t.includes('https://anhduchoang.github.io/BiblioVALOR/'), 'live site URL');
});

test('markdown reader: blocks, inline marks and links', () => {
  const b = parseMarkdown('# Title\n\nSome **bold** and `code`.\n\n- one\n  - two\n- three\n\n| A | B |\n| --- | --- |\n| 1 | [x](merge.md) |\n\n> Note\n\n```bash\nnpm test\n```');
  assert.deepEqual(b.map((x) => x.t), ['h', 'p', 'list', 'table', 'quote', 'code']);
  assert.equal(b[2].items.length, 2);
  assert.equal(b[2].items[0].sub.items[0].text, 'two');
  assert.deepEqual(b[3].rows, [['1', '[x](merge.md)']]);
  assert.deepEqual(parseInline('a **b** *c* `d`').map((t) => t.t), ['text', 'strong', 'text', 'em', 'text', 'code']);
  assert.equal(resolveLink('k2k.md#stage-4-selection').href, '#guide/k2k/stage-4-selection');
  assert.ok(resolveLink('https://openalex.org').external);
  assert.equal(slug('1. Performance analysis'), '1-performance-analysis');
});

test('guide screen renders in the app', async () => {
  await import('./dom-shim.js');
  globalThis.fetch = async (u) => ({ ok: true, text: async () => readFileSync(join(root, u), 'utf8') });
  const { viewGuide, helpLink } = await import('../src/ui/guide.js');
  const el = viewGuide(() => {}, 'k2k');
  assert.ok(el.children.length);
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(helpLink('coword'));
  assert.equal(helpLink('nothing'), null);
});
