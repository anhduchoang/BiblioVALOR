// The user guide: the list of pages in docs/guide/, which page explains each screen, and a small
// Markdown reader for the subset the guide uses (headings, paragraphs, lists, tables, quotes, code).
// No browser code here, so it can be tested in Node.

/** Guide pages in reading order: [file name without .md, title]. */
export const GUIDE_PAGES = [
  ['index', 'Contents'],
  ['getting-started', 'Getting started'],
  ['project', 'Project screen'],
  ['upload', 'Upload'],
  ['merge', 'Merge and remove duplicates'],
  ['clean', 'Clean keywords and names'],
  ['screening', 'Screening and PRISMA'],
  ['performance', '1. Performance analysis'],
  ['co-occurrence', 'Co-occurrence network'],
  ['thematic-map', 'Thematic map'],
  ['thematic-evolution', 'Thematic evolution'],
  ['factorial', 'Factorial analysis'],
  ['co-citation', 'Co-citation network'],
  ['coupling', 'Bibliographic coupling'],
  ['historiograph', 'Historiograph'],
  ['collaboration', 'Collaboration network'],
  ['world-map', "Countries' collaboration map"],
  ['weighted-impact', '5. Weighted impact analysis'],
  ['k2k', 'K2K keyword analysis'],
  ['validation', 'Validation'],
  ['report', 'Report and export'],
  ['network-maps', 'Network maps'],
  ['figures-and-tables', 'Figures and tables'],
  ['settings', 'Settings and connections'],
  ['about', 'About screens'],
  ['how-to-cite', 'How to cite BiblioVALOR'],
  ['references', 'References'],
];

/** Which guide page explains each screen (route). */
export const HELP_FOR_ROUTE = {
  project: 'project',
  upload: 'upload',
  merge: 'merge',
  clean: 'clean',
  screening: 'screening',
  performance: 'performance',
  coword: 'co-occurrence',
  thematic: 'thematic-map',
  evolution: 'thematic-evolution',
  factorial: 'factorial',
  cocitation: 'co-citation',
  coupling: 'coupling',
  historiograph: 'historiograph',
  coauthorship: 'collaboration',
  worldmap: 'world-map',
  impact: 'weighted-impact',
  k2k: 'k2k',
  validation: 'validation',
  report: 'report',
  settings: 'settings',
  about: 'about',
  formats: 'about',
  publications: 'about',
};

const PAGE_NAMES = new Set(GUIDE_PAGES.map((p) => p[0]));
/**
 * Tells whether a name is one of the pages of the user guide.
 * @param {*} name
 */
export const isGuidePage = (name) => PAGE_NAMES.has(name);

/** Heading text to an anchor id, as GitHub does for most headings: lower case, spaces to hyphens. */
export function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/[*_`]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/** Address inside the app for a guide page and optional anchor. */
export function guideRoute(page = 'index', anchor = '') {
  return `#guide/${page}${anchor ? `/${anchor}` : ''}`;
}

/**
 * Where a link in the guide should point. Links to other guide pages ("merge.md#cautions") become
 * routes inside the app; web links open in a new tab; anything else stays as written.
 */
export function resolveLink(href) {
  const m = /^(?:\.\/)?([a-z0-9-]+)\.md(?:#([\w-]+))?$/i.exec(href || '');
  if (m) return { href: guideRoute(m[1], m[2] || ''), internal: true, page: m[1], anchor: m[2] || '' };
  const a = /^#([\w-]+)$/.exec(href || '');
  if (a) return { href, internal: true, page: null, anchor: a[1] };
  if (/^https?:\/\//i.test(href || '')) return { href, external: true };
  return { href: href || '' };
}

/** Inline Markdown to tokens: {t:'text'|'code'|'strong'|'em'|'link', v, children, href}. */
export function parseInline(text) {
  const out = [];
  let s = String(text);
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)\s]+\))|(\*[^*\s][^*]*\*)|(https?:\/\/[^\s)]+[^\s).,;:])/;
  while (s.length) {
    const m = re.exec(s);
    if (!m) {
      out.push({ t: 'text', v: s });
      break;
    }
    if (m.index) out.push({ t: 'text', v: s.slice(0, m.index) });
    const tok = m[0];
    if (m[1]) out.push({ t: 'code', v: tok.slice(1, -1) });
    else if (m[2]) out.push({ t: 'strong', children: parseInline(tok.slice(2, -2)) });
    else if (m[3]) {
      const lm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
      out.push({ t: 'link', href: lm[2], children: parseInline(lm[1]) });
    } else if (m[4]) out.push({ t: 'em', children: parseInline(tok.slice(1, -1)) });
    else out.push({ t: 'link', href: tok, children: [{ t: 'text', v: tok }] });
    s = s.slice(m.index + tok.length);
  }
  return out;
}

const splitRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

/**
 * Block Markdown to a list of blocks:
 * {t:'h', level, text, id} | {t:'p', text} | {t:'quote', blocks} | {t:'code', text, lang}
 * | {t:'list', ordered, items:[{text, sub}]} | {t:'table', head, rows}
 */
export function parseMarkdown(src) {
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  const used = new Map();
  let i = 0;
  const isList = (l) => /^\s*(?:[-*]|\d+\.)\s+/.test(l);
  const isSpecial = (l) => /^(#{1,6})\s/.test(l) || /^```/.test(l) || /^>/.test(l) || /^\|/.test(l.trim()) || isList(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    let m;
    if ((m = /^```(\w*)/.exec(line))) {
      const body = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]);
      i++;
      blocks.push({ t: 'code', lang: m[1], text: body.join('\n') });
    } else if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
      const text = m[2].trim();
      let id = slug(text);
      const n = used.get(id) || 0;
      used.set(id, n + 1);
      if (n) id = `${id}-${n}`;
      blocks.push({ t: 'h', level: m[1].length, text, id });
      i++;
    } else if (/^>/.test(line)) {
      const body = [];
      while (i < lines.length && /^>/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push({ t: 'quote', blocks: parseMarkdown(body.join('\n')) });
    } else if (/^\|/.test(line.trim())) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i].trim())) rows.push(lines[i++]);
      const head = splitRow(rows[0]);
      const body = rows.slice(1).filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r)).map(splitRow);
      blocks.push({ t: 'table', head, rows: body });
    } else if (isList(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && (isList(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const l = lines[i];
        const indent = l.match(/^\s*/)[0].length;
        const text = l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '');
        if (indent >= 2 && items.length) {
          const last = items[items.length - 1];
          if (isList(l)) {
            last.sub ||= { ordered: /^\s*\d+\./.test(l), items: [] };
            last.sub.items.push({ text });
          } else if (last.sub) last.sub.items[last.sub.items.length - 1].text += ` ${l.trim()}`;
          else last.text += ` ${l.trim()}`;
        } else items.push({ text });
        i++;
      }
      blocks.push({ t: 'list', ordered, items });
    } else {
      const body = [];
      while (i < lines.length && lines[i].trim() && !isSpecial(lines[i])) body.push(lines[i++].trim());
      blocks.push({ t: 'p', text: body.join(' ') });
    }
  }
  return blocks;
}

/** Every link in a parsed page, with where it points. */
export function pageLinks(blocks) {
  const out = [];
  const walkInline = (toks) => {
    for (const t of toks) {
      if (t.t === 'link') out.push(resolveLink(t.href));
      if (t.children) walkInline(t.children);
    }
  };
  const walk = (bs) => {
    for (const b of bs) {
      if (b.t === 'p' || b.t === 'h') walkInline(parseInline(b.text));
      if (b.t === 'quote') walk(b.blocks);
      if (b.t === 'list') for (const it of b.items) { walkInline(parseInline(it.text)); for (const s of it.sub?.items || []) walkInline(parseInline(s.text)); }
      if (b.t === 'table') for (const r of [b.head, ...b.rows]) for (const c of r) walkInline(parseInline(c));
    }
  };
  walk(blocks);
  return out;
}
