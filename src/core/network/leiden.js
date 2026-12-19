// Leiden community detection (Traag, Waltman & van Eck, 2019) for weighted undirected graphs,
// with modularity (with resolution) or CPM as the quality function. The Louvain variant skips the
// refinement step and is kept only for comparison: Leiden guarantees connected clusters.
import { rng, shuffle } from '../util.js';

/**
 * @param {Array<Map<number,number>>} adj symmetric weighted adjacency, no self-loops
 * @param {Object} opts { resolution=1, quality='modularity'|'cpm', seed=1, starts=10, algorithm='leiden'|'louvain', iterations=2, theta=0.01 }
 * @returns {{membership:number[], quality:number, communities:number}}
 */
export function leiden(adj, opts = {}) {
  const { starts = DEFAULT_STARTS, seed = 1 } = opts;
  if (!adj.length) return { membership: [], quality: 0, communities: 0, starts };
  // Several random starts, keeping the partition with the highest quality (as VOSviewer and
  // bibliometrix do); the result depends only on the first seed and the number of starts.
  let best = null;
  for (let k = 0; k < Math.max(1, starts); k++) {
    const r = leidenOnce(adj, { ...opts, seed: seed + k });
    if (!best || r.quality > best.quality + 1e-12) best = r;
  }
  return { ...best, starts: Math.max(1, starts) };
}

/** Random starts used when none are given. */
export const DEFAULT_STARTS = 10;

function leidenOnce(adj, opts = {}) {
  const { resolution = 1, quality = 'modularity', seed = 1, algorithm = 'leiden', iterations = 2, theta = 0.01 } = opts;
  const rand = rng(seed);
  const n = adj.length;
  if (n === 0) return { membership: [], quality: 0, communities: 0 };
  const deg = adj.map((m) => [...m.values()].reduce((s, x) => s + x, 0));
  const twoM = deg.reduce((s, x) => s + x, 0) || 1;
  const norm = quality === 'cpm' ? 1 : twoM;
  const baseWeight = quality === 'cpm' ? new Array(n).fill(1) : deg;

  let membership = Array.from({ length: n }, (_, i) => i);
  for (let it = 0; it < iterations; it++) {
    membership = runOnce(adj, baseWeight, membership, { resolution, norm, rand, algorithm, theta });
  }
  membership = relabelBySize(membership);
  return { membership, quality: qualityOf(adj, membership, { resolution, quality }), communities: new Set(membership).size };
}

function runOnce(adj0, w0, initial, ctx) {
  // current aggregate graph
  let G = { n: adj0.length, adj: adj0.map((m) => new Map(m)), k: [...w0], self: new Array(adj0.length).fill(0) };
  let P = [...initial];
  let toAgg = Array.from({ length: adj0.length }, (_, i) => i); // original node -> aggregate node
  for (let level = 0; level < 100; level++) {
    P = moveNodesFast(G, P, ctx);
    const comms = new Set(P).size;
    if (comms === G.n) break;
    const R = ctx.algorithm === 'louvain' ? [...P] : refine(G, P, ctx);
    const { G: G2, map } = aggregate(G, R);
    const P2 = new Array(G2.n);
    for (let v = 0; v < G.n; v++) P2[map[v]] = P[v];
    toAgg = toAgg.map((a) => map[a]);
    G = G2;
    P = P2;
  }
  return toAgg.map((a) => P[a]);
}

