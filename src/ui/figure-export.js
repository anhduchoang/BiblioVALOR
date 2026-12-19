// Save any chart or map as a figure for a journal: PNG or TIFF at 300, 600 or 1200 dpi, sized to a
// column width in millimetres, or as SVG. A small "Save figure" panel is added under every chart.
import { h, download } from './dom.js';
import { store } from './state.js';
import { pngWithDpi, encodeTiff } from '../core/office.js';

export const WIDTHS = [
  ['single', 'Single column (85 mm)', 85],
  ['onehalf', '1.5 column (130 mm)', 130],
  ['double', 'Double column (174 mm)', 174],
  ['custom', 'Custom width', null],
];
export const DPIS = [[300, '300 dpi (photos, colour figures)'], [600, '600 dpi (figures with text)'], [1200, '1200 dpi (line art)']];
export const FORMATS = [['png', 'PNG'], ['tiff', 'TIFF'], ['svg', 'SVG (vector)']];

const NS = 'http://www.w3.org/2000/svg';
const FONT = "Literata, Georgia, 'Times New Roman', serif";

function display() {
  const d = (store.state.settings.display ||= {});
  return { width: 'single', widthMm: 85, dpi: 300, format: 'png', background: 'white', ...d };
}

/** A copy of the SVG with every colour written out, in the light theme when the background is white. */
export function standaloneSvg(svg, { background = 'white' } = {}) {
  const root = document.documentElement;
  const before = root.getAttribute('data-theme');
  if (background === 'white') root.setAttribute('data-theme', 'light');
  try {
    const clone = svg.cloneNode(true);
    const a = [svg, ...svg.querySelectorAll('*')];
    const b = [clone, ...clone.querySelectorAll('*')];
    a.forEach((el, k) => {
      const tag = el.tagName.toLowerCase();
      const c = b[k];
      if (tag === 'title') return c.remove();
      const cs = getComputedStyle(el);
      if (cs.display === 'none') return c.setAttribute('display', 'none');
      if (tag === 'svg' || tag === 'g' || tag === 'defs' || tag === 'marker') return;
      c.setAttribute('fill', cs.fill);
      c.setAttribute('stroke', cs.stroke);
      if (cs.strokeWidth) c.setAttribute('stroke-width', cs.strokeWidth);
      if (cs.fillOpacity && cs.fillOpacity !== '1') c.setAttribute('fill-opacity', cs.fillOpacity);
      if (cs.strokeOpacity && cs.strokeOpacity !== '1') c.setAttribute('stroke-opacity', cs.strokeOpacity);
      if (cs.opacity && cs.opacity !== '1') c.setAttribute('opacity', cs.opacity);
      if (tag === 'text') {
        c.setAttribute('font-family', FONT);
        c.setAttribute('font-size', cs.fontSize);
        if (cs.fontWeight && cs.fontWeight !== '400') c.setAttribute('font-weight', cs.fontWeight);
        if (cs.paintOrder && cs.paintOrder !== 'normal') c.setAttribute('paint-order', cs.paintOrder);
      }
      c.removeAttribute('class');
      c.style.cssText = '';
    });
    const vb = (svg.getAttribute('viewBox') || '0 0 1000 700').split(/\s+/).map(Number);
    clone.setAttribute('xmlns', NS);
    clone.setAttribute('viewBox', vb.join(' '));
    clone.removeAttribute('class');
    clone.removeAttribute('style');
    const bg = document.createElementNS(NS, 'rect');
    bg.setAttribute('x', vb[0]);
    bg.setAttribute('y', vb[1]);
    bg.setAttribute('width', vb[2]);
    bg.setAttribute('height', vb[3]);
    bg.setAttribute('fill', background === 'white' ? '#ffffff' : getComputedStyle(document.body).backgroundColor);
    clone.insertBefore(bg, clone.firstChild);
    return { text: new XMLSerializer().serializeToString(clone), ratio: vb[3] / vb[2] };
  } finally {
    if (background === 'white') {
      if (before == null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', before);
    }
  }
}

function loadImage(svgText) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The figure could not be drawn as an image in this browser.'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  });
}

