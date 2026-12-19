// Visualisations of weighted impact results: score breakdown, factor heatmap, profiles (radar),
// factor map, sector mix, actor network, linking effect and rank ranges.
import { h, pct } from './dom.js';
import { fixVars, scatter, rankRangeChart, PALETTE } from './charts.js';
import { chartBox } from './draglabels.js';
import { networkView } from './netview.js';
import { FACTORS } from '../core/impact.js';
import { SECTORS } from '../core/social.js';
import { forceLayout } from '../core/network/layout.js';

export const FACTOR_COLOR = { production: '#5c677d', citations: '#0b4f8a', localCitations: '#17becf', policyUptake: '#ae0625', centrality: '#2a7f62', brokerage: '#d97706', crossSector: '#6a4c93', recency: '#8c564b' };
export const FACTOR_SHORT = { production: 'Production', citations: 'Citations', localCitations: 'Field citations', policyUptake: 'Policy uptake', centrality: 'Centrality', brokerage: 'Brokerage', crossSector: 'Cross-sector', recency: 'Recent' };
export const SECTOR_COLOR = { academic: '#0b4f8a', 'research institute': '#17becf', government: '#ae0625', 'international organisation': '#d97706', 'non-governmental organisation': '#2a7f62', industry: '#6a4c93', other: '#9aa1ad' };
const FLABEL = Object.fromEntries(FACTORS.map((f) => [f.key, f.label]));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const TXT = 'fill="var(--muted)" font-size="11"';

function shares(used, weights) {
  const W = used.reduce((t, k) => t + (weights[k] || 0), 0) || 1;
  return Object.fromEntries(used.map((k) => [k, (weights[k] || 0) / W]));
}

function legendRow(items, x, y, width) {
  let s = '';
  let cx = x;
  let cy = y;
  for (const [label, color] of items) {
    const w = 18 + label.length * 6.4;
    if (cx + w > width) {
      cx = x;
      cy += 18;
    }
    s += `<rect x="${cx}" y="${cy - 9}" width="11" height="11" rx="2" fill="${color}"/><text x="${cx + 15}" y="${cy}" font-size="11.5" fill="var(--ink)">${esc(label)}</text>`;
    cx += w + 10;
  }
  return { s, bottom: cy + 10 };
}

/** Stacked bars: each factor's weighted share of the score, for the leading actors. */
export function scoreBreakdownChart(rows, used, weights, { n = 15, width = 760 } = {}) {
  const sh = shares(used, weights);
  const list = rows.slice(0, n);
  const labelW = 220;
  const barH = 18;
  const leg = legendRow(used.map((k) => [FACTOR_SHORT[k], FACTOR_COLOR[k]]), labelW, 16, width - 10);
  const top = leg.bottom + 8;
  const height = top + list.length * (barH + 6) + 26;
  const vals = list.map((r) => used.map((k) => sh[k] * clamp01(r.normalised?.[k])));
  const max = Math.max(1e-9, ...vals.map((v) => v.reduce((a, b) => a + b, 0)));
  const scale = (width - labelW - 60) / max;
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Score breakdown by factor">${leg.s}`;
  list.forEach((r, i) => {
    const y = top + i * (barH + 6);
    s += `<text x="${labelW - 6}" y="${y + barH * 0.72}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(`${r.rank}. ${cut(r.actor, 30)}`)}</text>`;
    let x = labelW;
    used.forEach((k, j) => {
      const w = vals[i][j] * scale;
      if (w > 0.2) s += `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${barH}" fill="${FACTOR_COLOR[k]}"><title>${esc(r.actor)}, ${esc(FLABEL[k])}: normalised ${clamp01(r.normalised?.[k]).toFixed(2)} × weight share ${pct(sh[k])} = ${vals[i][j].toFixed(3)}</title></rect>`;
      x += w;
    });
    s += `<text x="${(x + 5).toFixed(1)}" y="${y + barH * 0.72}" ${TXT}>${vals[i].reduce((a, b) => a + b, 0).toFixed(2)}</text>`;
  });
  return fixVars(s + '</svg>');
}

