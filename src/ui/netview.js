// Interactive SVG network.
// Move: drag a node, or its whole cluster (choose in "Drag moves", or hold Shift). Drag the background to pan; scroll to zoom.
// Highlight: click a node (its links, or its cluster) or a cluster's name in the legend.
// Layout: arrange each cluster as a circle, filled circle, oval, spiral, star, grid or line, and place clusters.
// Style: node size, colour and label size, for all nodes, one cluster, or one node.
import { h } from './dom.js';
import { clusterColor } from './charts.js';
import { SHAPES, PLACEMENTS, clusterLayout, bounds } from '../core/network/shapes.js';
import { store } from './state.js';

const NS = 'http://www.w3.org/2000/svg';
function setA(el, k, v) {
  if ((k === 'fill' || k === 'stroke') && String(v).startsWith('var(')) {
    el.style[k] = v;
    el.removeAttribute?.(k);
  } else {
    if (k === 'fill' || k === 'stroke') el.style[k] = '';
    el.setAttribute(k, v);
  }
}
const s = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) setA(el, k, v);
  return el;
};
const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c));
const fill = (box, items) => {
  if (box.replaceChildren) box.replaceChildren(...items);
  else {
    box.children = [];
    box.append(...items);
  }
};

// Edits are kept in the saved work (and in project files), as long as the same nodes are shown.
const MAX_VIEWS = 40;
function editsBox() {
  const v = (store.state.views ||= {});
  return (v.net ||= {});
}
let saveTimer = null;
const persist = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.save(), 600);
};

/**
 * nodes: [{label, x, y, cluster, ...}] ; adj: Array<Map>
 * opts: {key, title, labelCount, sizeKey, sizeLabel, colorOf, tip, onSelect, clusters: [{cluster, label}], clusterLabels: {cluster: name}}
 */
