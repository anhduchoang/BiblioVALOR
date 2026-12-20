// The methods section, written from what was actually done in the app, and a check of that text
// against the reviewer questions in Hoang (2025), "Evaluating bibliometrics reviews: A practical guide
// for peer review and critical reading", Evaluation Review 49(6): Table 2 (PRISMA flow), Table 3
// (VALOR framework), Tables 4 to 6 (conceptual, intellectual and social structure).
// Works offline. An AI model can be asked to polish the wording afterwards, if the user sets one up.

export const APP_VERSION = '0.2.1';

const FIELD_NAMES = { authorKeywords: 'author keywords', indexKeywords: 'index keywords (Keywords Plus or indexed terms)', both: 'author and index keywords', authors: 'authors', institutions: 'institutions', countries: 'countries' };
const NORM_NAMES = { association: 'association strength', cosine: 'cosine similarity (Salton)', jaccard: 'Jaccard similarity', inclusion: 'the inclusion index', none: 'raw counts', salton: 'cosine similarity (Salton)' };
const UNIT_NAMES = { documents: 'documents', authors: 'authors', sources: 'sources' };

export const REFERENCES = {
  hoangSoftware: 'Hoang, A.-D. (2026). The BiblioVALOR package [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25437071',
  hoang2025: 'Hoang, A.-D. (2025). Evaluating bibliometrics reviews: A practical guide for peer review and critical reading. Evaluation Review, 49(6), 1074–1102. https://doi.org/10.1177/0193841X251336839',
  aria2017: 'Aria, M., & Cuccurullo, C. (2017). bibliometrix: An R-tool for comprehensive science mapping analysis. Journal of Informetrics, 11(4), 959–975. https://doi.org/10.1016/j.joi.2017.08.007',
  page2021: 'Page, M. J., McKenzie, J. E., Bossuyt, P. M., et al. (2021). The PRISMA 2020 statement: An updated guideline for reporting systematic reviews. BMJ, 372, n71. https://doi.org/10.1136/bmj.n71',
  waltman2010: 'Waltman, L., van Eck, N. J., & Noyons, E. C. M. (2010). A unified approach to mapping and clustering of bibliometric networks. Journal of Informetrics, 4(4), 629–635. https://doi.org/10.1016/j.joi.2010.07.002',
  traag2019: 'Traag, V. A., Waltman, L., & van Eck, N. J. (2019). From Louvain to Leiden: Guaranteeing well-connected communities. Scientific Reports, 9, 5233. https://doi.org/10.1038/s41598-019-41695-z',
  vaneck2009: 'van Eck, N. J., & Waltman, L. (2009). How to normalize cooccurrence data? An analysis of some well-known similarity measures. Journal of the American Society for Information Science and Technology, 60(8), 1635–1651. https://doi.org/10.1002/asi.21075',
  callon1991: 'Callon, M., Courtial, J. P., & Laville, F. (1991). Co-word analysis as a tool for describing the network of interactions between basic and technological research. Scientometrics, 22(1), 155–205. https://doi.org/10.1007/BF02019280',
  cobo2011: 'Cobo, M. J., López-Herrera, A. G., Herrera-Viedma, E., & Herrera, F. (2011). An approach for detecting, quantifying, and visualizing the evolution of a research field. Journal of Informetrics, 5(1), 146–166. https://doi.org/10.1016/j.joi.2010.10.002',
  small1973: 'Small, H. (1973). Co-citation in the scientific literature: A new measure of the relationship between two documents. Journal of the American Society for Information Science, 24(4), 265–269. https://doi.org/10.1002/asi.4630240406',
  kessler1963: 'Kessler, M. M. (1963). Bibliographic coupling between scientific papers. American Documentation, 14(1), 10–25. https://doi.org/10.1002/asi.5090140103',
  garfield2004: 'Garfield, E. (2004). Historiographic mapping of knowledge domains literature. Journal of Information Science, 30(2), 119–145. https://doi.org/10.1177/0165551504042802',
  oecd2008: 'OECD & JRC. (2008). Handbook on constructing composite indicators: Methodology and user guide. OECD Publishing. https://doi.org/10.1787/9789264043466-en',
  brandes2001: 'Brandes, U. (2001). A faster algorithm for betweenness centrality. Journal of Mathematical Sociology, 25(2), 163–177. https://doi.org/10.1080/0022250X.2001.9990249',
  hubert1985: 'Hubert, L., & Arabie, P. (1985). Comparing partitions. Journal of Classification, 2(1), 193–218. https://doi.org/10.1007/BF01908075',
};

