// Cluster shapes (pure) and the interactive network view (with the DOM stand-in).
import './dom-shim.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, PLACEMENTS, shapePoints, clusterLayout, bounds } from '../src/core/network/shapes.js';

const { networkView } = await import('../src/ui/netview.js');

function toyGraph() {
  // Two clusters of 6 nodes, a ring in each, one bridge between them.
  const nodes = [];
  for (let i = 0; i < 12; i++) nodes.push({ label: `n${i}`, x: 200 + (i % 6) * 30 + (i >= 6 ? 400 : 0), y: 300 + (i % 3) * 20, cluster: i >= 6 ? 1 : 0, occurrences: 12 - i });
  const adj = nodes.map(() => new Map());
  const link = (a, b, w = 1) => { adj[a].set(b, w); adj[b].set(a, w); };
  for (let k = 0; k < 6; k++) { link(k, (k + 1) % 6); link(6 + k, 6 + ((k + 1) % 6)); }
  link(0, 6, 2);
  return { nodes, adj };
}

test('every shape gives n finite points', () => {
  for (const [shape] of SHAPES.filter(([s]) => s !== 'original')) {
    for (const n of [1, 2, 7, 40]) {
      const pts = shapePoints(shape, n, 50);
      assert.equal(pts.length, n, shape);
      assert.ok(pts.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), shape);
    }
  }
});

test('circle points sit on the ring, star puts the first point in the centre, oval is wider than tall', () => {
  const ring = shapePoints('circle', 9, 40);
  for (const [x, y] of ring) assert.ok(Math.abs(Math.hypot(x, y) - 40) < 1e-9);
  const star = shapePoints('star', 9, 40);
  assert.deepEqual(star[0], [0, 0]);
  const b = bounds(shapePoints('oval', 30, 40));
  assert.ok(b.x1 - b.x0 > 1.8 * (b.y1 - b.y0));
});

test('clusterLayout keeps cluster membership together and honours per-cluster shapes', () => {
  const { nodes } = toyGraph();
  for (const [placement] of PLACEMENTS) {
    const pos = clusterLayout(nodes, { shape: 'circle', placement, sizeOf: (i) => nodes[i].occurrences });
    assert.equal(pos.length, nodes.length);
    const centre = (c) => { const m = pos.filter((_, i) => nodes[i].cluster === c); return [m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length]; };
    const [a, b] = [centre(0), centre(1)];
    // Every node is nearer its own cluster centre than the other one.
    pos.forEach((p, i) => {
      const own = nodes[i].cluster ? b : a;
      const other = nodes[i].cluster ? a : b;
      assert.ok(Math.hypot(p[0] - own[0], p[1] - own[1]) < Math.hypot(p[0] - other[0], p[1] - other[1]), `${placement} node ${i}`);
    });
  }
  const star = clusterLayout(nodes, { shape: 'circle', shapes: { 1: 'star' }, placement: 'row', sizeOf: (i) => nodes[i].occurrences });
  const m1 = star.filter((_, i) => nodes[i].cluster === 1);
  const c1 = [m1.reduce((s, p) => s + p[0], 0) / 6, m1.reduce((s, p) => s + p[1], 0) / 6];
  // The largest node of cluster 1 (n6) is its centre point.
  assert.ok(Math.hypot(star[6][0] - c1[0], star[6][1] - c1[1]) < 15);
  // 'original' with spread 1 and placement keep returns the input positions.
  const same = clusterLayout(nodes, { shape: 'original', placement: 'keep' });
  same.forEach((p, i) => assert.ok(Math.abs(p[0] - nodes[i].x) < 1e-9 && Math.abs(p[1] - nodes[i].y) < 1e-9));
});

const find = (el, pred, out = []) => { if (pred(el)) out.push(el); for (const c of el.children || []) find(c, pred, out); return out; };
const fire = (el, type, ev = {}) => (el.listeners[type] || []).forEach((f) => f({ preventDefault() {}, stopPropagation() {}, clientX: 0, clientY: 0, pointerId: 1, ...ev }));

