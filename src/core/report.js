// Report: methods text written from the settings actually used, the checks and their flags,
// and the contradiction list. Output is a standalone HTML document.

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const FIELD_NAMES = { authorKeywords: 'author keywords', indexKeywords: 'index keywords (Keywords Plus or indexed terms)', both: 'author and index keywords', authors: 'authors', institutions: 'institutions', countries: 'countries' };
const NORM_NAMES = { association: 'association strength', cosine: 'cosine similarity (Salton)', jaccard: 'Jaccard similarity', inclusion: 'inclusion index', none: 'raw co-occurrence counts' };
const FLAG_TEXT = { holds: 'Holds', check: 'Check', weak: 'Weak' };

/** Methods paragraphs from what the app did. ctx: { project, files, merge, cleaning, filters, network, coauthor, validation } */
export function methodsText(ctx) {
  const p = [];
  const { files = [], merge, cleaning, filters = [], network, validation = {} } = ctx;
  if (files.length) {
    const parts = files.map((f) => `${f.db} (${f.count} records${f.exportDate ? `, exported ${f.exportDate}` : ''}${f.searchString ? `; search: ${f.searchString}` : ''})`);
    p.push(`Records were retrieved from ${parts.join('; ')}.`);
  }
  if (merge)
    p.push(
      `Records were merged in BiblioVALOR. Duplicates were matched first by DOI and then by title similarity (trigram Dice coefficient of at least 0.95 with the same first author and year; pairs from 0.85 were reviewed by hand). ` +
        `${merge.read ?? merge.input} records became ${merge.output} unique documents (${merge.removed} duplicates removed${merge.removedByUser ? `; ${merge.removedByUser} records removed by hand because they were not real records, such as copies with no authors` : ''}; ${merge.matchedAcrossByDoi} matched across databases by DOI and ${merge.matchedAcrossByTitle} by title). ` +
        `When databases disagreed, fields were taken in the order ${merge.priority.join(', ')}.` +
        (merge.tcComparison && Number.isFinite(merge.tcComparison.spearman) ? ` Citation counts for overlapping documents agreed with Spearman's rho = ${merge.tcComparison.spearman.toFixed(2)}.` : ''),
    );
  if (cleaning) p.push(`Keywords were harmonised with a thesaurus of ${cleaning.mergedTerms} variant terms${cleaning.removed ? ` and ${cleaning.removed} generic terms were removed` : ''}; author name variants merged: ${cleaning.authorMerges || 0}.`);
  const applied = filters.filter((f) => f.applied);
  if (applied.length) p.push(`Records were screened with these criteria: ${applied.map((f) => `${f.label} (${f.reason}; ${f.removed} removed)`).join('; ')}.`);
  if (network) {
    const s = network.settings;
    p.push(
      `A co-word network of ${FIELD_NAMES[s.field] || s.field} was built from terms occurring at least ${s.minOcc} times (top ${s.topN}), with ${s.counting} counting and links normalised by ${NORM_NAMES[s.normalization] || s.normalization}. ` +
        `Clusters were found with ${s.algorithm === 'vos' ? 'VOSviewer\'s clustering technique (Leiden with the VOS quality function' : `the ${s.algorithm === 'louvain' ? 'Louvain' : 'Leiden'} algorithm (modularity`}, resolution ${s.resolution}, best of ${s.starts || 10} random starts from seed ${s.seed}); the solution had ${network.clusters.length} clusters and ${network.qualityName || 'modularity'} ${network.modularity.toFixed(3)}.`,
    );
  }
  if (validation.stability) {
    const st = validation.stability;
    p.push(`Clustering stability was checked by rerunning the clustering with ${st.familySummary.map((f) => `${f.runs} ${f.family} variations`).join(', ')}, and comparing each solution with the reference using the adjusted Rand index (mean ${st.overallAri.toFixed(2)}).`);
  }
  if (validation.sensitivity && validation.sensitivity.rows?.length) p.push(`Rankings computed from each database alone were compared with the merged data using Kendall's tau-b (lowest ${validation.sensitivity.minTau.toFixed(2)}).`);
  if (validation.position) p.push(`Network position in the co-authorship network was compared with citations using Spearman correlations; betweenness, harmonic closeness, eigenvector centrality, PageRank and Burt's constraint were computed.`);
  if (validation.rising) p.push(`Rising authors were identified by the change in degree share and citations per year between the last two time slices (${validation.rising.slices.map((s) => `${s.from}–${s.to}`).join(', ')}).`);
  p.push('The analysis was carried out with BiblioVALOR, an independent browser application whose design learns from bibliometrix and Biblioshiny (Aria & Cuccurullo, 2017).');
  return p;
}

/**
 * Writes the full report as one HTML page: methods text, descriptives, PRISMA diagram, validation flags and the contradiction list with the authors' explanations.
 * @param {*} ctx
 */
export function reportHtml(ctx) {
  const { project = {}, descriptives, prisma, prismaSvg, validation = {}, contradictions, network } = ctx;
  const flagRow = (name, v) => (v ? `<tr><td>${esc(name)}</td><td class="flag ${v.flag}">${FLAG_TEXT[v.flag] || ''}</td><td>${esc(v.summary)}</td></tr>` : '');
  const desc = descriptives
    ? `<table><tbody>${[
        ['Documents', descriptives.documents],
        ['Timespan', descriptives.timespan],
        ['Sources', descriptives.sources],
        ['Authors', descriptives.authors],
        ['Single-authored documents', descriptives.singleAuthoredDocs],
        ['Co-authors per document', descriptives.coAuthorsPerDoc?.toFixed?.(2)],
        ['International co-authorship (%)', descriptives.internationalCoAuthorshipPct?.toFixed?.(1)],
        [`Annual growth rate, ${descriptives.growthYears} (%)`, Number.isFinite(descriptives.annualGrowthRate) ? descriptives.annualGrowthRate.toFixed(2) : 'not available'],
        ['Mean citations per document', descriptives.meanCitationsPerDoc?.toFixed?.(2)],
        ['Incomplete year', descriptives.partialYear ?? 'none'],
      ]
        .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`)
        .join('')}</tbody></table>`
    : '';
  const clusters = network
    ? `<h2>Co-word clusters</h2><table><thead><tr><th>Cluster</th><th>Label</th><th>Terms</th><th>Centrality</th><th>Density</th><th>Stability</th></tr></thead><tbody>${network.clusters
        .map((c) => {
          const st = validation.stability?.clusters.find((x) => x.cluster === c.cluster);
          return `<tr><td>${c.cluster + 1}</td><td>${esc(ctx.clusterLabels?.[c.cluster] || c.label)}</td><td>${esc(c.topTerms.slice(0, 6).join(', '))}</td><td>${c.centrality.toFixed(2)}</td><td>${c.density.toFixed(2)}</td><td>${st ? `${Math.round(st.meanStability * 100)}%` : ''}</td></tr>`;
        })
        .join('')}</tbody></table>`
    : '';
  const contra = contradictions?.items.length
    ? `<h2>Contradiction list</h2><p>Each item needs a sentence of explanation before a finding is reported.</p><table><thead><tr><th>Type</th><th>Subject</th><th>Numbers</th><th>Question to answer</th><th>Your explanation</th></tr></thead><tbody>${contradictions.items
        .map((i) => `<tr><td>${esc(i.kind)}</td><td>${esc(i.subject)}</td><td>${esc(i.evidence)}</td><td>${esc(i.prompt)}</td><td>${esc(i.note || '')}</td></tr>`)
        .join('')}</tbody></table>`
    : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(project.title || 'BiblioVALOR report')}</title>
<style>body{font-family:Literata,Georgia,serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#10131a;line-height:1.55}h1,h2{font-weight:600}table{border-collapse:collapse;width:100%;margin:1rem 0;font-size:.92rem}th,td{border-bottom:1px solid #d9dce3;padding:.35rem .5rem;text-align:left;vertical-align:top}.flag{font-weight:600}.flag.holds{color:#0b6b3a}.flag.check{color:#8a5a00}.flag.weak{color:#b93815}h1{color:#ae0625}.muted{color:#555}</style></head><body>
<h1>${esc(project.title || 'Bibliometric analysis')}</h1>
${project.questions ? `<p><strong>Research questions.</strong> ${esc(project.questions)}</p>` : ''}
<p class="muted">Generated by BiblioVALOR on ${new Date().toISOString().slice(0, 10)}.</p>
<h2>Methods</h2>${ctx.methodsBuilt ? ctx.methodsBuilt.sections.map((s) => `<h3>${esc(s.title)}</h3>${s.paragraphs.map((t) => `<p>${esc(t)}</p>`).join('')}`).join('') + (ctx.methodsBuilt.references.length ? `<h3>References</h3>${ctx.methodsBuilt.references.map((r) => `<p class="ref">${esc(r)}</p>`).join('')}` : '') : methodsText(ctx).map((t) => `<p>${esc(t)}</p>`).join('')}
${prismaSvg ? `<h2>PRISMA flow</h2>${prismaSvg}` : ''}
<h2>Main information</h2>${desc}
<h2>Validation checks</h2><table><thead><tr><th>Check</th><th>Result</th><th>Summary</th></tr></thead><tbody>
${flagRow('Network position and citations', validation.position)}${flagRow('Bridge authors', validation.bridges)}${flagRow('Rising authors', validation.rising)}${flagRow('Clustering stability', validation.stability)}${flagRow('Source sensitivity', validation.sensitivity)}${flagRow('Threshold sensitivity', validation.threshold)}
</tbody></table>
${clusters}${contra}
<h2>Reference</h2><p>Aria, M., &amp; Cuccurullo, C. (2017). bibliometrix: An R-tool for comprehensive science mapping analysis. <em>Journal of Informetrics, 11</em>(4), 959–975. https://doi.org/10.1016/j.joi.2017.08.007</p>
</body></html>`;
}