/** Draw the figure and return the file bytes. opts: {widthMm, dpi, format, background} */
export async function renderFigure(svg, opts) {
  const { text, ratio } = standaloneSvg(svg, opts);
  if (opts.format === 'svg') {
    const mm = opts.widthMm;
    const sized = text.replace('<svg', `<svg width="${mm}mm" height="${(mm * ratio).toFixed(1)}mm"`);
    return { bytes: sized, type: 'image/svg+xml', ext: 'svg' };
  }
  const w = Math.round((opts.widthMm / 25.4) * opts.dpi);
  const hgt = Math.round(w * ratio);
  if (w * hgt > 60e6) throw new Error(`At ${opts.dpi} dpi this figure would be ${w} × ${hgt} pixels, too large for the browser. Choose a lower resolution or a narrower width.`);
  const img = await loadImage(text);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hgt;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, hgt);
  ctx.drawImage(img, 0, 0, w, hgt);
  if (opts.format === 'tiff') {
    const data = ctx.getImageData(0, 0, w, hgt).data;
    return { bytes: encodeTiff(data, w, hgt, opts.dpi), type: 'image/tiff', ext: 'tif', w, h: hgt };
  }
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const png = new Uint8Array(await blob.arrayBuffer());
  return { bytes: pngWithDpi(png, opts.dpi), type: 'image/png', ext: 'png', w, h: hgt };
}

function figureName(svg) {
  const label = svg.getAttribute('aria-label') || document.querySelector('main h2')?.textContent || 'figure';
  return label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'figure';
}

/** The "Save figure" panel for one SVG. */
export function figurePanel(svg) {
  const d = display();
  const save = (k, v) => {
    store.state.settings.display = { ...display(), [k]: v };
    store.save();
  };
  const status = h('span', { class: 'muted small', role: 'status' });
  const mmInput = h('input', { type: 'number', min: 30, max: 300, step: 1, value: d.widthMm, class: 'figmm', 'aria-label': 'Width in millimetres', onchange: (e) => save('widthMm', Math.max(30, Math.min(300, +e.target.value || 85))) });
  const sel = (label, options, value, key, after) => h('label', { class: 'netctl' }, h('span', {}, label), h('select', { onchange: (e) => { save(key, key === 'dpi' ? +e.target.value : e.target.value); after?.(e.target.value); } }, options.map(([v, t]) => h('option', { value: v, selected: String(v) === String(value) }, t))));
  const widthSel = sel('Width', WIDTHS.map(([v, t]) => [v, t]), d.width, 'width', (v) => {
    const w = WIDTHS.find((x) => x[0] === v);
    if (w?.[2]) {
      mmInput.value = w[2];
      save('widthMm', w[2]);
    }
    mmInput.disabled = v !== 'custom';
  });
  mmInput.disabled = d.width !== 'custom';
  const go = async (btn) => {
    const o = display();
    btn.disabled = true;
    status.textContent = 'Drawing…';
    try {
      const r = await renderFigure(svg, o);
      download(`${figureName(svg)}-${o.widthMm}mm${o.format === 'svg' ? '' : `-${o.dpi}dpi`}.${r.ext}`, r.bytes, r.type);
      status.textContent = r.w ? `Saved: ${r.w} × ${r.h} pixels, ${o.widthMm} mm wide at ${o.dpi} dpi.` : `Saved as SVG, ${o.widthMm} mm wide.`;
    } catch (err) {
      status.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };
  return h('details', { class: 'figsave' },
    h('summary', {}, 'Save figure for a journal'),
    h('div', { class: 'figrow' },
      widthSel,
      h('label', { class: 'netctl' }, h('span', {}, 'Millimetres'), mmInput),
      sel('Resolution', DPIS, d.dpi, 'dpi'),
      sel('Format', FORMATS, d.format, 'format'),
      sel('Background', [['white', 'White, light colours (for print)'], ['screen', 'As on screen']], d.background, 'background'),
      h('button', { class: 'btn small', onclick: (e) => go(e.currentTarget) }, 'Save figure'),
    ),
    h('p', { class: 'muted small' }, 'Check your journal\'s author guidelines for the width and resolution it asks for. For colour-blind readers or greyscale print, choose another palette in Settings.'),
    status);
}

/** Add a panel under every chart and network map inside root that does not have one yet. */
export function decorateFigures(root) {
  if (!root?.querySelectorAll) return;
  for (const svg of root.querySelectorAll('svg.chart, svg.netsvg')) {
    if (svg.dataset.fig) continue;
    svg.dataset.fig = '1';
    const parent = svg.parentElement;
    const panel = figurePanel(svg);
    const onlyChild = parent && parent.querySelectorAll('svg.chart, svg.netsvg').length === 1 && parent !== root;
    if (onlyChild) parent.after(panel);
    else svg.after(panel);
  }
}

/** Watch a container and decorate charts as they appear (screens that redraw parts of themselves). */
export function watchFigures(root) {
  if (typeof MutationObserver === 'undefined' || !root) return;
  let t = null;
  new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => decorateFigures(root), 50);
  }).observe(root, { childList: true, subtree: true });
}
