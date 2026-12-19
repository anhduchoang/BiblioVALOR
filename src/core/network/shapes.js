// Arrange the nodes of each cluster in a chosen shape, and place the clusters on the canvas.
// DOM-free so it can be tested in Node.

export const SHAPES = [
  ['original', 'As computed (force layout)'],
  ['circle', 'Circle (ring)'],
  ['disc', 'Filled circle'],
  ['oval', 'Oval'],
  ['spiral', 'Spiral'],
  ['star', 'Star (largest node in the centre)'],
  ['grid', 'Grid'],
  ['line', 'Line'],
];

export const PLACEMENTS = [
  ['keep', 'Where the force layout put them'],
  ['ring', 'Around a circle'],
  ['grid', 'In a grid'],
  ['row', 'In a row'],
];

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Positions of n points in a shape of radius r around (0,0); the first point is the most important one. */
export function shapePoints(shape, n, r) {
  const pts = [];
  if (n <= 0) return pts;
  if (n === 1) return [[0, 0]];
  switch (shape) {
    case 'circle':
      for (let i = 0; i < n; i++) pts.push([r * Math.cos((TAU * i) / n - Math.PI / 2), r * Math.sin((TAU * i) / n - Math.PI / 2)]);
      break;
    case 'oval':
      for (let i = 0; i < n; i++) pts.push([1.6 * r * Math.cos((TAU * i) / n), 0.75 * r * Math.sin((TAU * i) / n)]);
      break;
    case 'disc':
      for (let i = 0; i < n; i++) {
        const rr = r * Math.sqrt((i + 0.5) / n);
        pts.push([rr * Math.cos(i * GOLDEN), rr * Math.sin(i * GOLDEN)]);
      }
      break;
    case 'spiral': {
      const turns = Math.max(1.5, n / 10);
      for (let i = 0; i < n; i++) {
        const t = Math.sqrt((i + 0.5) / n); // roughly even spacing along the arm
        pts.push([r * t * Math.cos(t * turns * TAU), r * t * Math.sin(t * turns * TAU)]);
      }
      break;
    }
    case 'star':
      pts.push([0, 0]);
      for (let i = 1; i < n; i++) pts.push([r * Math.cos((TAU * (i - 1)) / (n - 1) - Math.PI / 2), r * Math.sin((TAU * (i - 1)) / (n - 1) - Math.PI / 2)]);
      break;
    case 'grid': {
      const cols = Math.ceil(Math.sqrt(n));
      const rows = Math.ceil(n / cols);
      const step = (2 * r) / Math.max(1, cols - 1);
      for (let i = 0; i < n; i++) pts.push([(i % cols) * step - ((cols - 1) * step) / 2, Math.floor(i / cols) * step - ((rows - 1) * step) / 2]);
      break;
    }
    case 'line': {
      const step = (2.4 * r) / (n - 1);
      for (let i = 0; i < n; i++) pts.push([i * step - 1.2 * r, 0]);
      break;
    }
    default:
      throw new Error(`Unknown shape: ${shape}`);
  }
  return pts;
}

/**
 * nodes: [{x, y, cluster}] in their original (force) positions.
 * opts: {shape, shapes: {cluster: shape}, placement, spacing, spread, sizeOf(i), W, H}
 * Returns [[x, y], ...] in the same order as nodes.
 */
export function clusterLayout(nodes, opts = {}) {
  const W = opts.W ?? 1000;
  const H = opts.H ?? 700;
  const spacing = opts.spacing ?? 1;
  const spread = opts.spread ?? 1;
  const sizeOf = opts.sizeOf || (() => 1);
  const groups = new Map();
  nodes.forEach((n, i) => {
    if (!groups.has(n.cluster)) groups.set(n.cluster, []);
    groups.get(n.cluster).push(i);
  });
  const ids = [...groups.keys()].sort((a, b) => groups.get(b).length - groups.get(a).length || a - b);
  const cx0 = W / 2;
  const cy0 = H / 2;
  // Centres of the clusters.
  const centre = new Map();
  const placement = opts.placement || 'keep';
  if (placement === 'keep') {
    for (const c of ids) {
      const m = groups.get(c);
      const x = m.reduce((s, i) => s + nodes[i].x, 0) / m.length;
      const y = m.reduce((s, i) => s + nodes[i].y, 0) / m.length;
      centre.set(c, [cx0 + (x - cx0) * spacing, cy0 + (y - cy0) * spacing]);
    }
  } else if (placement === 'ring') {
    const R = ids.length === 1 ? 0 : Math.min(W, H) * 0.34 * spacing;
    ids.forEach((c, k) => centre.set(c, [cx0 + R * Math.cos((TAU * k) / ids.length - Math.PI / 2), cy0 + R * Math.sin((TAU * k) / ids.length - Math.PI / 2)]));
  } else if (placement === 'grid') {
    const cols = Math.ceil(Math.sqrt(ids.length));
    const rows = Math.ceil(ids.length / cols);
    const cw = (W / cols) * spacing;
    const ch = (H / rows) * spacing;
    ids.forEach((c, k) => centre.set(c, [cx0 + ((k % cols) - (cols - 1) / 2) * cw, cy0 + (Math.floor(k / cols) - (rows - 1) / 2) * ch]));
  } else if (placement === 'row') {
    const cw = (W / ids.length) * spacing;
    ids.forEach((c, k) => centre.set(c, [cx0 + (k - (ids.length - 1) / 2) * cw, cy0]));
  } else throw new Error(`Unknown placement: ${placement}`);

  const out = nodes.map((n) => [n.x, n.y]);
  for (const c of ids) {
    const m = groups.get(c);
    const shape = opts.shapes?.[c] || opts.shape || 'original';
    const [ccx, ccy] = centre.get(c);
    if (shape === 'original') {
      const x = m.reduce((s, i) => s + nodes[i].x, 0) / m.length;
      const y = m.reduce((s, i) => s + nodes[i].y, 0) / m.length;
      for (const i of m) out[i] = [ccx + (nodes[i].x - x) * spread, ccy + (nodes[i].y - y) * spread];
      continue;
    }
    const sorted = [...m].sort((a, b) => sizeOf(b) - sizeOf(a) || a - b);
    const r = spread * 13 * Math.sqrt(m.length);
    const pts = shapePoints(shape, sorted.length, r);
    sorted.forEach((i, k) => (out[i] = [ccx + pts[k][0], ccy + pts[k][1]]));
  }
  return out;
}

/** Bounding box of points, for fitting the view. */
export function bounds(points, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  if (!Number.isFinite(x0)) return { x0: 0, y0: 0, x1: 1, y1: 1 };
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}
