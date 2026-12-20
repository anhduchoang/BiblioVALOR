// One call that builds a network, clusters it, lays it out and summarises clusters.
import { itemsPerDoc, buildNetwork, components } from './graph.js';
import { clusterNetwork } from './leiden.js';
import { allCentralities } from './centrality.js';
import { forceLayout } from './layout.js';

export const DEFAULT_NETWORK = {
  field: 'authorKeywords',
  minOcc: 3,
  topN: 80,
  counting: 'full',
  normalization: 'association',
  resolution: 1,
  seed: 1,
  algorithm: 'leiden',
  starts: 10,
};

/**
 * Builds a co-occurrence network from the records, clusters it, lays it out and summarises the clusters, in one call. Settings not given take the values of `DEFAULT_NETWORK`.
 * @param {*} records
 * @param {*} [settings={}]
 */
export function analyseNetwork(records, settings = {}) {
  const s = { ...DEFAULT_NETWORK, ...settings };
  const docs = itemsPerDoc(records, s.field);
  const g = buildNetwork(docs, s);
  const cl = clusterNetwork(g, s);
  const { membership, quality } = cl;
  const cent = allCentralities(g.raw);
  const pos = g.labels.length ? forceLayout(cl.adj, { membership, seed: s.seed }) : [];
  const comp = components(g.raw);
  const compSizes = new Map();
  comp.forEach((c) => compSizes.set(c, (compSizes.get(c) || 0) + 1));
  const largest = Math.max(0, ...compSizes.values());
  const nodes = g.labels.map((label, i) => ({
    id: i,
    label,
    occurrences: g.size[i],
    cluster: membership[i],
    x: pos[i]?.[0] ?? 0,
    y: pos[i]?.[1] ?? 0,
    degree: cent.degree[i],
    strength: cent.strength[i],
    betweenness: cent.betweenness[i],
    closeness: cent.closeness[i],
    pagerank: cent.pagerank[i],
    eigenvector: cent.eigenvector[i],
    constraint: cent.constraint[i],
    effectiveSize: cent.effectiveSize[i],
  }));
  return {
    settings: s,
    graph: g,
    nodes,
    membership,
    modularity: quality,
    qualityName: s.algorithm === 'vos' ? 'VOS quality' : 'modularity',
    clusters: clusterSummary(g, membership),
    components: compSizes.size,
    largestComponentShare: g.labels.length ? largest / g.labels.length : 0,
    edges: g.raw.reduce((t, m) => t + m.size, 0) / 2,
  };
}

/**
 * Per cluster: size, label (top terms), Callon centrality (external tie weight) and density
 * (internal tie weight per node), the two axes of the thematic map.
 */
export function clusterSummary(g, membership) {
  const k = membership.length ? Math.max(...membership) + 1 : 0;
  const out = Array.from({ length: k }, (_, c) => ({ cluster: c, nodes: [], internal: 0, external: 0 }));
  membership.forEach((c, v) => out[c].nodes.push(v));
  g.raw.forEach((m, v) => {
    for (const [u, w] of m) {
      if (membership[u] === membership[v]) out[membership[v]].internal += w / 2;
      else out[membership[v]].external += w;
    }
  });
  return out.map((c) => {
    const top = [...c.nodes].sort((a, b) => g.size[b] - g.size[a]);
    return {
      cluster: c.cluster,
      size: c.nodes.length,
      label: top.slice(0, 3).map((v) => g.labels[v]).join(' · '),
      topTerms: top.slice(0, 8).map((v) => g.labels[v]),
      members: top.map((v) => g.labels[v]),
      occurrences: c.nodes.reduce((s, v) => s + g.size[v], 0),
      centrality: c.external,
      density: c.nodes.length ? (c.internal / c.nodes.length) * 100 : 0,
    };
  });
}