/** Heatmap of normalised factor values (0 to 1): actors in rows, factors in columns. */
export function factorHeatmap(rows, used, { n = 20, width = 760 } = {}) {
  const list = rows.slice(0, n);
  const labelW = 220;
  const colW = Math.min(96, (width - labelW - 10) / Math.max(1, used.length));
  const cellH = 22;
  const top = 44;
  const height = top + list.length * cellH + 26;
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Factor heatmap">`;
  used.forEach((k, j) => {
    const x = labelW + j * colW + colW / 2;
    s += `<text x="${x}" y="${top - 22}" text-anchor="middle" font-size="11.5" fill="var(--ink)">${esc(FACTOR_SHORT[k])}</text>`;
  });
  list.forEach((r, i) => {
    const y = top + i * cellH;
    s += `<text x="${labelW - 6}" y="${y + cellH * 0.68}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(`${r.rank}. ${cut(r.actor, 30)}`)}</text>`;
    used.forEach((k, j) => {
      const v = clamp01(r.normalised?.[k]);
      const x = labelW + j * colW;
      s += `<rect x="${x + 1}" y="${y + 1}" width="${colW - 2}" height="${cellH - 2}" rx="3" fill="var(--accent)" fill-opacity="${(0.06 + 0.88 * v).toFixed(2)}"><title>${esc(r.actor)}, ${esc(FLABEL[k])}: ${v.toFixed(2)} (raw ${esc(fmtRaw(r[k]))})</title></rect>`;
      s += `<text x="${x + colW / 2}" y="${y + cellH * 0.68}" text-anchor="middle" font-size="11" fill="${v > 0.55 ? '#fff' : 'var(--ink)'}">${v.toFixed(2)}</text>`;
    });
  });
  return fixVars(s + '</svg>');
}
const fmtRaw = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(3)) : String(v ?? ''));

/** Radar profiles of a few actors over the factors in use (normalised 0 to 1). */
export function radarChart(list, used, { width = 640, height = 460 } = {}) {
  const cx = width / 2;
  const cy = height / 2 + 14;
  const R = Math.min(width, height) / 2 - 80;
  const k = used.length;
  const ang = (j) => -Math.PI / 2 + (2 * Math.PI * j) / k;
  const pt = (j, v) => [cx + R * v * Math.cos(ang(j)), cy + R * v * Math.sin(ang(j))];
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Actor profiles">`;
  for (const ring of [0.25, 0.5, 0.75, 1]) s += `<polygon points="${used.map((_, j) => pt(j, ring).map((x) => x.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--line)" stroke-width="1"/>`;
  used.forEach((key, j) => {
    const [x, y] = pt(j, 1);
    const [lx, ly] = pt(j, 1.13);
    s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line)"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end'}" font-size="12" fill="var(--ink)">${esc(FACTOR_SHORT[key])}</text>`;
  });
  list.forEach((r, i) => {
    const c = PALETTE[i % PALETTE.length];
    const pts = used.map((key, j) => pt(j, clamp01(r.normalised?.[key])));
    s += `<polygon points="${pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ')}" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-width="2.2"><title>${esc(r.actor)}</title></polygon>`;
    pts.forEach((p, j) => (s += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="${c}"><title>${esc(r.actor)}, ${esc(FLABEL[used[j]])}: ${clamp01(r.normalised?.[used[j]]).toFixed(2)}</title></circle>`));
  });
  const leg = legendRow(list.map((r, i) => [`${r.rank}. ${cut(r.actor, 34)}`, PALETTE[i % PALETTE.length]]), 10, 16, width - 10);
  s += leg.s;
  return fixVars(s + '</svg>');
}

/** Two factors against each other (normalised), circle size = score, colour = sector. */
export function factorMapChart(rows, xKey, yKey) {
  const special = (xKey === 'citations' || xKey === 'localCitations') && yKey === 'policyUptake';
  const names = special
    ? ['Policy-oriented', 'Strong in research and policy', 'Lower on both', 'Research-oriented']
    : [`More ${FACTOR_SHORT[yKey].toLowerCase()}`, 'Strong on both', 'Lower on both', `More ${FACTOR_SHORT[xKey].toLowerCase()}`];
  const pts = rows.map((r) => ({ x: clamp01(r.normalised?.[xKey]), y: clamp01(r.normalised?.[yKey]), label: r.actor, color: SECTOR_COLOR[r.sector] || SECTOR_COLOR.other, r: 4 + 10 * Math.sqrt(Math.max(0, r.score)), tip: `rank ${r.rank}, ${r.sector}; ${FACTOR_SHORT[xKey]} ${clamp01(r.normalised?.[xKey]).toFixed(2)}, ${FACTOR_SHORT[yKey]} ${clamp01(r.normalised?.[yKey]).toFixed(2)}` }));
  return scatter(pts, { xLabel: `${FLABEL[xKey]} (normalised)`, yLabel: `${FLABEL[yKey]} (normalised)`, width: 720, height: 460, labelTop: 10, quadrants: { x: 0.5, y: 0.5, names } });
}