function moveNodesFast(G, Pin, { resolution, norm, rand }) {
  const P = [...Pin];
  const K = new Map();
  for (let v = 0; v < G.n; v++) K.set(P[v], (K.get(P[v]) || 0) + G.k[v]);
  let nextId = P.reduce((m, x) => (x > m ? x : m), -1) + 1;
  const queue = shuffle(Array.from({ length: G.n }, (_, i) => i), rand);
  const inQ = new Uint8Array(G.n).fill(1);
  let head = 0;
  while (head < queue.length) {
    const v = queue[head++];
    inQ[v] = 0;
    const own = P[v];
    const kv = G.k[v];
    const wTo = new Map();
    for (const [u, w] of G.adj[v]) wTo.set(P[u], (wTo.get(P[u]) || 0) + w);
    K.set(own, K.get(own) - kv);
    let best = own;
    let bestGain = (wTo.get(own) || 0) - (resolution * kv * K.get(own)) / norm;
    for (const [c, w] of wTo) {
      if (c === own) continue;
      const gain = w - (resolution * kv * (K.get(c) || 0)) / norm;
      if (gain > bestGain + 1e-12) {
        bestGain = gain;
        best = c;
      }
    }
    if (bestGain < -1e-12) {
      // an empty community (gain 0) is better than every option
      best = nextId++;
      bestGain = 0;
    }
    K.set(best, (K.get(best) || 0) + kv);
    if (best !== own) {
      P[v] = best;
      for (const u of G.adj[v].keys())
        if (!inQ[u] && P[u] !== best) {
          inQ[u] = 1;
          queue.push(u);
        }
    }
  }
  return compact(P);
}

function refine(G, P, { resolution, norm, rand, theta }) {
  const R = Array.from({ length: G.n }, (_, i) => i);
  const byComm = new Map();
  for (let v = 0; v < G.n; v++) {
    if (!byComm.has(P[v])) byComm.set(P[v], []);
    byComm.get(P[v]).push(v);
  }
  const KR = [...G.k]; // weight of refined community (indexed by refined id = initial node id)
  const ext = new Array(G.n).fill(0); // weight from refined community to rest of its P community
  const sizeR = new Array(G.n).fill(1); // members per refined community
  const KC = new Map();
  for (const [c, nodes] of byComm) KC.set(c, nodes.reduce((s, v) => s + G.k[v], 0));
  for (let v = 0; v < G.n; v++) {
    let e = 0;
    for (const [u, w] of G.adj[v]) if (P[u] === P[v]) e += w;
    ext[v] = e;
  }
  for (const [c, nodes] of byComm) {
    if (nodes.length === 1) continue;
    const Kc = KC.get(c);
    for (const v of shuffle(nodes, rand)) {
      if (sizeR[R[v]] !== 1) continue; // only singletons are moved in the refinement
      const kv = G.k[v];
      if (ext[v] < (resolution * kv * (Kc - kv)) / norm - 1e-12) continue; // v not well connected
      const wTo = new Map();
      for (const [u, w] of G.adj[v]) if (P[u] === c && R[u] !== R[v]) wTo.set(R[u], (wTo.get(R[u]) || 0) + w);
      const cands = [[R[v], 0]];
      for (const [r, w] of wTo) {
        const Kr = KR[r];
        if (ext[r] < (resolution * Kr * (Kc - Kr)) / norm - 1e-12) continue; // target not well connected
        const gain = w - (resolution * kv * Kr) / norm;
        if (gain >= 0) cands.push([r, gain, w]);
      }
      if (cands.length === 1) continue;
      const maxG = Math.max(...cands.map((x) => x[1]));
      const probs = cands.map((x) => Math.exp((x[1] - maxG) / theta));
      const total = probs.reduce((s, x) => s + x, 0);
      let pick = rand() * total;
      let chosen = cands[cands.length - 1];
      for (let i = 0; i < cands.length; i++) {
        pick -= probs[i];
        if (pick <= 0) {
          chosen = cands[i];
          break;
        }
      }
      const [target, , wvt = 0] = chosen;
      if (target === R[v]) continue;
      const old = R[v];
      ext[target] = ext[target] + ext[v] - 2 * wvt;
      KR[target] += kv;
      KR[old] -= kv;
      sizeR[target]++;
      sizeR[old]--;
      R[v] = target;
    }
  }
  return compact(R);
}

function aggregate(G, R) {
  const n2 = R.reduce((m, x) => (x > m ? x : m), -1) + 1;
  const adj = Array.from({ length: n2 }, () => new Map());
  const k = new Array(n2).fill(0);
  const self = new Array(n2).fill(0);
  for (let v = 0; v < G.n; v++) {
    const a = R[v];
    k[a] += G.k[v];
    self[a] += G.self[v];
    for (const [u, w] of G.adj[v]) {
      const b = R[u];
      if (a === b) self[a] += w / 2;
      else adj[a].set(b, (adj[a].get(b) || 0) + w);
    }
  }
  return { G: { n: n2, adj, k, self }, map: R };
}

