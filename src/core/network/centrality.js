// Network position measures: degree, strength, betweenness, harmonic closeness, eigenvector,
// PageRank, Burt's constraint and effective size.

/**
 * Degree of every node: the number of distinct neighbours.
 * @param {*} adj
 */
export function degree(adj) {
  return adj.map((m) => m.size);
}

/**
 * Strength of every node: the sum of the weights of its links.
 * @param {*} adj
 */
export function strength(adj) {
  return adj.map((m) => [...m.values()].reduce((s, x) => s + x, 0));
}

/** Brandes betweenness on the unweighted graph, normalized to 0..1 for undirected graphs. */
export function betweenness(adj, { normalized = true } = {}) {
  const n = adj.length;
  const cb = new Float64Array(n);
  const S = [];
  const P = Array.from({ length: n }, () => []);
  const sigma = new Float64Array(n);
  const d = new Int32Array(n);
  const delta = new Float64Array(n);
  for (let s = 0; s < n; s++) {
    S.length = 0;
    for (let i = 0; i < n; i++) {
      P[i].length = 0;
      sigma[i] = 0;
      d[i] = -1;
      delta[i] = 0;
    }
    sigma[s] = 1;
    d[s] = 0;
    const Q = [s];
    let head = 0;
    while (head < Q.length) {
      const v = Q[head++];
      S.push(v);
      for (const w of adj[v].keys()) {
        if (d[w] < 0) {
          Q.push(w);
          d[w] = d[v] + 1;
        }
        if (d[w] === d[v] + 1) {
          sigma[w] += sigma[v];
          P[w].push(v);
        }
      }
    }
    while (S.length) {
      const w = S.pop();
      for (const v of P[w]) delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]);
      if (w !== s) cb[w] += delta[w];
    }
  }
  const out = Array.from(cb, (x) => x / 2);
  if (normalized && n > 2) {
    const f = 2 / ((n - 1) * (n - 2));
    return out.map((x) => x * f);
  }
  return out;
}

/** Harmonic closeness: mean of 1/distance to every other node (works on disconnected graphs). */
export function harmonicCloseness(adj) {
  const n = adj.length;
  const out = new Array(n).fill(0);
  for (let s = 0; s < n; s++) {
    const d = new Int32Array(n).fill(-1);
    d[s] = 0;
    const Q = [s];
    let head = 0;
    let acc = 0;
    while (head < Q.length) {
      const v = Q[head++];
      for (const w of adj[v].keys())
        if (d[w] < 0) {
          d[w] = d[v] + 1;
          acc += 1 / d[w];
          Q.push(w);
        }
    }
    out[s] = n > 1 ? acc / (n - 1) : 0;
  }
  return out;
}

/** Eigenvector centrality by power iteration on weights, scaled so the maximum is 1. */
export function eigenvector(adj, iters = 200) {
  const n = adj.length;
  let x = new Array(n).fill(1 / Math.sqrt(n || 1));
  for (let it = 0; it < iters; it++) {
    const y = new Array(n).fill(0);
    for (let v = 0; v < n; v++) for (const [u, w] of adj[v]) y[v] += w * x[u];
    // add a small self term so bipartite-like graphs converge
    for (let v = 0; v < n; v++) y[v] += 1e-6 * x[v];
    const norm = Math.sqrt(y.reduce((s, a) => s + a * a, 0)) || 1;
    const nx = y.map((a) => a / norm);
    const diff = nx.reduce((s, a, i) => s + Math.abs(a - x[i]), 0);
    x = nx;
    if (diff < 1e-10) break;
  }
  const max = Math.max(...x, 1e-12);
  return x.map((a) => a / max);
}

/**
 * PageRank of every node by power iteration on the weighted, undirected network.
 * @param {*} adj
 * @param {Object} [options] Options: `damping`, `iters`.
 */
export function pagerank(adj, { damping = 0.85, iters = 100 } = {}) {
  const n = adj.length;
  if (!n) return [];
  const str = strength(adj);
  let pr = new Array(n).fill(1 / n);
  for (let it = 0; it < iters; it++) {
    const next = new Array(n).fill((1 - damping) / n);
    let dangling = 0;
    for (let v = 0; v < n; v++) {
      if (!str[v]) {
        dangling += pr[v];
        continue;
      }
      for (const [u, w] of adj[v]) next[u] += (damping * pr[v] * w) / str[v];
    }
    for (let v = 0; v < n; v++) next[v] += (damping * dangling) / n;
    pr = next;
  }
  return pr;
}

/**
 * Burt's constraint and effective size for weighted undirected graphs.
 * p_ij = w_ij / s_i; constraint_i = sum_j (p_ij + sum_q p_iq p_qj)^2;
 * effective size_i = sum_j (1 - sum_q p_iq m_jq), m_jq = w_jq / max_k w_jk.
 */
export function structuralHoles(adj) {
  const n = adj.length;
  const str = strength(adj);
  const maxW = adj.map((m) => Math.max(0, ...m.values()));
  const p = (i, j) => (str[i] ? (adj[i].get(j) || 0) / str[i] : 0);
  const constraint = new Array(n).fill(NaN);
  const effectiveSize = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const nb = [...adj[i].keys()];
    if (!nb.length) continue;
    let c = 0;
    let es = 0;
    for (const j of nb) {
      let indirect = 0;
      let red = 0;
      for (const q of nb) {
        if (q === j) continue;
        const wqj = adj[q].get(j);
        if (wqj) {
          indirect += p(i, q) * p(q, j);
          red += p(i, q) * (maxW[j] ? (adj[j].get(q) || 0) / maxW[j] : 0);
        }
      }
      c += (p(i, j) + indirect) ** 2;
      es += 1 - red;
    }
    constraint[i] = c;
    effectiveSize[i] = es;
  }
  return { constraint, effectiveSize };
}

/** All measures at once. Betweenness and closeness use the unweighted topology. */
export function allCentralities(adj) {
  const sh = structuralHoles(adj);
  return {
    degree: degree(adj),
    strength: strength(adj),
    betweenness: betweenness(adj),
    closeness: harmonicCloseness(adj),
    eigenvector: eigenvector(adj),
    pagerank: pagerank(adj),
    constraint: sh.constraint,
    effectiveSize: sh.effectiveSize,
  };
}
