// SVG charts drawn as strings: bar/line over years, horizontal bars, scatter with labels, thematic map.
// Colours come from CSS variables so light and dark themes both work.

// Cluster colours. The default starts with the logo crimson; the others are for publication:
// Okabe and Ito (2008) and Paul Tol's "muted" set stay distinct for colour-blind readers,
// and viridis keeps its order when printed in greyscale.
export const PALETTES = {
  bibliovalor: { label: 'BiblioVALOR (crimson first)', colors: ['#ae0625', '#0b4f8a', '#2a7f62', '#d97706', '#6a4c93', '#1b998b', '#8c564b', '#e377c2', '#3d5a80', '#7a8b2b', '#17becf', '#5c677d'] },
  okabe: { label: 'Colour-blind safe: Okabe–Ito (8 colours)', colors: ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#000000', '#F0E442'] },
  tol: { label: 'Colour-blind safe: Tol muted (9 colours)', colors: ['#332288', '#CC6677', '#117733', '#DDCC77', '#88CCEE', '#882255', '#44AA99', '#999933', '#AA4499'] },
  viridis: { label: 'Prints in greyscale: viridis (8 steps)', colors: ['#440154', '#46327e', '#365c8d', '#277f8e', '#1fa187', '#4ac16d', '#a0da39', '#fde725'] },
};
export const PALETTE = [...PALETTES.bibliovalor.colors];
let paletteName = 'bibliovalor';
export function setPalette(name) {
  const p = PALETTES[name] || PALETTES.bibliovalor;
  paletteName = PALETTES[name] ? name : 'bibliovalor';
  PALETTE.splice(0, PALETTE.length, ...p.colors);
}
export const currentPalette = () => paletteName;
export const clusterColor = (c) => PALETTE[((c % PALETTE.length) + PALETTE.length) % PALETTE.length];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Small "BiblioVALOR" mark in the bottom-right corner of a chart. */
export function watermark(svg) {
  if (svg.includes('class="bvmark"')) return svg;
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const end = svg.lastIndexOf('</svg>');
  if (!vb || end < 0) return svg;
  const W = +vb[1];
  const H = +vb[2];
  const fs = Math.max(10, Math.min(14, W / 70)).toFixed(1);
  const mark = `<text x="${W - 6}" y="${H - 5}" text-anchor="end" font-size="${fs}" font-weight="600" letter-spacing=".04em" class="bvmark" fill="var(--muted)" opacity=".5" pointer-events="none">BiblioVALOR</text>`;
  return svg.slice(0, end) + mark + svg.slice(end);
}

// CSS variables are not reliable inside SVG presentation attributes, so move them into style.
// Every chart passes through here, so this is also where the watermark is added.
export function fixVars(svg) {
  svg = watermark(svg);
  return svg.replace(/<[a-z]+\b[^>]*>/g, (tag) => {
    const styles = [];
    tag = tag.replace(/\s(fill|stroke)="(var\([^"]+\))"/g, (m, k, v) => {
      styles.push(`${k}:${v}`);
      return '';
    });
    return styles.length ? tag.replace(/(\/?>)$/, ` style="${styles.join(';')}"$1`) : tag;
  });
}

const AX = 'stroke="var(--line)" stroke-width="1"';
const TXT = 'fill="var(--muted)" font-size="11"';

