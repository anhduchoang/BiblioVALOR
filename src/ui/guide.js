// The user guide inside the app: reads docs/guide/<page>.md and shows it, with a contents menu.
// Links between guide pages stay inside the app; the same files read well on GitHub.
import { h, card } from './dom.js';
import { GUIDE_PAGES, HELP_FOR_ROUTE, isGuidePage, parseMarkdown, parseInline, resolveLink, guideRoute } from '../core/guide.js';

const cache = new Map();
let currentPage = 'index';

async function loadPage(page) {
  if (cache.has(page)) return cache.get(page);
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), 15000);
  try {
    const res = await fetch(`docs/guide/${page}.md`, ctl ? { signal: ctl.signal } : undefined);
    if (res.ok === false) throw new Error(`${res.status}`);
    const text = await res.text();
    cache.set(page, text);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function inline(tokens) {
  return tokens.map((t) => {
    if (t.t === 'text') return t.v;
    if (t.t === 'code') return h('code', {}, t.v);
    if (t.t === 'strong') return h('strong', {}, inline(t.children));
    if (t.t === 'em') return h('em', {}, inline(t.children));
    if (t.t === 'link') {
      const r = resolveLink(t.href);
      if (r.internal && !r.page) r.href = guideRoute(currentPage, r.anchor);
      return h('a', { href: r.href, target: r.external ? '_blank' : null, rel: r.external ? 'noopener' : null }, inline(t.children));
    }
    return '';
  });
}

const txt = (s) => inline(parseInline(s));

function list(l) {
  return h(l.ordered ? 'ol' : 'ul', {}, l.items.map((it) => h('li', {}, txt(it.text), it.sub ? list(it.sub) : null)));
}

/** Parsed Markdown blocks to elements. */
export function renderBlocks(blocks) {
  return blocks.map((b) => {
    if (b.t === 'h') return h(`h${Math.min(6, b.level + 1)}`, { id: `g-${b.id}`, class: 'ghead' }, txt(b.text));
    if (b.t === 'p') return h('p', {}, txt(b.text));
    if (b.t === 'quote') return h('blockquote', {}, renderBlocks(b.blocks));
    if (b.t === 'code') return h('pre', {}, h('code', {}, b.text));
    if (b.t === 'list') return list(b);
    if (b.t === 'table') return h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, b.head.map((c) => h('th', {}, txt(c))))), h('tbody', {}, b.rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, txt(c))))))));
    return null;
  });
}

/** The small "Help" link shown on each screen. */
export function helpLink(route) {
  const page = HELP_FOR_ROUTE[route];
  if (!page) return null;
  return h('a', { class: 'helplink', href: guideRoute(page), title: 'Open the guide for this screen' }, 'Help');
}

/** The guide screen. arg: "page" or "page/anchor". */
export function viewGuide(go, arg = '') {
  const [p, anchor] = String(arg || '').split('/');
  const page = isGuidePage(p) ? p : 'index';
  currentPage = page;
  const body = h('div', { class: 'guidebody' }, h('p', { class: 'muted' }, 'Loading the guide…'));
  const i = GUIDE_PAGES.findIndex((x) => x[0] === page);
  const prev = GUIDE_PAGES[i - 1];
  const next = GUIDE_PAGES[i + 1];
  const toc = h('nav', { class: 'guidetoc', 'aria-label': 'Guide pages' },
    h('div', { class: 'navgroup' }, 'User guide'),
    GUIDE_PAGES.map(([name, title]) => h('a', { href: guideRoute(name), class: name === page ? 'on' : '', 'aria-current': name === page ? 'page' : null }, title)));
  loadPage(page).then((text) => {
    body.innerHTML = '';
    body.append(...renderBlocks(parseMarkdown(text)).filter(Boolean));
    if (anchor) {
      const el = typeof document.getElementById === 'function' ? document.getElementById(`g-${anchor}`) : null;
      el?.scrollIntoView?.({ block: 'start' });
    }
  }).catch(() => {
    body.innerHTML = '';
    body.append(h('p', { class: 'warn' }, 'This guide page could not be loaded. The guide is in the docs/guide folder of BiblioVALOR, where it can also be read as Markdown files.'));
  });
  return h('div', { class: 'guide' },
    h('div', { class: 'guidegrid' },
      toc,
      h('div', {},
        card('', body),
        h('p', { class: 'row guidenav' },
          prev ? h('a', { class: 'btn ghost', href: guideRoute(prev[0]) }, `← ${prev[1]}`) : null,
          next ? h('a', { class: 'btn', href: guideRoute(next[0]) }, `${next[1]} →`) : null))));
}