/** Share of each sector among the leaders and among all actors. */
export function sectorChart(rows, top, { width = 720 } = {}) {
  const lead = rows.slice(0, top);
  const count = (list) => Object.fromEntries(SECTORS.map((sc) => [sc, list.filter((r) => (r.sector || 'other') === sc).length / (list.length || 1)]));
  const a = count(lead);
  const b = count(rows);
  const list = SECTORS.filter((sc) => a[sc] > 0 || b[sc] > 0);
  const labelW = 210;
  const rowH = 34;
  const top0 = 30;
  const height = top0 + list.length * rowH + 22;
  const scale = (width - labelW - 70);
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Sector mix">`;
  s += legendRow([[`Top ${lead.length}`, 'var(--accent)'], [`All ${rows.length} actors`, 'var(--data2)']], labelW, 14, width).s;
  list.forEach((sc, i) => {
    const y = top0 + i * rowH;
    s += `<text x="${labelW - 6}" y="${y + 17}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(sc)}</text>`;
    s += `<rect x="${labelW}" y="${y + 2}" width="${(a[sc] * scale).toFixed(1)}" height="12" rx="2" fill="var(--accent)"><title>${esc(sc)}: ${pct(a[sc])} of the top ${lead.length}</title></rect><text x="${(labelW + a[sc] * scale + 5).toFixed(1)}" y="${y + 12}" ${TXT}>${pct(a[sc])}</text>`;
    s += `<rect x="${labelW}" y="${y + 16}" width="${(b[sc] * scale).toFixed(1)}" height="12" rx="2" fill="var(--data2)" fill-opacity=".7"><title>${esc(sc)}: ${pct(b[sc])} of all actors</title></rect><text x="${(labelW + b[sc] * scale + 5).toFixed(1)}" y="${y + 26}" ${TXT}>${pct(b[sc])}</text>`;
  });
  return fixVars(s + '</svg>');
}

/** Slope chart: rank on the actor's own score (left) and after linking (right). */
export function linkSlopeChart(rows, { n = 15, width = 720 } = {}) {
  const ownOrder = [...rows].sort((x, y) => y.ownScore - x.ownScore);
  const ownRank = new Map(ownOrder.map((r, i) => [r.actor, i + 1]));
  const list = rows.filter((r) => r.rank <= n || ownRank.get(r.actor) <= n);
  const maxR = Math.max(n, ...list.map((r) => Math.max(r.rank, ownRank.get(r.actor))));
  const top = 40;
  const rowH = 22;
  const height = top + maxR * rowH + 24;
  const xl = 250;
  const xr = width - 250;
  const Y = (r) => top + (r - 1) * rowH + 8;
  let s = `<svg viewBox="0 0 ${width} ${height}" class="chart" role="img" aria-label="Rank before and after linking">`;
  s += `<text x="${xl}" y="20" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink)">Own score</text><text x="${xr}" y="20" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink)">Linked score</text>`;
  for (const r of list) {
    const a = ownRank.get(r.actor);
    const b = r.rank;
    const color = b < a ? 'var(--ok)' : b > a ? 'var(--bad)' : 'var(--muted)';
    s += `<line x1="${xl}" y1="${Y(a)}" x2="${xr}" y2="${Y(b)}" stroke="${color}" stroke-width="${b === a ? 1.2 : 2}" stroke-opacity=".8"><title>${esc(r.actor)}: ${a} → ${b}</title></line>`;
    s += `<circle cx="${xl}" cy="${Y(a)}" r="4" fill="${color}"/><circle cx="${xr}" cy="${Y(b)}" r="4" fill="${color}"/>`;
    s += `<text x="${xl - 8}" y="${Y(a) + 4}" text-anchor="end" font-size="11.5" fill="var(--ink)">${esc(`${a}. ${cut(r.actor, 30)}`)}</text><text x="${xr + 8}" y="${Y(b) + 4}" font-size="11.5" fill="var(--ink)">${esc(`${b}. ${cut(r.actor, 30)}`)}</text>`;
  }
  return fixVars(s + '</svg>');
}