/** Columns per year with an optional line on a second axis. data: [{x, y, y2?, partial?}] */
export function yearChart(data, { yLabel = 'Documents', y2Label = null, width = 720, height = 260 } = {}) {
  const m = { l: 46, r: y2Label ? 46 : 12, t: 14, b: 34 };
  const w = width - m.l - m.r;
  const hgt = height - m.t - m.b;
  const ymax = niceMax(Math.max(...data.map((d) => d.y), 0));
  const y2max = y2Label ? niceMax(Math.max(...data.map((d) => d.y2 || 0), 0)) : 1;
  const bw = w / Math.max(1, data.length);
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="${esc(yLabel)} per year">`;
  for (let k = 0; k <= 4; k++) {
    const y = m.t + hgt - (k / 4) * hgt;
    s += `<line x1="${m.l}" x2="${m.l + w}" y1="${y}" y2="${y}" ${AX} opacity=".5"/><text x="${m.l - 6}" y="${y + 4}" text-anchor="end" ${TXT}>${+(ymax * k / 4).toPrecision(3)}</text>`;
    if (y2Label) s += `<text x="${m.l + w + 6}" y="${y + 4}" ${TXT}>${+(y2max * k / 4).toPrecision(3)}</text>`;
  }
  const step = Math.ceil(data.length / 14);
  data.forEach((d, i) => {
    const bh = (d.y / ymax) * hgt;
    const x = m.l + i * bw;
    s += `<rect x="${x + bw * 0.15}" y="${m.t + hgt - bh}" width="${bw * 0.7}" height="${bh}" fill="${d.partial ? 'var(--muted-fill)' : 'var(--accent)'}"><title>${esc(d.x)}: ${d.y}${d.partial ? ' (incomplete year)' : ''}</title></rect>`;
    if (i % step === 0) s += `<text x="${x + bw / 2}" y="${height - 19}" text-anchor="middle" ${TXT}>${esc(d.x)}</text>`;
  });
  if (y2Label) {
    const pts = data.map((d, i) => `${m.l + i * bw + bw / 2},${m.t + hgt - ((d.y2 || 0) / y2max) * hgt}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="var(--data2)" stroke-width="2"/>`;
    data.forEach((d, i) => (s += `<circle cx="${m.l + i * bw + bw / 2}" cy="${m.t + hgt - ((d.y2 || 0) / y2max) * hgt}" r="3" fill="var(--data2)"><title>${esc(d.x)}: ${(+d.y2).toFixed(2)}</title></circle>`));
  }
  s += `<text x="12" y="${m.t + hgt / 2}" transform="rotate(-90 12 ${m.t + hgt / 2})" text-anchor="middle" ${TXT}>${esc(yLabel)}</text>`;
  if (y2Label) s += `<text x="${width - 6}" y="${m.t + hgt / 2}" transform="rotate(90 ${width - 6} ${m.t + hgt / 2})" text-anchor="middle" fill="var(--data2)" font-size="11">${esc(y2Label)}</text>`;
  return fixVars(s + '</svg>');
}

/** Horizontal bars. data: [{label, value}] */
export function hbar(data, { width = 520, barH = 20, valueFmt = (v) => v } = {}) {
  const labelW = 190;
  const max = Math.max(...data.map((d) => d.value), 1);
  const height = data.length * (barH + 6) + 22;
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart">`;
  data.forEach((d, i) => {
    const y = 4 + i * (barH + 6);
    const w = ((width - labelW - 50) * d.value) / max;
    const lab = d.label.length > 30 ? d.label.slice(0, 29) + '…' : d.label;
    s += `<text x="${labelW - 6}" y="${y + barH * 0.7}" text-anchor="end" fill="var(--ink)" font-size="12">${esc(lab)}</text><rect x="${labelW}" y="${y}" width="${w}" height="${barH}" fill="${d.color || 'var(--data2)'}"><title>${esc(d.label)}: ${valueFmt(d.value)}</title></rect><text x="${labelW + w + 5}" y="${y + barH * 0.7}" ${TXT}>${valueFmt(d.value)}</text>`;
  });
  return fixVars(s + '</svg>');
}

