// Co-occurrence networks (co-word, co-authorship) with counting and normalization choices.
import { uniq } from '../util.js';

/**
 * @typedef {Object} Graph
 * @property {string[]} labels
 * @property {number[]} size        occurrences (documents containing the item)
 * @property {Array<Map<number,number>>} raw   co-occurrence counts
 * @property {Array<Map<number,number>>} adj   normalized weights used for clustering and layout
 * @property {string} normalization
 * @property {string} counting
 */

/** Items per document for a field. kind: authorKeywords | indexKeywords | both | authors | countries | institutions */
export function itemsPerDoc(records, kind) {
  if (kind === 'both') return records.map((r) => uniq([...r.authorKeywords, ...r.indexKeywords]));
  return records.map((r) => uniq(r[kind] || []));
}

/**
 * Build a co-occurrence network.
 * opts: { minOcc=2, topN=100, counting='full'|'fractional', normalization='association'|'cosine'|'jaccard'|'inclusion'|'none', fixedNodes }
 */
export function buildNetwork(docs, opts = {}) {
  const { minOcc = 2, topN = 100, counting = 'full', normalization = 'association', fixedNodes = null } = opts;
  const occ = new Map();
  for (const items of docs) for (const it of items) occ.set(it, (occ.get(it) || 0) + 1);
  let labels;
  if (fixedNodes) labels = fixedNodes.filter((l) => occ.has(l));
  else {
    labels = [...occ].filter(([, c]) => c >= minOcc).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, topN).map(([l]) => l);
  }
  const index = new Map(labels.map((l, i) => [l, i]));
  const raw = labels.map(() => new Map());
  for (const items of docs) {
    const ids = items.map((it) => index.get(it)).filter((x) => x !== undefined);
    if (ids.length < 2) continue;
    const w = counting === 'fractional' ? 1 / (items.length - 1) : 1;
    for (let a = 0; a < ids.length; a++)
      for (let b = a + 1; b < ids.length; b++) {
        const i = ids[a];
        const j = ids[b];
        raw[i].set(j, (raw[i].get(j) || 0) + w);
        raw[j].set(i, (raw[j].get(i) || 0) + w);
      }
  }
  const size = labels.map((l) => occ.get(l));
  const adj = normalize(raw, size, normalization);
  return { labels, size, raw, adj, normalization, counting };
}

/** Similarity normalization of co-occurrence counts (van Eck & Waltman, 2009). */
export function normalize(raw, size, method) {
  const total = size.reduce((s, x) => s + x, 0) || 1;
  return raw.map((m, i) => {
    const out = new Map();
    for (const [j, c] of m) {
      let v;
      switch (method) {
        case 'association':
          v = (c * total) / (size[i] * size[j]);
          break;
        case 'cosine':
          v = c / Math.sqrt(size[i] * size[j]);
          break;
        case 'jaccard':
          v = c / (size[i] + size[j] - c);
          break;
        case 'inclusion':
          v = c / Math.min(size[i], size[j]);
          break;
        default:
          v = c;
      }
      out.set(j, v);
    }
    return out;
  });
}

/**
 * Lists the links of a network once each, as [i, j, weight] with i < j, from either the raw or the normalised adjacency.
 * @param {*} g
 * @param {*} [which='raw']
 */
export function edgeList(g, which = 'raw') {
  const out = [];
  g[which].forEach((m, i) => {
    for (const [j, w] of m) if (i < j) out.push([i, j, w]);
  });
  return out;
}

/** Connected components as an array of component ids per node. */
export function components(adj) {
  const comp = new Array(adj.length).fill(-1);
  let c = 0;
  for (let s = 0; s < adj.length; s++) {
    if (comp[s] >= 0) continue;
    const stack = [s];
    comp[s] = c;
    while (stack.length) {
      const v = stack.pop();
      for (const u of adj[v].keys())
        if (comp[u] < 0) {
          comp[u] = c;
          stack.push(u);
        }
    }
    c++;
  }
  return comp;
}

/** Keep only the given node indices; returns a new graph and the index map. */
export function subgraph(g, keep) {
  const map = new Map(keep.map((v, i) => [v, i]));
  const pick = (arr) =>
    keep.map((v) => {
      const m = new Map();
      for (const [u, w] of arr[v]) if (map.has(u)) m.set(map.get(u), w);
      return m;
    });
  return { ...g, labels: keep.map((v) => g.labels[v]), size: keep.map((v) => g.size[v]), raw: pick(g.raw), adj: pick(g.adj) };
}
