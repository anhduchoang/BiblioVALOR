// Network position compared with citations, and bridge actors.
import { itemsPerDoc, buildNetwork, components } from '../network/graph.js';
import { allCentralities } from '../network/centrality.js';
import { leiden } from '../network/leiden.js';
import { brokerageRoles, crossClusterTies } from '../network/brokerage.js';
import { spearman } from '../stats.js';
import { median, quantile } from '../util.js';
import { FLAG, flagFrom } from './flags.js';

const LEVEL_FIELD = { authors: 'authors', institutions: 'institutions', countries: 'countries' };

/** Collaboration network of actors with their citations attached. */
export function actorNetwork(records, { level = 'authors', minDocs = 1, topN = 400, resolution = 1, seed = 1 } = {}) {
  const field = LEVEL_FIELD[level] || 'authors';
  const docs = itemsPerDoc(records, field);
  const g = buildNetwork(docs, { minOcc: minDocs, topN, counting: 'full', normalization: 'none' });
  const index = new Map(g.labels.map((l, i) => [l, i]));
  const tc = new Array(g.labels.length).fill(0);
  const lc = new Array(g.labels.length).fill(0);
  const ndocs = new Array(g.labels.length).fill(0);
  records.forEach((r, k) => {
    for (const a of docs[k]) {
      const i = index.get(a);
      if (i === undefined) continue;
      tc[i] += r.tc;
      lc[i] += r.lc || 0;
      ndocs[i]++;
    }
  });
  const cent = allCentralities(g.raw);
  const { membership } = leiden(g.raw, { resolution, seed });
  return { g, tc, lc, ndocs, cent, membership };
}

/**
 * Compare network position with citations. Groups use median splits:
 * core (central, highly cited), isolated stars (highly cited, peripheral),
 * hidden connectors (central, rarely cited), peripheral (neither).
 */
export function positionVsCitations(records, opts = {}) {
  const measure = opts.measure || 'betweenness';
  const net = opts.net || actorNetwork(records, opts);
  const { g, tc, lc, ndocs, cent } = net;
  const n = g.labels.length;
  const correlations = ['degree', 'betweenness', 'closeness', 'eigenvector', 'pagerank'].map((m) => ({
    measure: m,
    withGlobal: n > 3 ? spearman(cent[m], tc) : NaN,
    withLocal: n > 3 ? spearman(cent[m], lc) : NaN,
  }));
  const cv = cent[measure];
  // Top quartile counts as high; at or below the median counts as low. Actors in between are
  // "middle" so that a contrast needs a real gap, not a near-tie.
  const cHigh = Math.max(quantile(cv, 0.75), 1e-12);
  const tHigh = Math.max(quantile(tc, 0.75), median(tc));
  const cLow = median(cv);
  const tLow = median(tc);
  const rows = g.labels.map((label, i) => {
    const central = cv[i] >= cHigh && cv[i] > 0;
    const cited = tc[i] >= tHigh && tc[i] > 0;
    const group = central && cited ? 'core' : cited && cv[i] <= cLow ? 'isolated star' : central && tc[i] <= tLow ? 'hidden connector' : cv[i] <= cLow && tc[i] <= tLow ? 'peripheral' : 'middle';
    return {
      actor: label,
      documents: ndocs[i],
      tc: tc[i],
      lc: lc[i],
      degree: cent.degree[i],
      betweenness: cent.betweenness[i],
      closeness: cent.closeness[i],
      eigenvector: cent.eigenvector[i],
      pagerank: cent.pagerank[i],
      constraint: cent.constraint[i],
      effectiveSize: cent.effectiveSize[i],
      group,
    };
  });
  const main = correlations.find((c) => c.measure === measure);
  const flag = flagFrom(main.withGlobal, 0.5, 0.2);
  const counts = rows.reduce((acc, r) => ((acc[r.group] = (acc[r.group] || 0) + 1), acc), {});
  return {
    level: opts.level || 'authors',
    measure,
    rows,
    correlations,
    groupCounts: counts,
    cuts: { centralityHigh: cHigh, centralityLow: cLow, citationsHigh: tHigh, citationsLow: tLow },
    flag,
    summary:
      `Spearman correlation between ${measure} and global citations is ${fmt(main.withGlobal)} across ${n} ${opts.level || 'authors'}. ` +
      `${counts['isolated star'] || 0} are highly cited but peripheral, and ${counts['hidden connector'] || 0} are central but rarely cited.`,
  };
}

/** Bridge actors: betweenness, structural holes, cross-cluster ties and brokerage roles. */
export function bridgeActors(records, opts = {}) {
  const net = opts.net || actorNetwork(records, opts);
  const { g, membership, cent, tc } = net;
  const roles = brokerageRoles(g.raw, membership);
  const cross = crossClusterTies(g.raw, membership);
  const clusterLabel = clusterNames(g, membership);
  const rows = g.labels.map((label, i) => {
    const r = roles[i];
    const roleNames = [
      ['coordinator', r.coordinator],
      ['consultant', r.consultant],
      ['gatekeeper or representative', r.gatekeeperRepresentative],
      ['liaison', r.liaison],
    ].filter((x) => x[1] > 0);
    roleNames.sort((a, b) => b[1] - a[1]);
    const joined = [...new Set([...g.raw[i].keys()].map((u) => membership[u]).concat(membership[i]))].sort((a, b) => a - b);
    return {
      actor: label,
      cluster: membership[i],
      betweenness: cent.betweenness[i],
      effectiveSize: cent.effectiveSize[i],
      constraint: cent.constraint[i],
      crossShare: cross[i].crossShare,
      clustersTouched: cross[i].clustersTouched,
      joins: joined.map((c) => clusterLabel[c]),
      roles: r,
      mainRole: roleNames[0]?.[0] || 'none',
      tc: tc[i],
    };
  });
  const bridges = rows.filter((r) => r.clustersTouched >= 2 && r.betweenness > 0).sort((a, b) => b.betweenness - a.betweenness);
  const comp = components(g.raw);
  const sizes = new Map();
  comp.forEach((c) => sizes.set(c, (sizes.get(c) || 0) + 1));
  const largestShare = g.labels.length ? Math.max(...sizes.values()) / g.labels.length : 0;
  const flag = largestShare >= 0.5 ? FLAG.HOLDS : largestShare >= 0.25 ? FLAG.CHECK : FLAG.WEAK;
  return {
    rows,
    bridges,
    clusterLabels: clusterLabel,
    largestComponentShare: largestShare,
    flag,
    summary:
      `${bridges.length} actors link two or more clusters. The largest connected part holds ${Math.round(largestShare * 100)}% of actors` +
      (largestShare < 0.5 ? ', so bridge scores describe only parts of the field.' : '.'),
  };
}

function clusterNames(g, membership) {
  const k = membership.length ? Math.max(...membership) + 1 : 0;
  return Array.from({ length: k }, (_, c) => {
    const members = membership.map((m, i) => (m === c ? i : -1)).filter((i) => i >= 0);
    members.sort((a, b) => g.raw[b].size - g.raw[a].size || g.size[b] - g.size[a]);
    return `Cluster ${c + 1} (${members.slice(0, 2).map((i) => g.labels[i]).join(', ')})`;
  });
}

function fmt(x) {
  return Number.isFinite(x) ? x.toFixed(2) : 'not available';
}