/** Scatter plot. points: [{x, y, label, color, highlight}] */
export function scatter(points, { xLabel, yLabel, width = 640, height = 380, logX = false, logY = false, labelTop = 8, quadrants = null } = {}) {
  const m = { l: 54, r: 16, t: 14, b: 40 };
  const w = width - m.l - m.r;
  const hgt = height - m.t - m.b;
  const tx = (v) => (logX ? Math.log10(1 + v) : v);
  const ty = (v) => (logY ? Math.log10(1 + v) : v);
  const xs = points.map((p) => tx(p.x));
  const ys = points.map((p) => ty(p.y));
  const xmax = Math.max(...xs, 1e-9) * 1.05;
  const ymax = Math.max(...ys, 1e-9) * 1.05;
  const X = (v) => m.l + (tx(v) / xmax) * w;
  const Y = (v) => m.t + hgt - (ty(v) / ymax) * hgt;
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart">`;
  s += `<line x1="${m.l}" y1="${m.t + hgt}" x2="${m.l + w}" y2="${m.t + hgt}" ${AX}/><line x1="${m.l}" y1="${m.t}" x2="${m.l}" y2="${m.t + hgt}" ${AX}/>`;
  if (quadrants) {
    s += `<line x1="${X(quadrants.x)}" x2="${X(quadrants.x)}" y1="${m.t}" y2="${m.t + hgt}" stroke="var(--muted)" stroke-dasharray="4 4"/><line x1="${m.l}" x2="${m.l + w}" y1="${Y(quadrants.y)}" y2="${Y(quadrants.y)}" stroke="var(--muted)" stroke-dasharray="4 4"/>`;
    if (quadrants.names) {
      const [tl, tr, bl, br] = quadrants.names;
      s += `<text x="${m.l + 6}" y="${m.t + 14}" ${TXT}>${esc(tl)}</text><text x="${m.l + w - 6}" y="${m.t + 14}" text-anchor="end" ${TXT}>${esc(tr)}</text><text x="${m.l + 6}" y="${m.t + hgt - 6}" ${TXT}>${esc(bl)}</text><text x="${m.l + w - 6}" y="${m.t + hgt - 6}" text-anchor="end" ${TXT}>${esc(br)}</text>`;
    }
  }
  const order = points.map((p, i) => i).sort((a, b) => (points[b].highlight ? 1 : 0) - (points[a].highlight ? 1 : 0) || points[b].y + points[b].x - points[a].y - points[a].x);
  const labelled = new Set(order.slice(0, labelTop));
  points.forEach((p, i) => {
    s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 4.5}" fill="${p.color || 'var(--data2)'}" fill-opacity=".75" stroke="var(--bg)" stroke-width="1"><title>${esc(p.label)}: ${esc(p.tip || `${p.x}, ${p.y}`)}</title></circle>`;
    if (labelled.has(i) || p.highlight) s += `<text x="${X(p.x) + 6}" y="${Y(p.y) - 6}" fill="var(--ink)" font-size="11" class="draglabel" data-ax="${X(p.x).toFixed(1)}" data-ay="${Y(p.y).toFixed(1)}">${esc(p.label)}</text>`;
  });
  s += `<text x="${m.l + w / 2}" y="${height - 6}" text-anchor="middle" ${TXT}>${esc(xLabel)}${logX ? ' (log scale)' : ''}</text>`;
  s += `<text x="14" y="${m.t + hgt / 2}" transform="rotate(-90 14 ${m.t + hgt / 2})" text-anchor="middle" ${TXT}>${esc(yLabel)}${logY ? ' (log scale)' : ''}</text>`;
  return fixVars(s + '</svg>');
}

/** Thematic map: clusters by centrality (x) and density (y), split at the medians. */
export function thematicMap(clusters, labels = {}) {
  const xs = clusters.map((c) => c.centrality).sort((a, b) => a - b);
  const ys = clusters.map((c) => c.density).sort((a, b) => a - b);
  const med = (a) => (a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : 0);
  return scatter(
    clusters.map((c) => ({ x: c.centrality, y: c.density, label: labels[c.cluster] || c.label, color: clusterColor(c.cluster), r: 6 + Math.sqrt(c.occurrences) / 2, highlight: true, tip: `centrality ${c.centrality.toFixed(2)}, density ${c.density.toFixed(2)}` })),
    { xLabel: 'Centrality (links to other clusters)', yLabel: 'Density (links inside the cluster)', quadrants: { x: med(xs), y: med(ys), names: ['Niche themes', 'Motor themes', 'Emerging or declining', 'Basic themes'] }, labelTop: 0 },
  );
}

