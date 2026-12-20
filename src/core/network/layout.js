// Force-directed layout (Fruchterman-Reingold with gravity), deterministic for a given seed.
// Clusters start in separate sectors so related nodes settle near each other.
import { rng } from '../util.js';

/**
 * Places the nodes of a network in the plane with a seeded force-directed layout, pulling nodes of the same cluster together. Returns one {x, y} per node; the same seed gives the same layout.
 * @param {*} adj
 * @param {Object} [options] Options: `membership`, `iterations`, `seed`, `width`, `height`.
 */
export function forceLayout(adj, { membership = null, iterations = 300, seed = 7, width = 1000, height = 700 } = {}) {
  const n = adj.length;
  const rand = rng(seed);
  const k = Math.sqrt((width * height) / Math.max(n, 1)) * 0.75;
  const ncl = membership ? Math.max(0, ...membership) + 1 : 1;
  const pos = Array.from({ length: n }, (_, i) => {
    const c = membership ? membership[i] : 0;
    const ang = (2 * Math.PI * c) / ncl;
    const r = ncl > 1 ? Math.min(width, height) * 0.28 : 0;
    return [width / 2 + r * Math.cos(ang) + (rand() - 0.5) * k * 2, height / 2 + r * Math.sin(ang) + (rand() - 0.5) * k * 2];
  });
  const maxW = Math.max(1e-9, ...adj.flatMap((m) => [...m.values()]));
  let temp = width / 8;
  const cool = temp / (iterations + 1);
  for (let it = 0; it < iterations; it++) {
    const disp = Array.from({ length: n }, () => [0, 0]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i][0] - pos[j][0];
        let dy = pos[i][1] - pos[j][1];
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) {
          dx = rand() - 0.5;
          dy = rand() - 0.5;
          d2 = 0.5;
        }
        const f = (k * k) / d2;
        disp[i][0] += dx * f;
        disp[i][1] += dy * f;
        disp[j][0] -= dx * f;
        disp[j][1] -= dy * f;
      }
    for (let i = 0; i < n; i++)
      for (const [j, w] of adj[i]) {
        if (j <= i) continue;
        const dx = pos[i][0] - pos[j][0];
        const dy = pos[i][1] - pos[j][1];
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const f = (d / k) * (0.3 + (0.7 * w) / maxW);
        disp[i][0] -= dx * f;
        disp[i][1] -= dy * f;
        disp[j][0] += dx * f;
        disp[j][1] += dy * f;
      }
    for (let i = 0; i < n; i++) {
      // gravity keeps unconnected parts on screen
      disp[i][0] += (width / 2 - pos[i][0]) * 0.02 * k * 0.1;
      disp[i][1] += (height / 2 - pos[i][1]) * 0.02 * k * 0.1;
      const d = Math.sqrt(disp[i][0] ** 2 + disp[i][1] ** 2) || 1;
      pos[i][0] += (disp[i][0] / d) * Math.min(d, temp);
      pos[i][1] += (disp[i][1] / d) * Math.min(d, temp);
    }
    temp -= cool;
  }
  // fit into the box with a margin
  const xs = pos.map((p) => p[0]);
  const ys = pos.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const m = 60;
  const sx = (width - 2 * m) / Math.max(x1 - x0, 1);
  const sy = (height - 2 * m) / Math.max(y1 - y0, 1);
  const s = Math.min(sx, sy);
  const ox = (width - (x1 - x0) * s) / 2;
  const oy = (height - (y1 - y0) * s) / 2;
  return pos.map(([x, y]) => [ox + (x - x0) * s, oy + (y - y0) * s]);
}
