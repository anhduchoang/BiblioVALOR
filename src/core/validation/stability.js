// Clustering stability: rerun clustering across resolutions, seeds, normalizations, thresholds and
// bootstrap samples of documents; compare each solution with the reference using ARI and NMI;
// measure how often each node stays in its cluster.
import { itemsPerDoc, buildNetwork } from '../network/graph.js';
import { clusterNetwork } from '../network/leiden.js';
import { adjustedRand, nmi } from '../stats.js';
import { rng, mean } from '../util.js';
import { DEFAULT_NETWORK } from '../network/analysis.js';
import { flagFrom } from './flags.js';

function labelsToMap(labels, membership) {
  return new Map(labels.map((l, i) => [l, membership[i]]));
}

function compare(refMap, runMap) {
  const common = [...refMap.keys()].filter((k) => runMap.has(k));
  const a = common.map((k) => refMap.get(k));
  const b = common.map((k) => runMap.get(k));
  return { ari: adjustedRand(a, b), nmi: nmi(a, b), common: common.length };
}

/**
 * opts: { resolutions:[...], seeds:10, bootstraps:20, normalizations:[...], thresholdDeltas:[-1,1,2], onProgress }
 */
export function clusteringStability(records, netSettings = {}, opts = {}) {
  const s = { ...DEFAULT_NETWORK, ...netSettings };
  const docs = itemsPerDoc(records, s.field);
  const base = buildNetwork(docs, s);
  const ref = clusterNetwork(base, { ...s });
  const refMap = labelsToMap(base.labels, ref.membership);
  const runs = [];
  const add = (family, setting, labels, membership) => {
    const runMap = labelsToMap(labels, membership);
    runs.push({ family, setting, ...compare(refMap, runMap), clusters: new Set(membership).size, runMap });
  };
  const resolutions = opts.resolutions || [0.5, 0.75, 1, 1.25, 1.5].map((x) => +(x * s.resolution).toFixed(2));
  const nSeeds = opts.seeds ?? 10;
  const nBoot = opts.bootstraps ?? 20;
  const norms = opts.normalizations || ['association', 'cosine', 'jaccard', 'inclusion', 'none'];
  const deltas = opts.thresholdDeltas || [-1, 1, 2];

  // Seeds (same network, different random order)
  for (let k = 0; k < nSeeds; k++) {
    const r = clusterNetwork(base, { ...s, seed: 1000 + k });
    add('random seed', `seed ${1000 + k}`, base.labels, r.membership);
  }
  // Resolutions, each with 5 seeds for the recommendation
  const perRes = [];
  for (const res of resolutions) {
    const ms = [];
    for (let k = 0; k < 5; k++) {
      const r = clusterNetwork(base, { ...s, resolution: res, seed: 2000 + k });
      ms.push(r.membership);
      if (k === 0) add('resolution', `resolution ${res}`, base.labels, r.membership);
    }
    perRes.push({ resolution: res, memberships: ms });
  }
  // Normalizations
  for (const nm of norms) {
    if (nm === s.normalization || s.algorithm === 'vos') continue; // VOS clustering uses its own normalization
    const g = buildNetwork(docs, { ...s, normalization: nm });
    const r = clusterNetwork(g, { ...s });
    add('normalization', nm, g.labels, r.membership);
  }
  // Occurrence thresholds
  for (const d of deltas) {
    const m = s.minOcc + d;
    if (m < 1) continue;
    const g = buildNetwork(docs, { ...s, minOcc: m });
    if (g.labels.length < 3) continue;
    const r = clusterNetwork(g, { ...s });
    add('occurrence threshold', `min occurrences ${m}`, g.labels, r.membership);
  }
  // Bootstrap samples of documents on the same node set
  const rand = rng(s.seed + 77);
  for (let b = 0; b < nBoot; b++) {
    const sample = docs.map(() => docs[Math.floor(rand() * docs.length)]);
    const g = buildNetwork(sample, { ...s, fixedNodes: base.labels });
    const r = clusterNetwork(g, { ...s, seed: s.seed + b });
    add('bootstrap', `sample ${b + 1}`, g.labels, r.membership);
  }

  // Node and cluster stability
  const refClusters = new Map();
  for (const [l, c] of refMap) {
    if (!refClusters.has(c)) refClusters.set(c, new Set());
    refClusters.get(c).add(l);
  }
  const stay = new Map(base.labels.map((l) => [l, { stayed: 0, seen: 0 }]));
  const clusterJaccard = new Map([...refClusters.keys()].map((c) => [c, []]));
  for (const run of runs) {
    const runClusters = new Map();
    for (const [l, c] of run.runMap) {
      if (!runClusters.has(c)) runClusters.set(c, new Set());
      runClusters.get(c).add(l);
    }
    for (const [c, members] of refClusters) {
      let best = null;
      let bestJ = -1;
      for (const [d, mem2] of runClusters) {
        let inter = 0;
        for (const x of members) if (mem2.has(x)) inter++;
        const present = [...members].filter((x) => run.runMap.has(x)).length;
        const j = inter / (present + mem2.size - inter || 1);
        if (j > bestJ) {
          bestJ = j;
          best = d;
        }
      }
      clusterJaccard.get(c).push(bestJ);
      for (const x of members) {
        if (!run.runMap.has(x)) continue;
        const e = stay.get(x);
        e.seen++;
        if (run.runMap.get(x) === best) e.stayed++;
      }
    }
  }
  const nodeStability = base.labels.map((l) => {
    const e = stay.get(l);
    return { node: l, cluster: refMap.get(l), stability: e.seen ? e.stayed / e.seen : NaN };
  });
  const clusters = [...refClusters].map(([c, members]) => {
    const ns = nodeStability.filter((x) => x.cluster === c);
    const meanStab = mean(ns.map((x) => x.stability));
    const core = ns.filter((x) => x.stability >= 0.8).sort((a, b) => b.stability - a.stability).map((x) => x.node);
    return { cluster: c, size: members.size, meanStability: meanStab, meanJaccard: mean(clusterJaccard.get(c)), stableCore: core, unstable: meanStab < 0.6 };
  }).sort((a, b) => a.cluster - b.cluster);

  const families = {};
  for (const r of runs) (families[r.family] ||= []).push(r);
  const familySummary = Object.entries(families).map(([family, rs]) => ({
    family,
    runs: rs.length,
    meanAri: mean(rs.map((r) => r.ari)),
    minAri: Math.min(...rs.map((r) => r.ari)),
    meanNmi: mean(rs.map((r) => r.nmi)),
  }));

  // Recommended resolution: highest agreement across seeds and with neighbouring resolutions
  const recScores = perRes.map((pr, i) => {
    const pairs = [];
    for (let a = 0; a < pr.memberships.length; a++) for (let b = a + 1; b < pr.memberships.length; b++) pairs.push(adjustedRand(pr.memberships[a], pr.memberships[b]));
    const within = mean(pairs);
    const nb = [perRes[i - 1], perRes[i + 1]].filter(Boolean).map((q) => adjustedRand(pr.memberships[0], q.memberships[0]));
    const across = nb.length ? mean(nb) : within;
    return { resolution: pr.resolution, seedAgreement: within, neighbourAgreement: across, score: (within + across) / 2, clusters: new Set(pr.memberships[0]).size };
  });
  const best = [...recScores].sort((a, b) => b.score - a.score || Math.abs(a.resolution - s.resolution) - Math.abs(b.resolution - s.resolution))[0];

  const overall = mean(runs.filter((r) => r.family !== 'resolution').map((r) => r.ari));
  const flag = flagFrom(overall, 0.75, 0.5);
  const unstable = clusters.filter((c) => c.unstable);
  return {
    settings: s,
    reference: { clusters: ref.communities, modularity: ref.quality, nodes: base.labels.length },
    runs: runs.map(({ runMap, ...r }) => r),
    familySummary,
    nodeStability,
    clusters,
    recommendation: { ...best, reason: `Resolution ${best.resolution} gives the most similar clusters across random seeds (mean ARI ${best.seedAgreement.toFixed(2)}) and with the neighbouring resolutions (mean ARI ${best.neighbourAgreement.toFixed(2)}), with ${best.clusters} clusters.` },
    recScores,
    overallAri: overall,
    flag,
    summary:
      `Across ${runs.length - resolutions.length} reruns (seeds, normalizations, thresholds, bootstrap samples), mean agreement with the reference clustering is ARI ${overall.toFixed(2)}. ` +
      (unstable.length ? `${unstable.length} of ${clusters.length} clusters are unstable (fewer than 60% of their terms stay together).` : `All ${clusters.length} clusters keep most of their terms together.`),
  };
}