const layoutMemo = new Map();
function layoutOf(key, adj, membership) {
  if (!layoutMemo.has(key)) layoutMemo.set(key, adj.length ? forceLayout(adj, { membership, seed: 3 }) : []);
  return layoutMemo.get(key);
}

/** Network of actors sized by impact score; colour by co-authorship group or by sector. */
export function impactNetwork(net, rows, { groupBy = 'cluster', key = 'impact-net' } = {}) {
  const g = net.g;
  const byActor = new Map(rows.map((r) => [r.actor, r]));
  const pos = layoutOf(`${key}|${g.labels.length}|${g.labels.slice(0, 5).join('|')}`, g.raw, net.membership);
  const sectorIdx = new Map(SECTORS.map((sc, i) => [sc, i]));
  const nodes = g.labels.map((label, i) => {
    const r = byActor.get(label);
    const sector = r?.sector || 'other';
    return { label, x: pos[i][0], y: pos[i][1], cluster: groupBy === 'sector' ? sectorIdx.get(sector) ?? 6 : net.membership[i], impact: r ? Math.max(0.001, r.score) : 0.001, rank: r?.rank, sector };
  });
  const clusters = groupBy === 'sector'
    ? [...new Set(nodes.map((n) => n.cluster))].map((c) => ({ cluster: c, label: SECTORS[c] }))
    : null;
  const colorOf = groupBy === 'sector' ? (n) => SECTOR_COLOR[SECTORS[n.cluster]] : undefined;
  return networkView(nodes, g.raw, { key: `${key}-${groupBy}`, title: 'Impact network', clusters, colorOf, sizeKey: 'impact', sizeLabel: 'Weighted impact score', labelCount: 20, tip: (n) => `${n.label}\n${n.rank ? `rank ${n.rank}, ` : ''}${n.sector}` });
}

/** Experts joined to their institutions (affiliation links), sized by score. */
export function bipartiteNetwork(both, { key = 'impact-bipartite' } = {}) {
  const ex = both.experts;
  const ins = both.institutions;
  const eIdx = new Map(ex.map((r, i) => [r.actor, i]));
  const iIdx = new Map(ins.map((r, i) => [r.actor, ex.length + i]));
  const all = [...ex, ...ins];
  const adj = all.map(() => new Map());
  for (const l of both.links) {
    const a = eIdx.get(l.expert);
    const b = iIdx.get(l.institution);
    if (a == null || b == null) continue;
    adj[a].set(b, l.weight);
    adj[b].set(a, l.weight);
  }
  const membership = all.map((_, i) => (i < ex.length ? 0 : 1));
  const pos = layoutOf(`${key}|${all.length}|${both.links.length}`, adj, null);
  const nodes = all.map((r, i) => ({ label: r.actor, x: pos[i][0], y: pos[i][1], cluster: membership[i], impact: Math.max(0.001, r.score), rank: r.rank }));
  return networkView(nodes, adj, { key, title: 'Experts and their institutions', clusters: [{ cluster: 0, label: 'Experts' }, { cluster: 1, label: 'Institutions' }], colorOf: (n) => (n.cluster ? '#0b4f8a' : '#ae0625'), sizeKey: 'impact', sizeLabel: 'Weighted impact score', labelCount: 25, tip: (n) => `${n.label}\n${n.cluster ? 'Institution' : 'Expert'}, rank ${n.rank}` });
}

export const VIZ_TABS = [
  ['breakdown', 'Score breakdown'],
  ['heatmap', 'Factor heatmap'],
  ['profiles', 'Profiles'],
  ['factormap', 'Factor map'],
  ['sectors', 'Sectors'],
  ['network', 'Network'],
  ['ranges', 'Rank ranges'],
  ['linking', 'Linking effect'],
];