/** Scatter for signed coordinates (factorial maps). points: [{x, y, label, color, r, tip}] */
export function signedScatter(points, { xLabel = 'Dimension 1', yLabel = 'Dimension 2', width = 720, height = 480, labelAll = true } = {}) {
  const m = { l: 40, r: 20, t: 16, b: 36 };
  const w = width - m.l - m.r;
  const hgt = height - m.t - m.b;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const pad = (lo, hi) => {
    const d = (hi - lo) * 0.08 || 1;
    return [lo - d, hi + d];
  };
  const [x0, x1] = pad(Math.min(...xs, 0), Math.max(...xs, 0));
  const [y0, y1] = pad(Math.min(...ys, 0), Math.max(...ys, 0));
  const X = (v) => m.l + ((v - x0) / (x1 - x0)) * w;
  const Y = (v) => m.t + hgt - ((v - y0) / (y1 - y0)) * hgt;
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Factorial map">`;
  s += `<line x1="${X(0)}" x2="${X(0)}" y1="${m.t}" y2="${m.t + hgt}" stroke="var(--line)" stroke-dasharray="4 4"/><line x1="${m.l}" x2="${m.l + w}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)" stroke-dasharray="4 4"/>`;
  for (const p of points) s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 5}" fill="${p.color || 'var(--data2)'}" fill-opacity=".8"><title>${esc(p.label)}${p.tip ? ': ' + esc(p.tip) : ''}</title></circle>`;
  if (labelAll) for (const p of points) s += `<text x="${X(p.x) + 7}" y="${Y(p.y) + 4}" font-size="11" fill="var(--ink)" class="draglabel" data-ax="${X(p.x).toFixed(1)}" data-ay="${Y(p.y).toFixed(1)}">${esc(p.label)}</text>`;
  s += `<text x="${m.l + w / 2}" y="${height - 8}" text-anchor="middle" ${TXT}>${esc(xLabel)}</text><text x="12" y="${m.t + hgt / 2}" transform="rotate(-90 12 ${m.t + hgt / 2})" text-anchor="middle" ${TXT}>${esc(yLabel)}</text>`;
  return fixVars(s + '</svg>');
}

/** Thematic evolution as columns of cluster boxes joined by bands. evo: thematicEvolution() result */
export function evolutionChart(evo, labelOf = (c) => c.label, { width = 960 } = {}) {
  const ps = evo.periods;
  if (!ps.length) return '';
  const colW = 170;
  const gap = ps.length > 1 ? (width - colW * ps.length) / (ps.length - 1) : 0;
  const maxTotal = Math.max(...ps.map((p) => p.clusters.reduce((s, c) => s + c.occurrences, 0)), 1);
  const height = 460;
  const top = 40;
  const avail = height - top - 20;
  const boxGap = 10;
  const pos = new Map();
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Thematic evolution">`;
  ps.forEach((p, t) => {
    const x = t * (colW + gap);
    s += `<text x="${x + colW / 2}" y="20" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${esc(p.label)}</text><text x="${x + colW / 2}" y="34" text-anchor="middle" ${TXT}>${p.documents} documents</text>`;
    const cl = [...p.clusters].sort((a, b) => b.occurrences - a.occurrences);
    const scale = (avail - boxGap * Math.max(0, cl.length - 1)) / maxTotal;
    let y = top;
    cl.forEach((c) => {
      const hh = Math.max(14, c.occurrences * scale);
      pos.set(c.id, { x, y, h: hh, used: { out: 0, in: 0 } });
      s += `<rect x="${x}" y="${y}" width="${colW}" height="${hh}" rx="4" fill="${clusterColor(c.cluster)}" fill-opacity=".85"><title>${esc(labelOf(c, p))}\n${c.size} terms, ${c.occurrences} occurrences${c.isNew ? '\nNew in this period' : ''}</title></rect>`;
      const lab = labelOf(c, p);
      s += `<text x="${x + 6}" y="${y + Math.min(hh - 4, 15)}" font-size="11.5" fill="#fff">${esc(lab.length > 26 ? lab.slice(0, 25) + '…' : lab)}</text>`;
      y += hh + boxGap;
    });
  });
  const maxShared = Math.max(...evo.links.map((l) => l.sharedOccurrences), 1);
  for (const l of evo.links) {
    const a = pos.get(l.from);
    const b = pos.get(l.to);
    if (!a || !b) continue;
    const wA = Math.max(2, (l.sharedOccurrences / maxShared) * a.h * 0.9);
    const wB = Math.max(2, (l.sharedOccurrences / maxShared) * b.h * 0.9);
    const y1 = Math.min(a.y + a.used.out + wA / 2, a.y + a.h - wA / 2);
    const y2 = Math.min(b.y + b.used.in + wB / 2, b.y + b.h - wB / 2);
    a.used.out += wA;
    b.used.in += wB;
    const x1 = a.x + colW;
    const x2 = b.x;
    const mx = (x1 + x2) / 2;
    s += `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" fill="none" stroke="var(--muted-fill)" stroke-opacity=".7" stroke-width="${(wA + wB) / 2}"><title>Inclusion ${l.inclusion.toFixed(2)}, shared terms: ${esc(l.shared.join(', '))}</title></path>`;
  }
  return fixVars(s + '</svg>');
}