const has = (s) => !!String(s ?? '').trim();
const end = (s) => {
  const t = String(s ?? '').trim();
  return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : '';
};
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/**
 * ctx: { files:[{db, count, exportDate, searchString, searchCount}], merge, cleaning, prisma, filters,
 *        notes (methods notes), visited:[routes], settings, results:{coword, coupling, cocitation, ...},
 *        validation, k2k }
 * Returns { sections: [{title, paragraphs}], references: [string] }
 */
export function buildMethods(ctx) {
  const cite = new Set(['hoangSoftware', 'aria2017']);
  const n = ctx.notes || {};
  const visited = new Set(ctx.visited || []);
  const st = ctx.settings || {};
  const R = ctx.results || {};
  const sections = [];

  // 1. Data retrieval
  const p1 = [];
  const files = ctx.files || [];
  if (files.length) {
    const dbs = [...new Set(files.map((f) => f.db))];
    const parts = files.map((f) => {
      const bits = [`${f.db}${f.exportDate ? ` on ${f.exportDate}` : ''}`];
      if (has(f.searchString)) bits.push(`with the search string ${f.searchString.trim()}`);
      const found = f.searchCount != null && f.searchCount !== '' ? `${f.searchCount} records were found and ${f.count} exported` : `${f.count} records were exported`;
      return `${bits.join(' ')} (${found})`;
    });
    p1.push(`Records were retrieved from ${dbs.length > 1 ? `${dbs.length} databases` : dbs[0]}: ${parts.join('; ')}.`);
    if (has(n.searchReason)) p1.push(end(n.searchReason));
    if (has(n.wildcards)) p1.push(end(n.wildcards));
    if (has(n.searchDates)) p1.push(end(n.searchDates));
    if (has(n.earlyAccess)) p1.push(end(n.earlyAccess));
  }
  if (p1.length) sections.push({ title: 'Data sources and search', paragraphs: [p1.join(' ')] });

  // 2. Merging, cleaning, screening
  const p2 = [];
  const m = ctx.merge;
  if (m && files.length > 1)
    p2.push(
      `The exports were merged in BiblioVALOR. Duplicates were matched first by DOI and then by title similarity (trigram Dice coefficient of at least 0.95 with the same first author and year; pairs from 0.85 were reviewed by hand). ${m.input} records became ${m.output} unique documents (${m.removed} duplicates removed${m.matchedAcrossByDoi != null ? `; ${m.matchedAcrossByDoi} matched across databases by DOI and ${m.matchedAcrossByTitle} by title` : ''}). When the databases disagreed, fields were taken in the order ${(m.priority || []).join(', ')}.` +
        (m.tcComparison && Number.isFinite(m.tcComparison.spearman) ? ` Citation counts of documents found in more than one database agreed with Spearman's rho = ${m.tcComparison.spearman.toFixed(2)}; the merged record keeps the count from the first database in that order.` : ''),
    );
  else if (m && m.removed) p2.push(`${m.removed} duplicate records were removed, leaving ${m.output} documents.`);
  const c = ctx.cleaning;
  if (c) {
    const bits = [];
    if (c.mergedTerms) bits.push(`a thesaurus of ${c.mergedTerms} keyword variants merged spelling variants, plural forms and synonyms`);
    if (c.removed) bits.push(`${c.removed} generic terms were removed`);
    if (c.authorMerges) bits.push(`${c.authorMerges} author name variants were joined`);
    if (bits.length) p2.push(`${cap(list(bits))}.`);
    else p2.push('Keywords and author names were used as exported, without a thesaurus.');
  }
  if (visited.has('k2k')) p2.push('Keyword preparation followed the Keywords-to-Knowledge (K2K) framework, and its checklist is reported in the supplementary material.');
  const applied = (ctx.filters || []).filter((f) => f.applied);
  if (applied.length) p2.push(`Records were screened with these criteria: ${applied.map((f) => `${f.label.toLowerCase()} (${end(f.reason).replace(/\.$/, '')}; ${f.removed} removed)`).join('; ')}.`);
  else if (files.length) p2.push('No restriction on publication year, document type or language was applied after the export.');
  const pr = ctx.prisma;
  if (pr) {
    cite.add('page2021');
    const ex = (pr.excluded || []).reduce((t, e) => t + e.n, 0);
    p2.push(`Following PRISMA 2020 (Page et al., 2021), ${pr.identified} records were identified, ${pr.duplicatesRemoved} duplicates removed, ${pr.screened} records screened${ex ? ` and ${ex} excluded` : ''}, and ${pr.included} documents included in the analysis.`);
  }
  if (has(n.limits)) p2.push(end(n.limits));
  if (p2.length) sections.push({ title: 'Data cleaning and screening', paragraphs: p2 });

  // 3. Analyses
  const p3 = [];
  if (visited.has('performance')) p3.push('Performance analysis reported annual production, the most productive and most cited authors, sources, institutions and countries, with citations from the databases and local citations within the dataset. Lotka\'s law was fitted to author productivity, and the incomplete export year was left out of growth rates.');
  const cw = st.coword;
  if (cw && ['coword', 'thematic', 'evolution', 'validation'].some((r) => visited.has(r))) {
    cite.add('traag2019');
    cite.add('vaneck2009');
    if (cw.algorithm === 'vos') cite.add('waltman2010');
    const res = R.coword;
    p3.push(`A co-occurrence network of ${FIELD_NAMES[cw.field] || cw.field} was built from terms occurring at least ${cw.minOcc} times (the ${cw.topN} most frequent), with ${cw.counting} counting and links normalised by ${NORM_NAMES[cw.normalization] || cw.normalization} (van Eck & Waltman, 2009). ${cw.algorithm === 'vos' ? `Clusters were found with VOSviewer's clustering technique, the Leiden algorithm optimising the VOS quality function on association-strength similarities (Waltman et al., 2010; Traag et al., 2019; resolution ${cw.resolution}, best of ${cw.starts || 10} random starts from seed ${cw.seed})` : `Clusters were found with the ${cw.algorithm === 'louvain' ? 'Louvain' : 'Leiden'} algorithm (Traag et al., 2019; modularity, resolution ${cw.resolution}, best of ${cw.starts || 10} random starts from seed ${cw.seed})`}${res ? `, giving ${res.clusters.length} clusters with ${res.qualityName || 'modularity'} ${res.modularity.toFixed(3)}` : ''}.${has(n.thresholdReason) ? ` ${end(n.thresholdReason)}` : ''}${has(n.clusterLabelling) ? ` ${end(n.clusterLabelling)}` : ''}`);
  }
  if (visited.has('thematic')) {
    cite.add('callon1991');
    p3.push('The thematic map placed each cluster by Callon\'s centrality (links to other clusters) and density (links within the cluster), split at the medians into motor, basic, niche, and emerging or declining themes (Callon et al., 1991).');
  }
  if (visited.has('evolution') && st.evolution) {
    cite.add('cobo2011');
    const e = st.evolution;
    p3.push(`Thematic evolution compared clusters across periods${Array.isArray(e.cuts) && e.cuts.length ? ` starting in ${list(e.cuts.map(String))}` : ''}, linking clusters whose inclusion index was at least ${e.minInclusion} (Cobo et al., 2011).${has(n.timeSlices) ? ` ${end(n.timeSlices)}` : ''}`);
  }
  if (visited.has('factorial') && st.factorial) {
    const f = st.factorial;
    p3.push(`A correspondence analysis of the ${f.topN} most frequent ${FIELD_NAMES[f.field] || f.field} (at least ${f.minOcc} occurrences) mapped the conceptual structure in two dimensions, and Ward's hierarchical clustering on the coordinates formed ${f.k} groups.`);
  }
  if (visited.has('cocitation') && st.cocitation) {
    cite.add('small1973');
    cite.add('traag2019');
    const s = st.cocitation;
    const res = R.cocitation;
    p3.push(`Co-citation analysis (Small, 1973) linked cited works cited by the same document, keeping the ${s.topN} works cited at least ${s.minCitations} times. Spellings of one work were joined by DOI or by first author, year, volume and first page, and clusters were found with the Leiden algorithm (resolution ${s.resolution}, seed ${s.seed})${res ? `, giving ${res.clusters.length} clusters` : ''}.`);
  }
  if (visited.has('coupling') && st.coupling) {
    cite.add('kessler1963');
    cite.add('traag2019');
    const s = st.coupling;
    const res = R.coupling;
    p3.push(`Bibliographic coupling (Kessler, 1963) linked ${UNIT_NAMES[s.unit] || s.unit} that cite the same works, keeping the ${s.topN} most cited ${UNIT_NAMES[s.unit] || s.unit} with at least ${s.minShared} shared cited work${s.minShared > 1 ? 's' : ''}; links were normalised by ${NORM_NAMES[s.normalization] || s.normalization} and clustered with the Leiden algorithm (resolution ${s.resolution}, seed ${s.seed})${res ? `, giving ${res.clusters.length} clusters named by their most distinctive keywords` : ''}.`);
  }
  if (visited.has('historiograph') && st.historiograph) {
    cite.add('garfield2004');
    p3.push(`A historiograph (Garfield, 2004) showed the citation links among the ${st.historiograph.topN} most locally cited documents, ordered by year.`);
  }
  if (visited.has('coauthorship') && st.coauthor) {
    cite.add('brandes2001');
    const s = st.coauthor;
    p3.push(`The collaboration network of ${s.level} included those with at least ${s.minDocs} document${s.minDocs > 1 ? 's' : ''} (the ${s.topN} most productive), clustered with the Leiden algorithm (resolution ${s.resolution}); degree, betweenness (Brandes, 2001), closeness and Burt's constraint described each actor's position.`);
  }
  if (visited.has('worldmap') && st.worldmap) p3.push(`Country collaboration was mapped from documents with authors in more than one country, showing pairs with at least ${st.worldmap.minPair} shared document${st.worldmap.minPair > 1 ? 's' : ''}.`);
  if (visited.has('impact') && st.impact) {
    cite.add('oecd2008');
    const s = st.impact;
    const w = s.weights || {};
    const used = Object.entries(w).filter(([, v]) => v > 0);
    const lvl = { both: 'experts and institutions', institutions: 'institutions', authors: 'experts (authors)', countries: 'countries' }[s.level] || s.level;
    p3.push(`A weighted impact analysis scored ${lvl} as a composite indicator following the OECD and JRC Handbook (2008): ${used.length ? `factors weighted ${used.map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').toLowerCase()} ${v}`).join(', ')}` : 'the chosen factors'}, normalised by ${s.normalisation === 'rank' ? 'percentile rank' : s.normalisation} and combined by a weighted ${s.aggregation} mean${s.level === 'both' && s.link ? `, with ${Math.round((s.linkShare ?? 0.3) * 100)}% of each score taken from linked actors` : ''}. Sensitivity was tested with random weights (±50%, 300 runs), every normalisation and aggregation pair, and leaving out each factor.`);
  }
  if (p3.length) sections.push({ title: 'Analysis', paragraphs: p3 });

  // 4. Validation
  const v = ctx.validation || {};
  const p4 = [];
  if (v.stability) {
    cite.add('hubert1985');
    p4.push(`Clustering stability was checked by rerunning the clustering with ${v.stability.familySummary.map((f) => `${f.runs} ${f.family} variations`).join(', ')}, comparing each solution with the reference by the adjusted Rand index (Hubert & Arabie, 1985; mean ${v.stability.overallAri.toFixed(2)}).`);
  }
  if (v.sensitivity?.rows?.length) p4.push(`Rankings from each database alone were compared with the merged data using Kendall's tau-b (lowest ${v.sensitivity.minTau.toFixed(2)}).`);
  if (v.position) p4.push('Network position in the collaboration network was compared with citations using Spearman correlations.');
  if (v.rising) p4.push(`Rising authors were identified by the change in degree share and citations per year between the last two time slices (${v.rising.slices.map((s) => `${s.from}–${s.to}`).join(', ')}).`);
  if (v.contradictions) p4.push('A contradiction list compared cluster labels with their terms, and rankings across measures, and each flag was explained before reporting.');
  if (p4.length) sections.push({ title: 'Robustness checks', paragraphs: p4 });

  // 5. Software, reporting and data
  cite.add('hoang2025');
  const p5 = [`The analysis was carried out with BiblioVALOR version ${APP_VERSION} (Hoang, 2026), an independent browser application whose design learns from bibliometrix and Biblioshiny (Aria & Cuccurullo, 2017). Reporting followed the VALOR framework for verification, alignment, logging, overview and reproducibility (Hoang, 2025).`];
  if (has(n.toolsUsed)) p5.push(end(n.toolsUsed));
  if (has(n.dataAvailability)) p5.push(end(n.dataAvailability));
  sections.push({ title: 'Software and data availability', paragraphs: [p5.join(' ')] });

  const order = Object.keys(REFERENCES);
  const references = order.filter((k) => cite.has(k)).map((k) => REFERENCES[k]).sort((a, b) => a.localeCompare(b));
  return { sections, references };
}

/** Plain paragraphs, for copying or sending to an AI model. */
export function methodsParagraphs(m) {
  return m.sections.flatMap((s) => s.paragraphs);
}

/**
 * Checklist against Hoang (2025). Each item: { group, question, status, fix }
 * status: done (the text covers it), todo (add a note or a step), discuss (belongs in the results or discussion), na.
 */
export function guideChecklist(ctx) {
  const n = ctx.notes || {};
  const visited = new Set(ctx.visited || []);
  const files = ctx.files || [];
  const multi = new Set(files.map((f) => f.db)).size > 1;
  const v = ctx.validation || {};
  const applied = (ctx.filters || []).filter((f) => f.applied);
  const items = [];
  const add = (group, question, status, fix = '') => items.push({ group, question, status, fix });
  const T2 = 'Table 2 · PRISMA flow';
  const allStrings = files.length && files.every((f) => has(f.searchString));
  add(T2, 'Which search string was used, and why?', allStrings && has(n.searchReason) ? 'done' : 'todo', !allStrings ? 'Type the search string for each file on the Upload screen.' : 'Add the reason for the search terms below.');
  add(T2, 'Were wildcards or truncation used for British and American spellings?', has(n.wildcards) || files.some((f) => /[*?$#]/.test(f.searchString || '')) ? 'done' : 'todo', 'Say how spelling variants were covered (for example behavio* or organi?ation).');
  add(T2, 'Which filters removed records outside the inclusion criteria?', 'done', applied.length ? '' : 'The text states that no filters were applied; add filters on Screening if you used any.');
  add(T2, 'Were limits on language and document type justified?', 'done', applied.length ? 'Each filter carries the reason you typed on Screening.' : 'The text states that no language or document type limit was applied.');
  add(T2, 'How many records were removed, and why?', ctx.prisma ? 'done' : 'todo', 'The PRISMA counts come from the merge and screening steps.');
  add(T2, 'Are there limits from the dataset\'s scope or breadth?', has(n.limits) ? 'done' : 'todo', 'Describe what the databases or search may miss (languages, regions, book chapters).');
  const T3 = 'Table 3 · VALOR';
  add(T3, 'Verification: metadata formats checked across databases', multi ? 'done' : 'na', 'Only one database was used.');
  add(T3, 'Verification: author names disambiguated across platforms', ctx.cleaning?.authorMerges ? 'done' : 'todo', 'Review author name variants on the Clean screen.');
  add(T3, 'Verification: affiliations standardised', 'todo', 'Institution names are taken as exported; say whether you checked them.');
  add(T3, 'Verification: citation counts reconciled across sources', multi ? (ctx.merge?.tcComparison ? 'done' : 'todo') : 'na', 'The merge compares citation counts of shared documents.');
  add(T3, 'Alignment: publication periods and search dates recorded', files.length && files.every((f) => has(f.exportDate)) || has(n.searchDates) ? 'done' : 'todo', 'Give the export date of each file on the Upload screen, or the search dates below.');
  add(T3, 'Alignment: early access articles handled', has(n.earlyAccess) ? 'done' : 'todo', 'Say whether early access papers were counted by their online year or the issue year.');
  add(T3, 'Logging: database search strategies, cleaning protocols, tool settings and data integration', allStrings ? 'done' : 'todo', 'The text logs cleaning, settings and merging; the search strings are needed too.');
  add(T3, 'Overview: key metrics cross-checked across platforms', v.sensitivity ? 'done' : multi ? 'todo' : 'na', 'Run the source sensitivity check in Validation.');
  add(T3, 'Overview: network results validated', v.stability ? 'done' : 'todo', 'Run the clustering stability check in Validation.');
  add(T3, 'Overview: keyword analyses checked for consistency', v.contradictions || v.threshold ? 'done' : 'todo', 'Run the contradiction list or the threshold check in Validation.');
  add(T3, 'Reproducibility: raw data shared where possible', has(n.dataAvailability) ? 'done' : 'todo', 'Say where the records and the BiblioVALOR project file can be found.');
  add(T3, 'Reproducibility: version of every tool', 'done', has(n.toolsUsed) ? '' : 'BiblioVALOR\'s version is stated; add any other tools you used.');
  if (['coword', 'thematic', 'evolution'].some((r) => visited.has(r))) {
    const T4 = 'Table 4 · Conceptual structure';
    add(T4, 'How were keywords standardised and redundancies removed?', ctx.cleaning?.mergedTerms ? 'done' : 'todo', 'Build a thesaurus on the Clean screen, or say why none was needed.');
    add(T4, 'Why this keyword type (author keywords or Keywords Plus)?', 'done', 'The type is stated; add the reason to the threshold note if it matters.');
    add(T4, 'How was the minimum occurrence threshold chosen?', has(n.thresholdReason) ? 'done' : 'todo', 'Explain the threshold (the K2K threshold check shows how clusters change).');
    add(T4, 'How were clusters labelled and interpreted?', has(n.clusterLabelling) ? 'done' : 'todo', 'Say how labels were chosen (for example the most frequent terms, read against the documents).');
    add(T4, 'How do central and peripheral terms, and links between clusters, shape the reading?', 'discuss', 'Discuss in the results, using the centrality columns.');
    if (visited.has('thematic')) add(T4, 'How are motor, niche, basic and emerging or declining themes interpreted, and why emerging rather than declining?', 'discuss', 'Discuss with the thematic evolution or yearly trends as evidence.');
    if (visited.has('evolution')) add(T4, 'Why these time slices, and do they match developments in the field?', has(n.timeSlices) ? 'done' : 'todo', 'Explain the period cuts below.');
  }
  if (['cocitation', 'coupling', 'historiograph'].some((r) => visited.has(r))) {
    const T5 = 'Table 5 · Intellectual structure';
    add(T5, 'How complete is citation coverage across sources and years?', ctx.coverage != null ? 'done' : 'todo', 'The share of documents with cited references is reported on the co-citation screen.');
    add(T5, 'How were clusters defined, validated and labelled?', has(n.clusterLabelling) ? 'done' : 'todo', 'Say how cluster labels were chosen; the method and settings are stated.');
    add(T5, 'Do key authors and papers agree with the performance analysis?', 'discuss', 'Compare in the results; Validation flags mismatches.');
    if (visited.has('historiograph')) add(T5, 'Turning points, and influential papers missing from the historiograph', 'discuss', 'Discuss in the results.');
  }
  if (['coauthorship', 'worldmap'].some((r) => visited.has(r))) {
    const T6 = 'Table 6 · Social structure';
    add(T6, 'How are central actors and links between clusters identified?', visited.has('coauthorship') ? 'done' : 'na', 'Centrality measures are stated.');
    add(T6, 'How diverse are the actors across affiliations and countries, and are isolated groups explained?', 'discuss', 'Discuss in the results.');
    add(T6, 'Regional, dominant and emerging collaborations, and their policy implications', 'discuss', 'Discuss in the results; the weighted impact analysis can support the policy reading.');
  }
  return items;
}