/**
 * The visualisation card. ctx: {s (impact settings), save(), isBoth, res (single level), both, weights}
 * Redraws itself in place, so switching charts does not reload the screen.
 */
export function impactVizCard(ctx) {
  const { s } = ctx;
  s.viz ||= {};
  const v = s.viz;
  v.tab ||= 'breakdown';
  v.n ||= 15;
  v.level ||= 'institutions';
  v.group ||= 'cluster';
  const body = h('div', { class: 'vizbody' });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const wrap = h('section', { class: 'card' }, h('h3', {}, '4. Visualise the results'),
    h('p', { class: 'muted' }, 'Different views of the same scores. Hover over a bar, cell or point to see its numbers.'), tabs, body);
  const set = (k, val) => {
    v[k] = val;
    ctx.save();
    draw();
  };
  function rowsNow() {
    if (!ctx.isBoth) return ctx.res.rows;
    return v.level === 'experts' ? ctx.both.experts : ctx.both.institutions;
  }
  function draw() {
    const tabList = VIZ_TABS.filter(([k]) => k !== 'linking' || (ctx.isBoth && ctx.both.link));
    if (!tabList.some(([k]) => k === v.tab)) v.tab = 'breakdown';
    const tabEls = tabList.map(([k, label]) => h('button', { class: `tab${v.tab === k ? ' on' : ''}`, role: 'tab', 'aria-selected': v.tab === k ? 'true' : 'false', onclick: () => set('tab', k) }, label));
    if (tabs.replaceChildren) tabs.replaceChildren(...tabEls);
    else { tabs.children = []; tabs.append(...tabEls); }
    const items = content().filter(Boolean);
    if (body.replaceChildren) body.replaceChildren(...items);
    else { body.children = []; body.append(...items); }
  }
  const used = ctx.isBoth ? ctx.both.used : ctx.res.used;
  const sel = (label, options, value, key) => h('label', { class: 'netctl' }, h('span', {}, label), h('select', { onchange: (e) => set(key, e.target.value) }, options.map(([val, text]) => h('option', { value: val, selected: String(value) === String(val) }, text))));
  function controls(extra = []) {
    return h('div', { class: 'vizctl' },
      ctx.isBoth ? sel('Level', [['institutions', 'Institutions'], ['experts', 'Experts']], v.level, 'level') : null,
      ...extra);
  }
  const nSel = () => sel('Actors shown', [[10, '10'], [15, '15'], [20, '20'], [30, '30'], [50, '50']], v.n, 'n');
  function content() {
    const rows = rowsNow();
    if (!rows.length) return [h('p', { class: 'warn' }, 'No actors to show.')];
    const scoreNote = ctx.isBoth && ctx.both.link ? h('p', { class: 'muted small' }, 'Bars and cells show the actor\'s own factor values; the order follows the linked score.') : null;
    switch (v.tab) {
      case 'breakdown':
        return [controls([nSel()]), chartBox(scoreBreakdownChart(rows, used, ctx.weights, { n: +v.n }), 'viz-breakdown'), scoreNote,
          h('p', { class: 'muted small' }, 'Each segment is a factor\'s normalised value times its share of the weights, so the bar length is the score with arithmetic aggregation. It shows what carries each leader.')];
      case 'heatmap':
        return [controls([nSel()]), h('div', { html: factorHeatmap(rows, used, { n: +v.n }) }), scoreNote,
          h('p', { class: 'muted small' }, 'Normalised values from 0 (lowest actor) to 1 (highest). Darker means stronger. Look for leaders with a pale column: their rank rests on the other factors.')];
      case 'profiles': {
        const names = rows.map((r) => r.actor);
        v.compare = (v.compare || []).filter((a) => names.includes(a));
        if (!v.compare.length) v.compare = names.slice(0, 3);
        const pick = (i) => h('select', { 'aria-label': `Actor ${i + 1}`, onchange: (e) => { const c = [...v.compare]; c[i] = e.target.value; set('compare', c.filter(Boolean)); } },
          h('option', { value: '' }, i < 1 ? 'Choose an actor' : 'None'), rows.slice(0, 60).map((r) => h('option', { value: r.actor, selected: v.compare[i] === r.actor }, `${r.rank}. ${cut(r.actor, 40)}`)));
        const list = v.compare.map((a) => rows.find((r) => r.actor === a)).filter(Boolean);
        return [controls([h('div', { class: 'netctl' }, h('span', {}, 'Compare up to four actors'), h('div', { class: 'row' }, [0, 1, 2, 3].map(pick)))]),
          used.length >= 3 ? h('div', { html: radarChart(list, used) }) : h('p', { class: 'warn' }, 'Profiles need at least three factors with a weight above 0.'),
          h('p', { class: 'muted small' }, 'Each spoke is a factor, from 0 at the centre to 1 at the edge. A balanced actor draws a round shape; a specialist draws a spike.')];
      }
      case 'factormap': {
        const def = used.includes('policyUptake') ? ['citations', 'policyUptake'] : [used[0], used[1] || used[0]];
        if (!used.includes(v.x)) v.x = used.includes(def[0]) ? def[0] : used[0];
        if (!used.includes(v.y)) v.y = used.includes(def[1]) ? def[1] : used[Math.min(1, used.length - 1)];
        const opts = used.map((k) => [k, FLABEL[k]]);
        const legend = h('div', { class: 'legend' }, [...new Set(rows.map((r) => r.sector || 'other'))].map((sc) => h('span', { class: 'leg' }, h('i', { style: { background: SECTOR_COLOR[sc] || SECTOR_COLOR.other } }), sc)));
        return [controls([sel('Across', opts, v.x, 'x'), sel('Up', opts, v.y, 'y')]), legend, chartBox(factorMapChart(rows, v.x, v.y), `viz-factormap-${v.level}-${v.x}-${v.y}`),
          h('p', { class: 'muted small' }, 'Circle size shows the score and colour the sector. Dashed lines mark the middle of each scale. With citations across and policy uptake up, the top left holds work that reaches policy more than research.')];
      }
      case 'sectors':
        return [controls([sel('Leaders counted', [[5, '5'], [10, '10'], [15, '15'], [20, '20']], v.sectorTop || s.top || 10, 'sectorTop')]), h('div', { html: sectorChart(rows, +(v.sectorTop || s.top || 10)) }),
          h('p', { class: 'muted small' }, 'Compares the sectors among the leaders with all actors. A sector that is larger among the leaders carries more weight in this policy network. Sectors are guessed from affiliation words.')];
      case 'network': {
        const kinds = ctx.isBoth ? [['level', 'Co-authorship at the chosen level'], ['bipartite', 'Experts joined to their institutions']] : [['level', 'Co-authorship']];
        v.kind ||= 'level';
        const extra = [sel('Network', kinds, v.kind, 'kind')];
        if (v.kind !== 'bipartite') extra.push(sel('Colour by', [['cluster', 'Co-authorship group'], ['sector', 'Sector']], v.group, 'group'));
        if (ctx.isBoth && v.kind === 'bipartite') return [controls(extra), bipartiteNetwork(ctx.both), h('p', { class: 'muted small' }, 'Red: experts; blue: institutions. Node size shows the score; links are the author–affiliation pairs.')];
        const net = ctx.isBoth ? ctx.both.nets[v.level] : ctx.res.net;
        if (!net?.g?.labels?.length) return [controls(extra), h('p', { class: 'warn' }, 'No network at this level.')];
        return [controls(extra), impactNetwork(net, rows, { groupBy: v.group, key: `impact-${ctx.isBoth ? v.level : s.level}` }),
          h('p', { class: 'muted small' }, 'Node size shows the weighted impact score. Brokers sit between groups; check whether the leaders are central or bridge separate groups.')];
      }
      case 'ranges':
        return [controls([nSel()]), h('div', { html: rankRangeChart(rows.slice(0, +v.n)) }),
          h('p', { class: 'muted small' }, 'Red dot: rank with your weights. Blue bar: the middle 90% of ranks when the weights move at random.')];
      case 'linking':
        return [controls([nSel()]), h('div', { html: linkSlopeChart(rows, { n: +v.n }) }),
          h('p', { class: 'muted small' }, 'Left: rank on the actor\'s own score. Right: rank after taking a share from linked actors. Green lines rise, vermilion lines fall.')];
      default:
        return [];
    }
  }
  draw();
  return wrap;
}
