// Small DOM helpers: element builder, tables with sorting and export, copy and download.
import { toCsv } from '../core/csv.js';
import { xlsxTable, docxTable } from '../core/office.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function svgEl(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
}

export function fmt(x, d = 2) {
  if (x == null || x === '') return '';
  if (typeof x !== 'number') return String(x);
  if (!Number.isFinite(x)) return '–';
  if (Number.isInteger(x)) return x.toLocaleString('en-US');
  return x.toFixed(d);
}

export function pct(x, d = 0) {
  return Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : '–';
}

export async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }, text);
    document.body.append(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {}
    ta.remove();
  }
  if (btn) {
    const old = btn.textContent;
    btn.textContent = 'Copied';
    setTimeout(() => (btn.textContent = old), 1400);
  }
}

/** Download where the page allows it; inside a sandboxed viewer this may be blocked, so Copy is always offered too. */
export function download(name, text, type = 'text/plain') {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {}
}

/** Excel and Word versions of a table: Excel keeps the raw numbers, Word shows them as on screen. */
export function officeButtons(name, data, columns, opts = {}) {
  const cols = columns.filter((c) => !c.noExport);
  const title = opts.caption || name.replace(/[-_]/g, ' ');
  const note = 'Made with BiblioVALOR (A.-D. Hoang, 2027).';
  const xl = h('button', { class: 'btn small ghost', title: 'Excel workbook (.xlsx)', onclick: () => download(`${name}.xlsx`, xlsxTable(data, cols.map((c) => ({ key: c.key, label: c.label, get: c.csv })), { sheet: title, note }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') }, 'Excel');
  const wd = h('button', { class: 'btn small ghost', title: 'Word table (.docx), formatted for a manuscript', onclick: () => download(`${name}.docx`, docxTable(data, cols.map((c) => ({ key: c.key, label: c.label, get: (r) => {
    const v = c.fmt ? c.fmt(r[c.key], r) : r[c.key];
    return typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(3) : v;
  } })), { title: `Table. ${title}`, note }), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') }, 'Word');
  return h('span', { class: 'export' }, xl, wd);
}

export function exportButtons(name, getText, type) {
  const copy = h('button', { class: 'btn small', onclick: (e) => copyText(getText(), e.currentTarget) }, 'Copy');
  const dl = h('button', { class: 'btn small ghost', onclick: () => download(name, getText(), type) }, 'Download');
  return h('span', { class: 'export' }, copy, dl);
}

/**
 * Sortable table. columns: [{key, label, fmt?, num?, title?}]. opts: {limit, name, caption, rowClass, onRow}
 */
export function table(rows, columns, opts = {}) {
  let sortKey = opts.sortKey || null;
  let dir = opts.sortDir || -1;
  let limit = opts.limit ?? 20;
  const wrap = h('div', { class: 'tablewrap' });
  const render = () => {
    wrap.innerHTML = '';
    let data = [...rows];
    if (sortKey) data.sort((a, b) => {
      const x = a[sortKey];
      const y = b[sortKey];
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x ?? '').localeCompare(String(y ?? '')) * dir;
    });
    const shown = limit ? data.slice(0, limit) : data;
    const head = h('tr', {}, columns.map((c) =>
      h('th', { class: c.num ? 'num' : '', title: c.title || '', onclick: () => { if (sortKey === c.key) dir = -dir; else { sortKey = c.key; dir = c.num ? -1 : 1; } render(); } },
        c.label, sortKey === c.key ? (dir < 0 ? ' ↓' : ' ↑') : ''),
    ));
    const body = shown.map((r) => h('tr', { class: opts.rowClass ? opts.rowClass(r) : '', onclick: opts.onRow ? () => opts.onRow(r) : null },
      columns.map((c) => h('td', { class: c.num ? 'num' : '' }, c.render ? c.render(r) : c.fmt ? c.fmt(r[c.key], r) : fmt(r[c.key])))));
    const bar = h('div', { class: 'tablebar' },
      h('span', { class: 'muted' }, `${shown.length} of ${rows.length} rows`),
      rows.length > (limit || Infinity) ? h('button', { class: 'btn small ghost', onclick: () => { limit = 0; render(); } }, 'Show all') : null,
      limit === 0 && rows.length > 20 ? h('button', { class: 'btn small ghost', onclick: () => { limit = 20; render(); } }, 'Show fewer') : null,
      opts.name ? exportButtons(`${opts.name}.csv`, () => toCsv(data, columns.filter((c) => !c.noExport).map((c) => ({ key: c.key, label: c.label, get: c.csv }))), 'text/csv') : null,
      opts.name ? officeButtons(opts.name, data, columns, opts) : null,
    );
    wrap.append(opts.caption ? h('div', { class: 'caption' }, opts.caption) : '', h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, head), h('tbody', {}, body))), bar);
  };
  render();
  return wrap;
}

export function card(title, ...content) {
  return h('section', { class: 'card' }, title ? h('h3', {}, title) : null, ...content);
}

export function flagBadge(flag) {
  const text = { holds: 'Holds', check: 'Check', weak: 'Weak' }[flag] || '';
  return h('span', { class: `flag ${flag}` }, text);
}

export function field(label, input, help) {
  return h('label', { class: 'field' }, h('span', { class: 'lab' }, label), input, help ? h('span', { class: 'help' }, help) : null);
}

export function select(options, value, onchange) {
  return h('select', { onchange: (e) => onchange(e.target.value) }, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l)));
}

export function numberInput(value, onchange, attrs = {}) {
  return h('input', { type: 'number', value, ...attrs, onchange: (e) => onchange(e.target.value === '' ? null : Number(e.target.value)) });
}

export function textInput(value, onchange, attrs = {}) {
  return h('input', { type: 'text', value: value ?? '', ...attrs, onchange: (e) => onchange(e.target.value) });
}

/** Where the reader is on the screen: scroll offsets and which control has focus. */
export function rememberPlace(root) {
  const controls = [...root.querySelectorAll('input, select, textarea, button, a[href], [tabindex]')];
  const active = document.activeElement;
  return {
    x: window.scrollX || 0,
    y: window.scrollY || 0,
    focus: active && root.contains(active) ? controls.indexOf(active) : -1,
    inner: [...root.querySelectorAll('.tablewrap, .scroll, [data-keep-scroll]')].map((el) => [el.scrollLeft, el.scrollTop]),
  };
}

/** Put the reader back after the screen was drawn again. */
export function restorePlace(root, place) {
  const inner = [...root.querySelectorAll('.tablewrap, .scroll, [data-keep-scroll]')];
  place.inner.forEach(([l, t], i) => { if (inner[i]) { inner[i].scrollLeft = l; inner[i].scrollTop = t; } });
  if (place.focus >= 0) {
    const controls = [...root.querySelectorAll('input, select, textarea, button, a[href], [tabindex]')];
    controls[place.focus]?.focus?.({ preventScroll: true });
  }
  window.scrollTo(place.x, place.y);
}
