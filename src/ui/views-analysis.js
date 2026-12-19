// Screens for analysis: performance, co-word network, co-authorship network.
import { h, card, table, pct, field, select, numberInput, exportButtons } from './dom.js';
import { store, records, memo, exportYear } from './state.js';
import { needData } from './views-data.js';
import { descriptives, annualProduction, authorTable, sourceTable, documentTable, countryTable, keywordTable, fairTopN } from '../core/performance.js';
import { lotka, bradford } from '../core/laws.js';
import { analyseNetwork } from '../core/network/analysis.js';
import { actorNetwork } from '../core/validation/position.js';
import { forceLayout } from '../core/network/layout.js';
import { clusterSummary } from '../core/network/analysis.js';
import { toGexf, toVosviewer } from '../core/export.js';
import { yearChart, hbar, clusterColor } from './charts.js';
import { networkView } from './netview.js';
import { CLUSTERING_METHODS } from '../core/network/leiden.js';

export function viewPerformance(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const ey = exportYear();
  const d = memo('desc', () => descriptives(recs, { exportYear: ey }));
  const ann = memo('annual', () => annualProduction(recs, { exportYear: ey }));
  const authors = memo('authors', () => authorTable(recs, { exportYear: ey }));
  const sources = memo('sources', () => sourceTable(recs));
  const docs = memo('docs', () => documentTable(recs, { exportYear: ey }));
  const countries = memo('countries', () => countryTable(recs));
  const kw = memo('kw', () => keywordTable(recs, 'authorKeywords'));
  const lo = memo('lotka', () => lotka(recs));
  const br = memo('bradford', () => bradford(recs));
  const topAuthors = fairTopN(authors, 'documents', 'tc', 10);
  const tied = topAuthors.filter((a) => a.tieExtended).length;
  const info = [
    ['Timespan', d.timespan], ['Documents', d.documents], ['Sources', d.sources], ['Authors', d.authors],
    ['Single-authored documents', d.singleAuthoredDocs], ['Co-authors per document', d.coAuthorsPerDoc],
    ['International co-authorship', `${d.internationalCoAuthorshipPct.toFixed(1)}%`],
    [`Annual growth rate (${d.growthYears})`, Number.isFinite(d.annualGrowthRate) ? `${d.annualGrowthRate.toFixed(2)}%` : 'not available'],
    ['Mean citations per document', d.meanCitationsPerDoc], ['Mean document age (years)', d.meanDocAge],
    ['Author keywords', d.authorKeywords], ['References', d.references],
  ].map(([k, v]) => ({ k, v }));
  return h('div', {},
    h('h2', {}, 'Performance analysis'),
    card('Main information', table(info, [{ key: 'k', label: 'Description' }, { key: 'v', label: 'Value', num: true }], { limit: 0, name: 'main-information' }),
      d.partialYear ? h('p', { class: 'muted small' }, `${d.partialYear} is incomplete (data exported in ${ey}), so the growth rate stops at ${d.growthYears.split('–')[1]}.`) : null),
    card('Documents and citations per year', h('div', { html: yearChart(ann.map((a) => ({ x: a.year, y: a.documents, y2: a.meanCitationsPerYear, partial: a.partial })), { yLabel: 'Documents', y2Label: 'Mean citations per year of age' }) }),
      h('p', { class: 'muted small' }, 'Grey columns are incomplete years. The line divides citations by the years since publication, so old and new papers can be compared.')),
    card('Authors',
      h('p', { class: 'muted' }, 'Ties at the cut-off are kept in, not dropped alphabetically', tied ? ` (${tied} extra authors shown).` : '.', ' Rank gap is production rank minus citation rank: positive means cited more than output suggests.'),
      table(authors, [
        { key: 'author', label: 'Author' }, { key: 'documents', label: 'Documents', num: true }, { key: 'fractional', label: 'Fractional', num: true },
        { key: 'tc', label: 'Global citations', num: true }, { key: 'lc', label: 'Local citations', num: true }, { key: 'h', label: 'h', num: true }, { key: 'g', label: 'g', num: true }, { key: 'm', label: 'm', num: true },
        { key: 'firstYear', label: 'First year', num: true }, { key: 'rankGap', label: 'Rank gap', num: true },
      ], { sortKey: 'documents', name: 'authors' }),
    ),
    card('Most cited documents',
      h('p', { class: 'muted' }, 'Global citations come from the database; local citations count citations from papers in this dataset. A large gap means influence outside the field.'),
      table(docs, [{ key: 'document', label: 'Document' }, { key: 'tc', label: 'Global', num: true }, { key: 'lc', label: 'Local', num: true }, { key: 'tcPerYear', label: 'Global per year', num: true }, { key: 'globalRank', label: 'Global rank', num: true }, { key: 'localRank', label: 'Local rank', num: true }], { sortKey: 'tc', name: 'documents' }),
    ),
    card('Sources', table(sources, [{ key: 'source', label: 'Source' }, { key: 'documents', label: 'Documents', num: true }, { key: 'tc', label: 'Citations', num: true }, { key: 'lc', label: 'Local citations', num: true }, { key: 'h', label: 'h', num: true }, { key: 'rankGap', label: 'Rank gap', num: true }], { sortKey: 'documents', name: 'sources' }),
      h('p', { class: 'muted small' }, `Bradford zones: ${br.zones.map((z) => `zone ${z.zone} has ${z.sources} sources and ${z.documents} documents`).join('; ')}.`)),
    card('Countries (by first author)', table(countries, [{ key: 'country', label: 'Country' }, { key: 'documents', label: 'Documents', num: true }, { key: 'scp', label: 'Single-country', num: true }, { key: 'mcp', label: 'Multi-country', num: true }, { key: 'mcpShare', label: 'MCP share', num: true, fmt: (v) => pct(v) }, { key: 'participations', label: 'Any author', num: true }, { key: 'tc', label: 'Citations', num: true }], { sortKey: 'documents', name: 'countries' })),
    card('Author keywords', h('div', { html: hbar(kw.slice(0, 15).map((k) => ({ label: k.keyword, value: k.occurrences }))) }), table(kw, [{ key: 'keyword', label: 'Keyword' }, { key: 'occurrences', label: 'Occurrences', num: true }], { name: 'keywords', limit: 10 })),
    card("Lotka's law (author productivity)",
      h('p', {}, Number.isFinite(lo.beta) ? `Fitted exponent ${lo.beta.toFixed(2)} (Lotka's classic value is 2), R² ${lo.r2.toFixed(2)}. Kolmogorov–Smirnov D = ${lo.ks.toFixed(3)} against a critical value of ${lo.critical.toFixed(3)} at the 0.01 level: the distribution ${lo.fits ? 'fits' : 'does not fit'} the law.` : 'Not enough variation in author output to fit the law.'),
      table(lo.rows, [{ key: 'n', label: 'Documents written', num: true }, { key: 'authors', label: 'Authors', num: true }, { key: 'observedShare', label: 'Observed share', num: true, fmt: (v) => pct(v, 1) }, { key: 'expectedShare', label: 'Expected share', num: true, fmt: (v) => pct(v, 1) }], { limit: 0, name: 'lotka' }),
    ),
  );
}

