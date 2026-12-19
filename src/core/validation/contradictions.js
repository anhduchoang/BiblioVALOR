// Contradiction list: places where two indicators disagree. Each item gives the numbers and a
// prompt the analyst answers before reporting a finding. Nothing here is a verdict.
import { documentTable, authorTable, annualProduction } from '../performance.js';

const KIND = {
  GC_LC: 'Cited outside the field, not inside it',
  LC_GC: 'Central inside the field, little cited outside',
  PROD_CITE: 'Many papers, few citations',
  CITE_PROD: 'Few papers, many citations',
  HIDDEN: 'Central in the network, rarely cited',
  STAR: 'Highly cited, isolated in the network',
  SOURCE: 'Result changes with the database',
  UNSTABLE: 'Cluster changes when settings change',
  LABEL: 'Cluster label does not match its top terms',
  PARTIAL: 'Last year is incomplete',
};

/**
 * ctx: { records, exportYear, position, stability, sensitivity, clusterLabels: {cluster: label}, clusterTopTerms: {cluster: [terms]}, top: 10 }
 * Every part except records is optional; checks without their input are skipped and listed in `skipped`.
 */
export function contradictionList(ctx) {
  const { records, exportYear, position, stability, sensitivity, top = 10 } = ctx;
  const items = [];
  const skipped = [];
  const n = records.length;

  // 1. Documents: global rank versus local rank
  const docs = documentTable(records, { exportYear });
  const hasRefs = records.some((r) => r.localRefs && r.localRefs.length);
  if (hasRefs) {
    const topGlobal = Math.max(5, Math.ceil(n * 0.05));
    docs
      .filter((d) => d.globalRank <= topGlobal && d.localRank > n / 2)
      .sort((a, b) => a.globalRank - b.globalRank)
      .slice(0, top)
      .forEach((d) =>
        items.push({
          kind: KIND.GC_LC,
          subject: d.document,
          evidence: `Global citations ${d.tc} (rank ${fmtRank(d.globalRank)} of ${n}); cited by ${d.lc} papers in this dataset (rank ${fmtRank(d.localRank)}).`,
          prompt: 'Is this paper cited mostly by another field? If so, say so before calling it influential for this topic.',
          severity: 2,
        }),
      );
    docs
      .filter((d) => d.localRank <= topGlobal && d.globalRank > n / 2 && d.lc > 0)
      .sort((a, b) => a.localRank - b.localRank)
      .slice(0, top)
      .forEach((d) =>
        items.push({
          kind: KIND.LC_GC,
          subject: d.document,
          evidence: `Cited by ${d.lc} papers in this dataset (rank ${fmtRank(d.localRank)}); global citations ${d.tc} (rank ${fmtRank(d.globalRank)}).`,
          prompt: 'Is this a niche foundation of the field, or is it cited by a small group citing itself?',
          severity: 1,
        }),
      );
  } else skipped.push('Local citations: no cited references in the data, so global and local citations cannot be compared.');

  // 2. Authors: production rank versus citation rank
  const authors = authorTable(records, { exportYear }).filter((a) => a.documents >= 2 || a.tc > 0);
  const m = authors.length;
  const band = Math.max(5, Math.ceil(m * 0.05));
  authors
    .filter((a) => a.productionRank <= band && a.citationRank > m / 2)
    .sort((a, b) => a.productionRank - b.productionRank)
    .slice(0, top)
    .forEach((a) =>
      items.push({
        kind: KIND.PROD_CITE,
        subject: a.author,
        evidence: `${a.documents} documents (rank ${fmtRank(a.productionRank)}), ${a.tc} citations (rank ${fmtRank(a.citationRank)} of ${m}).`,
        prompt: 'Are these papers recent, in less visible outlets, or outside the core topic? Avoid calling this author leading on output alone.',
        severity: 1,
      }),
    );
  authors
    .filter((a) => a.citationRank <= band && a.productionRank > m / 2)
    .sort((a, b) => a.citationRank - b.citationRank)
    .slice(0, top)
    .forEach((a) =>
      items.push({
        kind: KIND.CITE_PROD,
        subject: a.author,
        evidence: `${a.tc} citations (rank ${fmtRank(a.citationRank)}) from only ${a.documents} document${a.documents === 1 ? '' : 's'} (rank ${fmtRank(a.productionRank)}).`,
        prompt: 'Does one highly cited paper drive this? Report it as a single influential work rather than a leading author.',
        severity: 1,
      }),
    );

  // 3. Network position versus citations
  if (position) {
    position.rows
      .filter((r) => r.group === 'hidden connector')
      .sort((a, b) => b.betweenness - a.betweenness)
      .slice(0, top)
      .forEach((r) =>
        items.push({
          kind: KIND.HIDDEN,
          subject: r.actor,
          evidence: `Betweenness ${r.betweenness.toFixed(3)} with ${r.tc} citations from ${r.documents} documents.`,
          prompt: 'Does this actor connect groups that otherwise would not work together? Citation counts alone would miss this role.',
          severity: 2,
        }),
      );
    position.rows
      .filter((r) => r.group === 'isolated star')
      .sort((a, b) => b.tc - a.tc)
      .slice(0, top)
      .forEach((r) =>
        items.push({
          kind: KIND.STAR,
          subject: r.actor,
          evidence: `${r.tc} citations from ${r.documents} documents, but degree ${r.degree} and betweenness ${r.betweenness.toFixed(3)}.`,
          prompt: 'Is this influence through publications rather than collaboration? Avoid describing this actor as central to the collaboration network.',
          severity: 2,
        }),
      );
  } else skipped.push('Network position: run the network position check first.');

  // 4. Source sensitivity
  if (sensitivity && sensitivity.rows && sensitivity.rows.length) {
    for (const row of sensitivity.rows) {
      for (const [what, res] of [
        ['authors by documents', row.authorsByDocuments],
        ['authors by citations', row.authorsByCitations],
        ['keywords', row.keywords],
      ]) {
        if (!Number.isFinite(res.tau) || res.tau >= 0.7) continue;
        items.push({
          kind: KIND.SOURCE,
          subject: `${what} in ${row.database}`,
          evidence: `Kendall's tau with merged data ${res.tau.toFixed(2)}; ${res.overlap10} of the top 10 are the same.${res.onlyInSecond.length ? ` In the merged top 10 but not in ${row.database}: ${res.onlyInSecond.slice(0, 4).join(', ')}.` : ''}`,
          prompt: `Would the finding change if only ${row.database} were used? Report which database each ranking comes from.`,
          severity: res.tau < 0.4 ? 3 : 2,
        });
      }
    }
  } else skipped.push('Source sensitivity: needs two databases.');

  // 5. Clustering stability and labels
  if (stability) {
    for (const c of stability.clusters.filter((x) => x.unstable)) {
      items.push({
        kind: KIND.UNSTABLE,
        subject: labelFor(ctx, c.cluster),
        evidence: `On average ${Math.round(c.meanStability * 100)}% of its ${c.size} terms stay together across reruns. Stable core: ${c.stableCore.slice(0, 5).join(', ') || 'none'}.`,
        prompt: 'Describe only the stable core as a theme, or merge this cluster with its neighbour.',
        severity: 3,
      });
    }
  } else skipped.push('Clustering stability: run the stability check first.');
  if (ctx.clusterLabels && ctx.clusterTopTerms) {
    for (const [c, label] of Object.entries(ctx.clusterLabels)) {
      const terms = ctx.clusterTopTerms[c] || [];
      if (!label || !terms.length) continue;
      const words = new Set(label.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3));
      const hit = terms.slice(0, 5).some((t) => t.toLowerCase().split(/[^a-z0-9]+/).some((w) => words.has(w) || [...words].some((x) => x.startsWith(w.slice(0, 5)) && w.length > 4)));
      if (!hit)
        items.push({
          kind: KIND.LABEL,
          subject: `Cluster ${+c + 1}: "${label}"`,
          evidence: `Top terms: ${terms.slice(0, 5).join(', ')}.`,
          prompt: 'Does the label describe these terms, or a theme you expected? Rename it or explain the link.',
          severity: 2,
        });
    }
  }

  // 6. Incomplete last year
  if (exportYear) {
    const ann = annualProduction(records, { exportYear });
    const part = ann.filter((a) => a.partial && a.documents > 0);
    for (const p of part)
      items.push({
        kind: KIND.PARTIAL,
        subject: String(p.year),
        evidence: `${p.documents} documents dated ${p.year}, and the data was exported during ${exportYear}, so this year is incomplete.`,
        prompt: 'Exclude this year from growth rates and trend lines, or mark it as incomplete in the figure.',
        severity: 2,
      });
  } else skipped.push('Incomplete year: give the export date in Project setup.');

  items.sort((a, b) => b.severity - a.severity);
  return {
    items,
    skipped,
    counts: items.reduce((acc, x) => ((acc[x.kind] = (acc[x.kind] || 0) + 1), acc), {}),
    summary: items.length ? `${items.length} places where indicators disagree. Each needs a sentence of explanation in the report.` : 'No disagreements found among the checks that ran.',
  };
}

function labelFor(ctx, c) {
  return ctx.clusterLabels?.[c] ? `Cluster ${c + 1}: "${ctx.clusterLabels[c]}"` : `Cluster ${c + 1}`;
}

function fmtRank(r) {
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export { KIND as CONTRADICTION_KIND };