function compact(P) {
  const m = new Map();
  return P.map((c) => {
    if (!m.has(c)) m.set(c, m.size);
    return m.get(c);
  });
}

function relabelBySize(P) {
  const counts = new Map();
  for (const c of P) counts.set(c, (counts.get(c) || 0) + 1);
  const order = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([c]) => c);
  const m = new Map(order.map((c, i) => [c, i]));
  return P.map((c) => m.get(c));
}

/** Modularity (with resolution) or CPM quality of a membership on the original graph. */
export function qualityOf(adj, membership, { resolution = 1, quality = 'modularity' } = {}) {
  const n = adj.length;
  const deg = adj.map((m) => [...m.values()].reduce((s, x) => s + x, 0));
  const twoM = deg.reduce((s, x) => s + x, 0);
  if (!twoM) return 0;
  const inW = new Map();
  const K = new Map();
  const size = new Map();
  for (let v = 0; v < n; v++) {
    const c = membership[v];
    K.set(c, (K.get(c) || 0) + deg[v]);
    size.set(c, (size.get(c) || 0) + 1);
    for (const [u, w] of adj[v]) if (membership[u] === c) inW.set(c, (inW.get(c) || 0) + w);
  }
  let q = 0;
  if (quality === 'cpm') {
    for (const [c, s] of size) q += (inW.get(c) || 0) / 2 - (resolution * s * (s - 1)) / 2;
    return q;
  }
  for (const [c, k] of K) q += (inW.get(c) || 0) - (resolution * k * k) / twoM;
  return q / twoM;
}

/** Check that every cluster is connected inside itself (the Leiden guarantee). */
export function clustersConnected(adj, membership) {
  const byC = new Map();
  membership.forEach((c, v) => {
    if (!byC.has(c)) byC.set(c, []);
    byC.get(c).push(v);
  });
  for (const nodes of byC.values()) {
    const set = new Set(nodes);
    const seen = new Set([nodes[0]]);
    const stack = [nodes[0]];
    while (stack.length) {
      const v = stack.pop();
      for (const u of adj[v].keys())
        if (set.has(u) && !seen.has(u)) {
          seen.add(u);
          stack.push(u);
        }
    }
    if (seen.size !== nodes.length) return false;
  }
  return true;
}

/**
 * VOSviewer's similarity of two linked items: association strength with the items' total link
 * strength, s_ij = 2m a_ij / (k_i k_j) (van Eck & Waltman, 2009; VOSviewer manual).
 */
export function vosSimilarity(raw) {
  const k = raw.map((m) => [...m.values()].reduce((s, x) => s + x, 0));
  const twoM = k.reduce((s, x) => s + x, 0) || 1;
  return raw.map((m, i) => new Map([...m].map(([j, w]) => [j, (twoM * w) / (k[i] * k[j])])));
}

export const CLUSTERING_METHODS = [
  ['leiden', 'Leiden (modularity)'],
  ['louvain', 'Louvain (modularity)'],
  ['vos', 'VOSviewer (VOS clustering)'],
];

/**
 * Cluster a network built by buildNetwork ({raw, adj}). 'leiden' and 'louvain' maximise modularity
 * on the normalized links; 'vos' reproduces VOSviewer: Leiden with the VOS quality function (a
 * constant Potts model) on VOSviewer's association strength, whatever link normalization was chosen.
 * Returns {membership, quality, communities, starts, adj} where adj is the network that was clustered.
 */
export function clusterNetwork(g, { algorithm = 'leiden', resolution = 1, seed = 1, starts = DEFAULT_STARTS } = {}) {
  if (algorithm === 'vos') {
    const adj = vosSimilarity(g.raw);
    return { ...leiden(adj, { resolution, seed, starts, quality: 'cpm', iterations: 10 }), adj };
  }
  return { ...leiden(g.adj, { resolution, seed, starts, algorithm: algorithm === 'louvain' ? 'louvain' : 'leiden' }), adj: g.adj };
}