const FIELDS = [['authorKeywords', 'Author keywords'], ['indexKeywords', 'Index keywords (Keywords Plus)'], ['both', 'Both']];
const NORMS = [['association', 'Association strength'], ['cosine', 'Cosine'], ['jaccard', 'Jaccard'], ['inclusion', 'Inclusion'], ['none', 'None (raw counts)']];

export function viewCoword(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.coword;
  const res = memo('coword:' + JSON.stringify(s), () => analyseNetwork(recs, s));
  const labels = store.state.decisions.clusterLabels;
  const upd = (k, v) => {
    s[k] = v;
    store.save();
    go('coword');
  };
  const info = h('div', { class: 'nodeinfo muted' }, 'Click a node to see its numbers.');
  const view = res.nodes.length ? networkView(res.nodes, res.graph.adj, { key: 'coword', title: 'Co-occurrence network', clusters: res.clusters, clusterLabels: labels, sizeLabel: 'Occurrences', labelCount: 35, tip: (n) => `${n.label}\n${n.occurrences} occurrences, cluster ${n.cluster + 1}`, onSelect: (n) => {
    info.textContent = n ? `${n.label}: ${n.occurrences} occurrences, cluster ${n.cluster + 1}, degree ${n.degree}, betweenness ${n.betweenness.toFixed(3)}, PageRank ${n.pagerank.toFixed(3)}` : 'Click a node to see its numbers.';
  } }) : h('p', { class: 'warn' }, 'No terms meet the threshold. Lower the minimum occurrences.');
  const vos = () => toVosviewer(res);
  return h('div', {},
    h('h2', {}, 'Co-occurrence network'),
    card('Settings',
      h('div', { class: 'grid4' },
        field('Terms', select(FIELDS, s.field, (v) => upd('field', v))),
        field('Minimum occurrences', numberInput(s.minOcc, (v) => upd('minOcc', Math.max(1, v || 1)), { min: 1 })),
        field('Most frequent terms kept', numberInput(s.topN, (v) => upd('topN', Math.max(5, v || 80)), { min: 5 })),
        field('Link normalization', select(NORMS, s.normalization, (v) => upd('normalization', v))),
        field('Counting', select([['full', 'Full'], ['fractional', 'Fractional']], s.counting, (v) => upd('counting', v))),
        field('Clustering', select(CLUSTERING_METHODS, s.algorithm || 'leiden', (v) => upd('algorithm', v))),
        field('Resolution', numberInput(s.resolution, (v) => upd('resolution', v || 1), { step: 0.05, min: 0.05 })),
        field('Random seed', numberInput(s.seed, (v) => upd('seed', v ?? 1), { min: 0 })),
        field('Random starts', numberInput(s.starts || 10, (v) => upd('starts', Math.min(100, Math.max(1, v || 10))), { min: 1, max: 100 })),
      ),
      h('p', { class: 'muted small' }, `${res.nodes.length} terms, ${res.edges} links, ${res.clusters.length} clusters, ${res.qualityName} ${res.modularity.toFixed(3)} (best of ${s.starts || 10} random starts). The largest connected part holds ${pct(res.largestComponentShare)} of terms. Check that clusters hold under other settings in Validation.`),
      s.algorithm === 'vos' ? h('p', { class: 'muted small' }, 'VOSviewer clustering: links are normalised by VOSviewer\'s association strength (total link strength) and clustered with its quality function, whatever link normalization is chosen above, so results match VOSviewer at the same resolution.') : null,
    ),
    card('Map', view, info,
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'Export:'), h('span', {}, 'Gephi (GEXF) '), exportButtons('coword.gexf', () => toGexf(res), 'application/xml'), h('span', {}, ' VOSviewer map '), exportButtons('vosviewer-map.txt', () => vos().map), h('span', {}, ' VOSviewer network '), exportButtons('vosviewer-network.txt', () => vos().network))),
    card('Clusters',
      h('p', { class: 'muted' }, 'Labels start as the three most frequent terms. Rename a cluster here; the contradiction list warns when a label does not match its terms.'),
      h('div', { class: 'clusters' }, res.clusters.map((c) => h('div', { class: 'cluster' },
        h('i', { style: { background: clusterColor(c.cluster) } }),
        h('input', { type: 'text', value: labels[c.cluster] || '', placeholder: c.label, 'aria-label': `Label for cluster ${c.cluster + 1}`, onchange: (e) => { if (e.target.value.trim()) labels[c.cluster] = e.target.value.trim(); else delete labels[c.cluster]; store.save(); } }),
        h('span', { class: 'muted small' }, `${c.size} terms · ${c.topTerms.join(', ')}`),
      ))),
    ),
    card('Thematic map', h('p', {}, 'The thematic map of these clusters has its own screen. ', h('button', { class: 'btn small ghost', onclick: () => go('thematic') }, 'Open the thematic map'))),
    card('Terms', table(res.nodes.map((n) => ({ ...n, clusterNo: n.cluster + 1 })), [{ key: 'label', label: 'Term' }, { key: 'clusterNo', label: 'Cluster', num: true }, { key: 'occurrences', label: 'Occurrences', num: true }, { key: 'degree', label: 'Degree', num: true }, { key: 'strength', label: 'Link strength', num: true }, { key: 'betweenness', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }, { key: 'pagerank', label: 'PageRank', num: true, fmt: (v) => v.toFixed(4) }], { sortKey: 'occurrences', name: 'coword-terms' })),
  );
}