test('network view: drag a node, drag a whole cluster, click to highlight, restyle', () => {
  const { nodes, adj } = toyGraph();
  const view = networkView(nodes, adj, { key: 'toy', clusters: [{ cluster: 0, label: 'alpha' }, { cluster: 1, label: 'beta' }] });
  const svg = find(view, (e) => e.tagName === 'SVG')[0];
  const circles = find(svg, (e) => e.tagName === 'CIRCLE');
  assert.equal(circles.length, 12);
  // Drag node 2 by (+100, +50) in screen units (the shim maps 1 px to 1 unit).
  const x0 = +circles[2].attrs.cx;
  fire(svg, 'pointerdown', { target: circles[2], clientX: 100, clientY: 100 });
  fire(svg, 'pointermove', { clientX: 200, clientY: 150 });
  fire(svg, 'pointerup');
  assert.equal(+circles[2].attrs.cx, x0 + 100);
  assert.equal(+circles[3].attrs.cx, nodes[3].x, 'other nodes stay');
  // Shift-drag moves the whole cluster 1.
  const before = circles.slice(6).map((c) => +c.attrs.cy);
  fire(svg, 'pointerdown', { target: circles[8], clientX: 0, clientY: 0, shiftKey: true });
  fire(svg, 'pointermove', { clientX: 0, clientY: 40 });
  fire(svg, 'pointerup');
  circles.slice(6).forEach((c, k) => assert.equal(+c.attrs.cy, before[k] + 40));
  assert.equal(+circles[0].attrs.cy, nodes[0].y, 'cluster 0 stays');
  // A click (no movement) highlights the node and its neighbours.
  let picked = null;
  const v2 = networkView(nodes, adj, { key: 'toy2', onSelect: (n) => (picked = n) });
  const svg2 = find(v2, (e) => e.tagName === 'SVG')[0];
  const c2 = find(svg2, (e) => e.tagName === 'CIRCLE');
  fire(svg2, 'pointerdown', { target: c2[4] });
  fire(svg2, 'pointerup');
  assert.equal(picked.label, 'n4');
  assert.equal(c2[4].attrs.opacity, '1');
  assert.equal(c2[3].attrs.opacity, '1');
  assert.equal(c2[9].attrs.opacity, '0.12');
  // The node panel appears with a colour picker; changing it recolours the node.
  const panel = find(v2, (e) => e.attrs?.class === 'netpanel' || e.className === 'netpanel')[0];
  const colourInput = find(panel, (e) => e.tagName === 'INPUT' && e.attrs.type === 'color')[0] || find(panel, (e) => e.tagName === 'INPUT' && e.type === 'color')[0];
  assert.ok(colourInput, 'panel has a colour input');
  fire(colourInput, 'input', { target: { value: '#123456' } });
  assert.equal(c2[4].attrs.fill, '#123456');
  // Edits are kept when the same view is built again (e.g. after leaving the screen).
  const again = networkView(nodes, adj, { key: 'toy2' });
  const c3 = find(again, (e) => e.tagName === 'CIRCLE');
  assert.equal(c3[4].attrs.fill, '#123456');
});

test('network view: shape selector rearranges clusters', () => {
  const { nodes, adj } = toyGraph();
  const view = networkView(nodes, adj, { key: 'toy3' });
  const selects = find(view, (e) => e.tagName === 'SELECT');
  const shapeSel = selects.find((sel) => sel.attrs['aria-label'] === 'Shape of each cluster');
  assert.ok(shapeSel);
  fire(shapeSel, 'change', { target: { value: 'circle' } });
  const circles = find(view, (e) => e.tagName === 'CIRCLE');
  const pts = circles.slice(0, 6).map((c) => [+c.attrs.cx, +c.attrs.cy]);
  const cx = pts.reduce((s, p) => s + p[0], 0) / 6;
  const cy = pts.reduce((s, p) => s + p[1], 0) / 6;
  const d = pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy));
  assert.ok(Math.max(...d) - Math.min(...d) < 0.5, 'cluster 0 is a ring');
});

test('network view: zoom box and buttons step by exact percentages; watermark is drawn', () => {
  const { nodes, adj } = toyGraph();
  const view = networkView(nodes, adj, { key: 'toy-zoom' });
  const svg = find(view, (e) => e.tagName === 'SVG')[0];
  const g = svg.children[0];
  const num = find(view, (e) => e.tagName === 'INPUT' && e.attrs['aria-label'] === 'Zoom in percent')[0];
  fire(num, 'change', { target: { value: '150' } });
  assert.match(g.attrs.transform, /scale\(1\.5000\)/);
  const plus = find(view, (e) => e.tagName === 'BUTTON' && e.attrs['aria-label'] === 'Zoom in 10 percent')[0];
  fire(plus, 'click');
  assert.match(g.attrs.transform, /scale\(1\.6000\)/);
  assert.equal(num.value, 160);
  assert.ok(find(svg, (e) => e.tagName === 'TEXT' && e.textContent === 'BiblioVALOR').length === 1);
});