/** Historiograph: documents placed by year (x), coloured by group, arrows from citing to cited. */
export function historiographChart(hg, { width = 960, height = 520 } = {}) {
  const { nodes, edges } = hg;
  if (!nodes.length) return '';
  const years = nodes.map((n) => n.year);
  const y0 = Math.min(...years);
  const y1 = Math.max(...years);
  const m = { l: 30, r: 90, t: 20, b: 34 };
  const X = (y) => m.l + (y1 > y0 ? ((y - y0) / (y1 - y0)) * (width - m.l - m.r) : (width - m.l - m.r) / 2);
  // spread nodes of the same year vertically, grouped by cluster
  const byYear = new Map();
  [...nodes].sort((a, b) => a.cluster - b.cluster || b.lc - a.lc).forEach((n) => {
    if (!byYear.has(n.year)) byYear.set(n.year, []);
    byYear.get(n.year).push(n);
  });
  const P = new Map();
  for (const [yr, list] of byYear) list.forEach((n, i) => P.set(n.id, [X(yr), m.t + ((i + 1) * (height - m.t - m.b)) / (list.length + 1)]));
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Historiograph"><defs><marker id="hgarrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>`;
  for (let yr = y0; yr <= y1; yr++) s += `<line x1="${X(yr)}" x2="${X(yr)}" y1="${m.t}" y2="${height - m.b}" stroke="var(--line)" opacity=".5"/><text x="${X(yr)}" y="${height - 20}" text-anchor="middle" ${TXT}>${yr}</text>`;
  const maxLc = Math.max(...nodes.map((n) => n.lc), 1);
  const R = (n) => 4 + 9 * Math.sqrt(n.lc / maxLc);
  for (const e of edges) {
    const [ax, ay] = P.get(e.from);
    const [bx, by] = P.get(e.to);
    const d = Math.hypot(bx - ax, by - ay) || 1;
    const r = R(nodes[e.to]) + 2;
    s += `<line x1="${ax}" y1="${ay}" x2="${bx + ((ax - bx) / d) * r}" y2="${by + ((ay - by) / d) * r}" stroke="var(--muted)" stroke-opacity=".45" marker-end="url(#hgarrow)"/>`;
  }
  for (const n of nodes) {
    const [x, y] = P.get(n.id);
    s += `<circle cx="${x}" cy="${y}" r="${R(n)}" fill="${clusterColor(n.cluster)}"><title>${esc(n.label)}: ${esc(n.title)}\n${n.lc} local citations, ${n.tc} global</title></circle><text x="${x + R(n) + 3}" y="${y + 4}" font-size="10.5" fill="var(--ink)" class="netlabel">${esc(n.label)}</text>`;
  }
  return fixVars(s + '</svg>');
}

/** Rank ranges from the sensitivity test. rows: [{actor, rank, rankLow, rankHigh}] */
export function rankRangeChart(rows, { width = 720, barH = 18 } = {}) {
  const labelW = 210;
  const n = rows.length;
  const maxRank = Math.max(...rows.map((r) => r.rankHigh), 1);
  const height = n * (barH + 4) + 46;
  const X = (r) => labelW + ((r - 1) / Math.max(1, maxRank - 1)) * (width - labelW - 20);
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Rank ranges">`;
  rows.forEach((r, i) => {
    const y = 4 + i * (barH + 4) + barH / 2;
    const lab = r.actor.length > 32 ? r.actor.slice(0, 31) + '…' : r.actor;
    s += `<text x="${labelW - 6}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(lab)}</text><line x1="${X(r.rankLow)}" x2="${X(r.rankHigh)}" y1="${y}" y2="${y}" stroke="var(--data2)" stroke-width="6" stroke-linecap="round" stroke-opacity=".35"/><circle cx="${X(r.rank)}" cy="${y}" r="5" fill="var(--accent)"><title>${esc(r.actor)}: rank ${r.rank}, from ${Math.round(r.rankLow)} to ${Math.round(r.rankHigh)} under other weights</title></circle>`;
  });
  s += `<text x="${labelW}" y="${height - 22}" ${TXT}>rank 1</text><text x="${width - 20}" y="${height - 22}" text-anchor="end" ${TXT}>rank ${maxRank}</text>`;
  return fixVars(s + '</svg>');
}