export function viewCoauthor(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.coauthor;
  const net = memo('coauthor:' + JSON.stringify(s), () => actorNetwork(recs, s));
  const upd = (k, v) => {
    s[k] = v;
    store.save();
    go('coauthor');
  };
  const { g, membership, cent, tc, ndocs } = net;
  const pos = memo('coauthorLayout:' + JSON.stringify(s), () => (g.labels.length ? forceLayout(g.raw, { membership, seed: s.seed }) : []));
  const clusters = clusterSummary(g, membership);
  const nodes = g.labels.map((label, i) => ({ label, x: pos[i][0], y: pos[i][1], cluster: membership[i], occurrences: ndocs[i], documents: ndocs[i], tc: tc[i], degree: cent.degree[i], betweenness: cent.betweenness[i], closeness: cent.closeness[i], eigenvector: cent.eigenvector[i], constraint: cent.constraint[i], clusterNo: membership[i] + 1 }));
  const levelName = { authors: 'authors', institutions: 'institutions', countries: 'countries' }[s.level];
  return h('div', {},
    h('h2', {}, 'Collaboration network'),
    card('Settings', h('div', { class: 'grid4' },
      field('Actors', select([['authors', 'Authors'], ['institutions', 'Institutions'], ['countries', 'Countries']], s.level, (v) => upd('level', v))),
      field('Minimum documents', numberInput(s.minDocs, (v) => upd('minDocs', Math.max(1, v || 1)), { min: 1 })),
      field('Most productive kept', numberInput(s.topN, (v) => upd('topN', Math.max(5, v || 150)), { min: 5 })),
      field('Resolution', numberInput(s.resolution, (v) => upd('resolution', v || 1), { step: 0.05 })),
    ), h('p', { class: 'muted small' }, `${g.labels.length} ${levelName}, ${clusters.length} groups. Node size shows documents. Network position and citations are compared in Validation.`)),
    card('Map', g.labels.length ? h('div', {}, networkView(nodes, g.raw, { key: `collaboration-${s.level}`, title: 'Collaboration network', clusters, sizeLabel: 'Documents', labelCount: 30, tip: (n) => `${n.label}\n${n.documents} documents, ${n.tc} citations` })) : h('p', { class: 'warn' }, 'No collaborations found at this threshold.')),
    card(`${levelName[0].toUpperCase()}${levelName.slice(1)}`, table(nodes, [{ key: 'label', label: 'Name' }, { key: 'clusterNo', label: 'Group', num: true }, { key: 'documents', label: 'Documents', num: true }, { key: 'tc', label: 'Citations', num: true }, { key: 'degree', label: 'Co-authors', num: true }, { key: 'betweenness', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }, { key: 'closeness', label: 'Closeness', num: true, fmt: (v) => v.toFixed(3) }, { key: 'constraint', label: 'Constraint', num: true, fmt: (v) => (Number.isFinite(v) ? v.toFixed(3) : '–') }], { sortKey: 'documents', name: `coauthorship-${levelName}` }),
      h('p', { class: 'muted small' }, "Constraint (Burt) is low when an actor's partners are not linked to each other, a sign of brokerage.")),
  );
}
