// Gould & Fernandez (1989) brokerage roles, adapted to undirected networks.
// For each open triad a - b - c (a and c not tied), broker b's role depends on group membership:
//   coordinator: a, b, c in one group
//   consultant (itinerant): a and c share a group, b is outside it
//   gatekeeper/representative: b shares a group with exactly one of a, c
//     (in directed data these two differ by direction; undirected data cannot tell them apart)
//   liaison: a, b, c in three different groups

/**
 * Counts the Gould and Fernandez (1989) brokerage roles of every node, given an undirected network and a group (cluster) for each node.
 * @param {*} adj
 * @param {*} group
 */
export function brokerageRoles(adj, group) {
  const n = adj.length;
  return Array.from({ length: n }, (_, b) => {
    const counts = { coordinator: 0, consultant: 0, gatekeeperRepresentative: 0, liaison: 0, total: 0 };
    const nb = [...adj[b].keys()];
    for (let x = 0; x < nb.length; x++)
      for (let y = x + 1; y < nb.length; y++) {
        const a = nb[x];
        const c = nb[y];
        if (adj[a].has(c)) continue;
        const ga = group[a];
        const gb = group[b];
        const gc = group[c];
        if (ga === gb && gb === gc) counts.coordinator++;
        else if (ga === gc && ga !== gb) counts.consultant++;
        else if (ga === gb || gc === gb) counts.gatekeeperRepresentative++;
        else counts.liaison++;
        counts.total++;
      }
    return counts;
  });
}

/** Share of a node's tie weight that goes to other clusters, and how many clusters it touches. */
export function crossClusterTies(adj, membership) {
  return adj.map((m, v) => {
    let cross = 0;
    let total = 0;
    const touched = new Set([membership[v]]);
    for (const [u, w] of m) {
      total += w;
      if (membership[u] !== membership[v]) {
        cross += w;
        touched.add(membership[u]);
      }
    }
    return { crossShare: total ? cross / total : 0, clustersTouched: touched.size };
  });
}