export function networkView(nodes, adj, opts = {}) {
  const sizeKey = opts.sizeKey || 'occurrences';
  const baseColor = opts.colorOf || ((n) => clusterColor(n.cluster));
  const W = 1000;
  const H = 700;
  const N = nodes.length;
  const memoKey = `${opts.key || opts.title || 'net'}|${N}|${nodes.slice(0, 6).map((n) => n.label).join('|')}`;
  const orig = nodes.map((n) => ({ x: n.x, y: n.y, cluster: n.cluster }));
  const box = editsBox();
  const st = box[memoKey] || {
    pos: orig.map((n) => [n.x, n.y]),
    node: {}, // i -> {color, size, font, label: 'auto'|'always'|'never'}
    clusterColor: {},
    hidden: [],
    sizeBy: 'data',
    sizeScale: 1,
    fontSize: 12,
    labelCount: Math.min(N, opts.labelCount ?? 30),
    edgeOpacity: 0.35,
    between: true,
    dragMode: 'node',
    clickMode: 'links',
    shape: 'original',
    shapes: {},
    placement: 'keep',
    spacing: 1,
    spread: 1,
    hl: null, // {type: 'node', i} | {type: 'cluster', c}
    view: { x: 0, y: 0, k: 1 },
    settingsOpen: false,
  };
  delete box[memoKey];
  box[memoKey] = st; // most recent last
  const keys = Object.keys(box);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_VIEWS))) delete box[k];
  const hidden = () => new Set(st.hidden);

  const clusterIds = [...new Set(nodes.map((n) => n.cluster))].sort((a, b) => a - b);
  const clusterInfo = new Map((opts.clusters || []).map((c) => [c.cluster, c]));
  const clusterName = (c) => opts.clusterLabels?.[c] || clusterInfo.get(c)?.label || `Cluster ${c + 1}`;
  const members = (c) => nodes.map((n, i) => (n.cluster === c ? i : -1)).filter((i) => i >= 0);
  const degree = adj.map((m) => m.size);
  const strength = adj.map((m) => [...m.values()].reduce((a, b) => a + b, 0));
  const sizeVal = (i) => (st.sizeBy === 'degree' ? degree[i] : st.sizeBy === 'strength' ? strength[i] : st.sizeBy === 'equal' ? 1 : nodes[i][sizeKey] || 1);
  const colorOfNode = (i) => st.node[i]?.color || st.clusterColor[nodes[i].cluster] || baseColor(nodes[i]);
  const colorOfCluster = (c) => st.clusterColor[c] || baseColor(nodes[members(c)[0]]);
  let maxSize = 1;
  const rad = (i) => {
    const base = st.sizeBy === 'equal' ? 8 : 4 + 16 * Math.sqrt(sizeVal(i) / maxSize);
    return base * st.sizeScale * (st.node[i]?.size ?? 1);
  };

  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'netsvg', role: 'img', 'aria-label': opts.title || 'Network map' });
  const g = s('g', {});
  svg.append(g);
  let maxW = 0;
  adj.forEach((m) => m.forEach((w) => (maxW = Math.max(maxW, w))));
  const edges = [];
  const incident = nodes.map(() => []);
  const edgeG = s('g', { class: 'edges' });
  adj.forEach((m, i) =>
    m.forEach((w, j) => {
      if (i >= j) return;
      const line = s('line', { 'stroke-width': 0.4 + 3 * (w / (maxW || 1)) });
      const e = { a: i, b: j, el: line };
      incident[i].push(e);
      incident[j].push(e);
      edges.push(e);
      edgeG.append(line);
    }),
  );
  const nodeG = s('g', {});
  const labelG = s('g', { class: 'labels' });
  let hover = null;
  let drag = null;
  const circles = nodes.map((n, i) => {
    const c = s('circle', {});
    c.dataset.i = i;
    const t = s('title', {});
    t.textContent = opts.tip ? opts.tip(n) : `${n.label}\n${clusterName(n.cluster)}`;
    c.append(t);
    c.addEventListener('mouseenter', () => {
      if (drag) return;
      hover = i;
      paintFocus();
    });
    c.addEventListener('mouseleave', () => {
      hover = null;
      paintFocus();
    });
    nodeG.append(c);
    return c;
  });
  const labels = nodes.map((n) => {
    const t = s('text', { 'text-anchor': 'middle', fill: 'var(--ink)', class: 'netlabel' });
    t.textContent = n.label;
    labelG.append(t);
    return t;
  });
  g.append(edgeG, nodeG, labelG);
  const mark = s('text', { x: W - 10, y: H - 10, 'text-anchor': 'end', 'font-size': 15, 'font-weight': 600, 'letter-spacing': '.04em', fill: 'var(--muted)', opacity: 0.5, 'pointer-events': 'none', class: 'bvmark' });
  mark.textContent = 'BiblioVALOR';
  svg.append(mark);

  // --- drawing
  function place(i) {
    const [x, y] = st.pos[i];
    circles[i].setAttribute('cx', x.toFixed(1));
    circles[i].setAttribute('cy', y.toFixed(1));
    labels[i].setAttribute('x', x.toFixed(1));
    labels[i].setAttribute('y', (y - rad(i) - 3).toFixed(1));
    for (const e of incident[i]) {
      e.el.setAttribute(e.a === i ? 'x1' : 'x2', x.toFixed(1));
      e.el.setAttribute(e.a === i ? 'y1' : 'y2', y.toFixed(1));
    }
  }
  let labelSet = new Set();
  function paint() {
    const hid = hidden();
    maxSize = Math.max(1, ...nodes.map((_, k) => sizeVal(k)));
    const order = nodes.map((_, i) => i).sort((x, y) => sizeVal(y) - sizeVal(x));
    labelSet = new Set(order.slice(0, st.labelCount));
    nodes.forEach((n, i) => {
      circles[i].setAttribute('r', rad(i).toFixed(2));
      setA(circles[i], 'fill', colorOfNode(i));
      circles[i].style.display = hid.has(n.cluster) ? 'none' : '';
      labels[i].setAttribute('font-size', st.node[i]?.font ?? st.fontSize);
      place(i);
    });
    for (const e of edges) {
      const same = nodes[e.a].cluster === nodes[e.b].cluster;
      setA(e.el, 'stroke', same ? colorOfNode(e.a) : 'var(--line)');
      e.el.style.display = hid.has(nodes[e.a].cluster) || hid.has(nodes[e.b].cluster) || (!same && !st.between) ? 'none' : '';
    }
    paintFocus();
    persist();
  }
  function paintFocus() {
    const hid = hidden();
    let nodeSet = null;
    let edgeOn = null;
    if (hover != null) {
      nodeSet = new Set([hover, ...adj[hover].keys()]);
      edgeOn = (e) => e.a === hover || e.b === hover;
    } else if (st.hl?.type === 'node') {
      const i = st.hl.i;
      nodeSet = new Set([i, ...adj[i].keys()]);
      edgeOn = (e) => e.a === i || e.b === i;
    } else if (st.hl?.type === 'cluster') {
      const c = st.hl.c;
      nodeSet = new Set(members(c));
      edgeOn = (e) => nodes[e.a].cluster === c && nodes[e.b].cluster === c;
    }
    const sel = st.hl?.type === 'node' ? st.hl.i : -1;
    circles.forEach((c, k) => {
      c.setAttribute('opacity', !nodeSet || nodeSet.has(k) ? 1 : 0.12);
      setA(c, 'stroke', k === sel ? 'var(--ink)' : 'var(--bg)');
      c.setAttribute('stroke-width', k === sel ? 2.5 : 1.2);
    });
    for (const e of edges) e.el.setAttribute('stroke-opacity', !nodeSet ? st.edgeOpacity : edgeOn(e) ? Math.max(0.8, st.edgeOpacity) : 0.03);
    labels.forEach((t, k) => {
      const mode = st.node[k]?.label || 'auto';
      const on = mode === 'always' || (mode === 'auto' && (nodeSet ? nodeSet.has(k) : labelSet.has(k)));
      t.style.display = on && !hid.has(nodes[k].cluster) ? '' : 'none';
    });
  }

  // --- view: pan, zoom, fit
  const ZMIN = 0.2;
  const ZMAX = 12;
  const apply = () => {
    g.setAttribute('transform', `translate(${st.view.x.toFixed(1)} ${st.view.y.toFixed(1)}) scale(${st.view.k.toFixed(4)})`);
    syncZoom();
  };
  const zoom = (f, cx = W / 2, cy = H / 2) => {
    const k = Math.min(ZMAX, Math.max(ZMIN, st.view.k * f));
    st.view.x = cx - ((cx - st.view.x) * k) / st.view.k;
    st.view.y = cy - ((cy - st.view.y) * k) / st.view.k;
    st.view.k = k;
    apply();
  };
  function fit() {
    const hid = hidden();
    const b = bounds(st.pos.filter((_, i) => !hid.has(nodes[i].cluster)), 40);
    const k = Math.min(4, W / (b.x1 - b.x0 || 1), H / (b.y1 - b.y0 || 1));
    st.view = { k, x: (W - (b.x1 - b.x0) * k) / 2 - b.x0 * k, y: (H - (b.y1 - b.y0) * k) / 2 - b.y0 * k };
    apply();
  }
  const toLocal = (e) => {
    const r = svg.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [cx, cy] = toLocal(e);
    zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, cx, cy);
  }, { passive: false });

  // --- dragging nodes, clusters or the view
  svg.addEventListener('pointerdown', (e) => {
    const p = toLocal(e);
    const t = e.target;
    if (t && String(t.tagName).toLowerCase() === 'circle' && t.dataset?.i != null) {
      const idx = +t.dataset.i;
      let mode = st.dragMode;
      if (e.shiftKey) mode = mode === 'cluster' ? 'node' : 'cluster';
      const list = mode === 'cluster' ? members(nodes[idx].cluster) : [idx];
      drag = { kind: 'node', idx, list, p, start: list.map((k) => [...st.pos[k]]), moved: false };
    } else drag = { kind: 'pan', p, x: st.view.x, y: st.view.y, moved: false };
    svg.setPointerCapture?.(e.pointerId);
  });
  svg.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [x, y] = toLocal(e);
    const dx = x - drag.p[0];
    const dy = y - drag.p[1];
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    if (drag.kind === 'pan') {
      st.view.x = drag.x + dx;
      st.view.y = drag.y + dy;
      apply();
    } else {
      drag.list.forEach((k, j) => {
        st.pos[k] = [drag.start[j][0] + dx / st.view.k, drag.start[j][1] + dy / st.view.k];
        place(k);
      });
    }
  });
  svg.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved) return persist();
    if (d.kind === 'node') clickNode(d.idx);
    else if (st.hl) select(null);
  });
  svg.addEventListener('pointercancel', () => (drag = null));

  // --- selection and highlighting
  function select(hl) {
    st.hl = hl;
    persist();
    hover = null;
    paintFocus();
    drawPanel();
    drawLegend();
    opts.onSelect?.(hl?.type === 'node' ? nodes[hl.i] : null);
  }
  function clickNode(i) {
    if (st.clickMode === 'cluster') {
      const c = nodes[i].cluster;
      select(st.hl?.type === 'cluster' && st.hl.c === c ? null : { type: 'cluster', c });
    } else select(st.hl?.type === 'node' && st.hl.i === i ? null : { type: 'node', i });
  }

  // --- small control builders
  const range = (label, min, max, step, get, set) => {
    const out = h('span', { class: 'netval' }, String(get()));
    const input = h('input', { type: 'range', min, max, step, value: get(), 'aria-label': label, oninput: (e) => {
      set(+e.target.value);
      out.textContent = String(+e.target.value);
    } });
    return h('label', { class: 'netctl' }, h('span', {}, label, ' ', out), input);
  };
  const choose = (label, options, get, set) =>
    h('label', { class: 'netctl' }, h('span', {}, label), h('select', { 'aria-label': label, onchange: (e) => set(e.target.value) },
      options.map(([v, t]) => h('option', { value: v, selected: get() === v }, t))));
  const tick = (label, get, set) => h('label', { class: 'netctl tick' }, h('input', { type: 'checkbox', checked: !!get(), onchange: (e) => set(e.target.checked) }), h('span', {}, label));
  const colour = (label, get, set) => h('input', { type: 'color', class: 'netcolor', value: isHex(get()) ? get() : '#888888', 'aria-label': label, title: label, oninput: (e) => set(e.target.value) });

  function relayout() {
    st.pos = clusterLayout(orig, { shape: st.shape, shapes: st.shapes, placement: st.placement, spacing: st.spacing, spread: st.spread, sizeOf: sizeVal, W, H });
    paint();
    fit();
  }
  // Zoom bar on the right: a slider and a box in percent, for slow, exact zooming.
  const zoomTo = (pctValue) => {
    const k = Math.min(ZMAX, Math.max(ZMIN, (+pctValue || 100) / 100));
    zoom(k / st.view.k);
  };
  const zoomRange = h('input', { type: 'range', class: 'netzoomrange', min: ZMIN * 100, max: ZMAX * 100, step: 5, value: 100, 'aria-label': 'Zoom (percent)', oninput: (e) => zoomTo(e.target.value) });
  const zoomNum = h('input', { type: 'number', class: 'netzoomnum', min: ZMIN * 100, max: ZMAX * 100, step: 5, value: 100, 'aria-label': 'Zoom in percent', onchange: (e) => zoomTo(e.target.value) });
  const stepBy = (d) => zoomTo(Math.round(st.view.k * 100 / 5) * 5 + d);
  const zoomBar = h('div', { class: 'netzoom' },
    h('button', { class: 'btn small ghost', onclick: () => stepBy(10), 'aria-label': 'Zoom in 10 percent', title: 'Zoom in 10%' }, '+'),
    zoomRange,
    h('button', { class: 'btn small ghost', onclick: () => stepBy(-10), 'aria-label': 'Zoom out 10 percent', title: 'Zoom out 10%' }, '−'),
    h('label', { class: 'netzoomlabel' }, zoomNum, h('span', {}, '%')),
    h('button', { class: 'btn small ghost', onclick: () => zoomTo(100), title: 'Back to 100%' }, '100%'),
  );
  function syncZoom() {
    const v = Math.round(st.view.k * 100);
    zoomRange.value = v;
    zoomNum.value = v;
  }

  let root;
  // Rebuild the whole view from the kept state, so every control shows the current values.
  const rebuild = () => root.replaceWith?.(networkView(nodes, adj, opts));

  const findNode = (q) => (q ? nodes.findIndex((n) => n.label.toLowerCase().includes(q)) : -1);
  const search = h('input', { type: 'search', placeholder: 'Find a node', class: 'netsearch', 'aria-label': 'Find a node',
    oninput: (e) => {
      const i = findNode(e.target.value.trim().toLowerCase());
      hover = i >= 0 ? i : null;
      paintFocus();
    },
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      const i = findNode(e.target.value.trim().toLowerCase());
      if (i >= 0) select({ type: 'node', i });
    } });

  const tools = h('div', { class: 'nettools' },
    h('button', { class: 'btn small ghost', onclick: () => zoom(1.25), 'aria-label': 'Zoom in' }, '+'),
    h('button', { class: 'btn small ghost', onclick: () => zoom(0.8), 'aria-label': 'Zoom out' }, '−'),
    h('button', { class: 'btn small ghost', onclick: fit }, 'Fit'),
    search,
    choose('Drag moves', [['node', 'One node'], ['cluster', 'Its whole cluster']], () => st.dragMode, (v) => (st.dragMode = v)),
    choose('Click highlights', [['links', 'The node and its links'], ['cluster', 'Its whole cluster']], () => st.clickMode, (v) => (st.clickMode = v)),
  );
  const help = h('p', { class: 'muted small nethelp' }, 'Drag a node to move it; hold Shift to move its whole cluster. Drag the background to pan. Zoom with the scroll wheel or, for exact steps, the slider and percentage box on the right. Click a node, or a cluster name, to highlight it and change its look. Press Enter in "Find a node" to select the match.');

  const settings = h('details', { class: 'netsettings', open: st.settingsOpen },
    h('summary', {}, 'Layout and style'),
    h('div', { class: 'netgrid' },
      h('fieldset', {}, h('legend', {}, 'Layout'),
        choose('Shape of each cluster', SHAPES, () => st.shape, (v) => { st.shape = v; st.shapes = {}; relayout(); }),
        choose('Place clusters', PLACEMENTS, () => st.placement, (v) => { st.placement = v; relayout(); }),
        range('Space between clusters', 0.3, 2.5, 0.05, () => st.spacing, (v) => { st.spacing = v; relayout(); }),
        range('Spread inside clusters', 0.2, 3, 0.05, () => st.spread, (v) => { st.spread = v; relayout(); }),
        h('p', { class: 'muted small' }, 'Changing the layout puts dragged nodes back into the shape.'),
        h('button', { class: 'btn small ghost', onclick: () => {
          Object.assign(st, { shape: 'original', shapes: {}, placement: 'keep', spacing: 1, spread: 1, view: { x: 0, y: 0, k: 1 } });
          st.pos = orig.map((n) => [n.x, n.y]);
          rebuild();
        } }, 'Back to the computed layout'),
      ),
      h('fieldset', {}, h('legend', {}, 'Nodes'),
        choose('Node size shows', [['data', opts.sizeLabel || 'Its count in the data'], ['degree', 'Number of links'], ['strength', 'Total link strength'], ['equal', 'Same size for all']], () => st.sizeBy, (v) => { st.sizeBy = v; paint(); }),
        range('Node size', 0.3, 3, 0.05, () => st.sizeScale, (v) => { st.sizeScale = v; paint(); }),
        range('Label size', 6, 30, 1, () => st.fontSize, (v) => { st.fontSize = v; paint(); }),
        range('Labels shown', 0, N, 1, () => st.labelCount, (v) => { st.labelCount = v; paint(); }),
        h('button', { class: 'btn small ghost', onclick: () => { Object.assign(st, { node: {}, clusterColor: {}, hidden: [], sizeScale: 1, fontSize: 12 }); rebuild(); } }, 'Reset colours and sizes'),
      ),
      h('fieldset', {}, h('legend', {}, 'Links and picture'),
        range('Link visibility', 0, 1, 0.05, () => st.edgeOpacity, (v) => { st.edgeOpacity = v; paintFocus(); }),
        tick('Show links between clusters', () => st.between, (v) => { st.between = v; paint(); }),
        h('div', { class: 'row' },
          h('button', { class: 'btn small', onclick: (e) => copyPicture(e.currentTarget) }, 'Copy picture (SVG)'),
          h('button', { class: 'btn small ghost', onclick: savePicture }, 'Download SVG')),
      ),
    ),
  );
  settings.addEventListener('toggle', () => (st.settingsOpen = settings.open));

  // Legend: pick a cluster's colour, click its name to highlight it, untick to hide it.
  const legendBox = h('div', { class: 'netlegend' });
  function drawLegend() {
    const hid = hidden();
    fill(legendBox, clusterIds.map((c) =>
      h('span', { class: `netleg${st.hl?.type === 'cluster' && st.hl.c === c ? ' on' : ''}${hid.has(c) ? ' off' : ''}` },
        colour(`Colour of ${clusterName(c)}`, () => colorOfCluster(c), (v) => { st.clusterColor[c] = v; paint(); }),
        h('button', { class: 'linkbtn', title: 'Highlight this cluster', onclick: () => select(st.hl?.type === 'cluster' && st.hl.c === c ? null : { type: 'cluster', c }) }, `${c + 1}. ${clusterName(c)}`),
        h('input', { type: 'checkbox', checked: !hid.has(c), title: 'Show this cluster', 'aria-label': `Show ${clusterName(c)}`, onchange: (e) => {
          const set = hidden();
          if (e.target.checked) set.delete(c);
          else set.add(c);
          st.hidden = [...set];
          if (st.hl?.type === 'cluster' && set.has(c)) st.hl = null;
          paint();
          drawLegend();
          drawPanel();
        } }),
      )));
  }

  // Panel for the highlighted node or cluster.
  const panel = h('div', { class: 'netpanel' });
  function drawPanel() {
    const items = panelItems();
    fill(panel, items);
    panel.hidden = !items.length;
  }
  const labelModes = [['auto', 'Automatic'], ['always', 'Always show'], ['never', 'Never show']];
  function panelItems() {
    if (st.hl?.type === 'node') {
      const i = st.hl.i;
      const o = (st.node[i] ||= {});
      return [
        h('div', {}, h('strong', {}, nodes[i].label), h('span', { class: 'muted small' }, ` · ${clusterName(nodes[i].cluster)} · ${adj[i].size} links`)),
        h('div', { class: 'netgrid tight' },
          h('label', { class: 'netctl' }, h('span', {}, 'Colour'), colour('Node colour', () => colorOfNode(i), (v) => { o.color = v; paint(); })),
          range('Size (× usual)', 0.3, 5, 0.1, () => o.size ?? 1, (v) => { o.size = v; paint(); }),
          range('Label size', 6, 40, 1, () => o.font ?? st.fontSize, (v) => { o.font = v; paint(); }),
          choose('Label', labelModes, () => o.label || 'auto', (v) => { o.label = v; paintFocus(); }),
        ),
        h('div', { class: 'row' },
          h('button', { class: 'btn small ghost', onclick: () => select({ type: 'cluster', c: nodes[i].cluster }) }, 'Highlight its cluster'),
          h('button', { class: 'btn small ghost', onclick: () => { st.pos[i] = [orig[i].x, orig[i].y]; delete st.node[i]; paint(); drawPanel(); } }, 'Reset this node'),
          h('button', { class: 'btn small ghost', onclick: () => select(null) }, 'Done')),
      ];
    }
    if (st.hl?.type === 'cluster') {
      const c = st.hl.c;
      const list = members(c);
      const first = st.node[list[0]] || {};
      const forAll = (k, v) => list.forEach((i) => ((st.node[i] ||= {})[k] = v));
      return [
        h('div', {}, h('strong', {}, `${c + 1}. ${clusterName(c)}`), h('span', { class: 'muted small' }, ` · ${list.length} nodes`)),
        h('div', { class: 'netgrid tight' },
          h('label', { class: 'netctl' }, h('span', {}, 'Colour'), colour('Cluster colour', () => colorOfCluster(c), (v) => { st.clusterColor[c] = v; list.forEach((i) => st.node[i] && delete st.node[i].color); paint(); drawLegend(); })),
          choose('Shape of this cluster', SHAPES, () => st.shapes[c] || st.shape, (v) => { st.shapes[c] = v; relayout(); }),
          range('Size of its nodes (×)', 0.3, 5, 0.1, () => first.size ?? 1, (v) => { forAll('size', v); paint(); }),
          range('Its label size', 6, 40, 1, () => first.font ?? st.fontSize, (v) => { forAll('font', v); paint(); }),
          choose('Its labels', labelModes, () => first.label || 'auto', (v) => { forAll('label', v); paintFocus(); }),
        ),
        h('p', { class: 'muted small' }, 'To move this cluster, drag any of its nodes with Shift held, or set "Drag moves" to its whole cluster.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn small ghost', onclick: () => { list.forEach((i) => { delete st.node[i]; st.pos[i] = [orig[i].x, orig[i].y]; }); delete st.clusterColor[c]; delete st.shapes[c]; paint(); drawLegend(); drawPanel(); } }, 'Reset this cluster'),
          h('button', { class: 'btn small ghost', onclick: () => select(null) }, 'Done')),
      ];
    }
    return [];
  }

  // Picture export, with the theme's colours written out so the file looks the same elsewhere.
  function pictureText() {
    const clone = svg.cloneNode(true);
    const a = [svg, ...svg.querySelectorAll('*')];
    const b = [clone, ...clone.querySelectorAll('*')];
    a.forEach((el, k) => {
      if (el.tagName.toLowerCase() === 'title') return;
      const cs = getComputedStyle(el);
      if (el.style?.display === 'none') return b[k].setAttribute('display', 'none');
      for (const p of ['fill', 'stroke']) {
        if (b[k].style?.[p]) {
          b[k].setAttribute(p, cs[p]);
          b[k].style[p] = '';
        }
      }
      if (el.tagName.toLowerCase() === 'text') {
        b[k].setAttribute('stroke', getComputedStyle(document.body).backgroundColor);
        b[k].setAttribute('stroke-width', '3');
        b[k].setAttribute('paint-order', 'stroke');
      }
    });
    clone.setAttribute('xmlns', NS);
    clone.setAttribute('font-family', getComputedStyle(document.body).fontFamily);
    const bg = document.createElementNS(NS, 'rect');
    bg.setAttribute('width', W);
    bg.setAttribute('height', H);
    bg.setAttribute('fill', getComputedStyle(document.body).backgroundColor);
    clone.insertBefore(bg, clone.firstChild);
    return new XMLSerializer().serializeToString(clone);
  }
  function flash(btn, text) {
    const old = btn.textContent;
    btn.textContent = text;
    setTimeout(() => (btn.textContent = old), 1400);
  }
  function copyPicture(btn) {
    try {
      navigator.clipboard.writeText(pictureText()).then(() => flash(btn, 'Copied'), () => flash(btn, 'Copy is blocked here'));
    } catch {
      flash(btn, 'Copy is blocked here');
    }
  }
  function savePicture() {
    try {
      const url = URL.createObjectURL(new Blob([pictureText()], { type: 'image/svg+xml' }));
      const link = h('a', { href: url, download: `${opts.key || 'network'}.svg` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {}
  }

  paint();
  drawLegend();
  drawPanel();
  apply();
  root = h('div', { class: 'netview' }, tools, help, legendBox, h('div', { class: 'netstage' }, svg, zoomBar), panel, settings);
  return root;
}

export function legend(clusters, labels = {}) {
  return h('div', { class: 'legend' }, clusters.map((c) => h('span', { class: 'leg' }, h('i', { style: { background: clusterColor(c.cluster) } }), `${c.cluster + 1}. ${labels[c.cluster] || c.label}`)));
}
