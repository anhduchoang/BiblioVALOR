// Screens for conceptual, intellectual and social structure beyond the co-word and co-authorship maps.
import { h, card, table, pct, field, select, numberInput, textInput, exportButtons } from './dom.js';
import { store, records, memo } from './state.js';
import { needData } from './views-data.js';
import { analyseNetwork } from '../core/network/analysis.js';
import { thematicEvolution, factorialAnalysis, suggestCuts } from '../core/conceptual.js';
import { coCitation, historiograph, bibliographicCoupling, COUPLING_UNITS } from '../core/intellectual.js';
import { countryCollaboration } from '../core/social.js';
import { toGexf } from '../core/export.js';
import { lookupWorkNames } from '../core/openalex.js';
import { citedNamesConfig } from './connections.js';
import { thematicMap, clusterColor, signedScatter, evolutionChart, historiographChart, scatter } from './charts.js';
import { networkView } from './netview.js';
import { CLUSTERING_METHODS } from '../core/network/leiden.js';
import { chartBox } from './draglabels.js';
import { worldMapSvg } from './worldmap.js';

const FIELDS = [['authorKeywords', 'Author keywords'], ['indexKeywords', 'Index keywords (Keywords Plus)'], ['both', 'Both']];

function setter(group, route, go) {
  return (k, v) => {
    store.state.settings[group][k] = v;
    store.save();
    go(route);
  };
}

export function viewThematicMap(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.coword;
  const res = memo('coword:' + JSON.stringify(s), () => analyseNetwork(recs, s));
  const labels = store.state.decisions.clusterLabels;
  return h('div', {},
    h('h2', {}, 'Thematic map'),
    h('p', { class: 'lede muted' }, 'Each circle is a cluster from the co-occurrence network, placed by how strongly it links to other clusters and how tightly its own terms link. Settings and cluster names come from the co-occurrence network screen.'),
    card('Map', chartBox(thematicMap(res.clusters, labels), 'thematic-map'),
      h('p', { class: 'muted small' }, "Centrality is the strength of a cluster's links to other clusters (Callon et al., 1991). Density is the strength of links inside it, per term. The lines are the medians. Quadrant names are conventions, not findings: a cluster near a line can move quadrant with a small change in settings."),
      h('p', {}, h('button', { class: 'btn small ghost', onclick: () => go('coword') }, 'Change settings or names')),
    ),
    card('Clusters', table(res.clusters.map((c) => ({ ...c, name: labels[c.cluster] || c.label, no: c.cluster + 1, quadrant: quadrant(c, res.clusters) })), [
      { key: 'no', label: 'Cluster', num: true }, { key: 'name', label: 'Name' }, { key: 'size', label: 'Terms', num: true }, { key: 'occurrences', label: 'Occurrences', num: true },
      { key: 'centrality', label: 'Centrality', num: true, fmt: (v) => v.toFixed(2) }, { key: 'density', label: 'Density', num: true, fmt: (v) => v.toFixed(2) }, { key: 'quadrant', label: 'Quadrant' },
    ], { sortKey: 'occurrences', name: 'thematic-map', limit: 0 })),
  );
}

function median(a) {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
}
function quadrant(c, all) {
  const mx = median(all.map((x) => x.centrality));
  const my = median(all.map((x) => x.density));
  return c.centrality >= mx ? (c.density >= my ? 'Motor themes' : 'Basic themes') : c.density >= my ? 'Niche themes' : 'Emerging or declining';
}

export function viewEvolution(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.evolution;
  const cw = store.state.settings.coword;
  if (!Array.isArray(s.cuts)) s.cuts = suggestCuts(recs, 3);
  const upd = setter('evolution', 'evolution', go);
  const evo = memo('evolution:' + JSON.stringify([s, cw.field, cw.normalization, cw.resolution]), () => thematicEvolution(recs, { ...cw, minOcc: s.minOcc, topN: s.topN }, { cuts: s.cuts, minInclusion: s.minInclusion }));
  const name = (c) => c.label;
  const linkRows = evo.links.map((l) => ({ from: l.from.replace('#', ' · cluster '), to: l.to.replace('#', ' · cluster '), inclusion: l.inclusion, weighted: l.weightedInclusion, shared: l.shared.join(', ') }));
  return h('div', {},
    h('h2', {}, 'Thematic evolution'),
    h('p', { class: 'lede muted' }, 'A co-occurrence map is built for each period, and clusters of neighbouring periods are joined when they share terms.'),
    card('Periods and settings',
      h('div', { class: 'grid4' },
        field('Cut years (start of each later period)', textInput(s.cuts.join(', '), (v) => upd('cuts', v.split(/[,;\s]+/).map(Number).filter(Number.isFinite))), 'For example 2018, 2022'),
        field('Minimum occurrences per period', numberInput(s.minOcc, (v) => upd('minOcc', Math.max(1, v || 1)), { min: 1 })),
        field('Most frequent terms kept', numberInput(s.topN, (v) => upd('topN', Math.max(5, v || 60)), { min: 5 })),
        field('Smallest link shown (inclusion)', numberInput(s.minInclusion, (v) => upd('minInclusion', Math.min(1, Math.max(0, v ?? 0.1))), { step: 0.05, min: 0, max: 1 })),
      ),
      h('p', { class: 'muted small' }, `Terms field, link normalization and resolution follow the co-occurrence network (${cw.field === 'authorKeywords' ? 'author keywords' : cw.field === 'indexKeywords' ? 'index keywords' : 'both fields'}). `, h('button', { class: 'btn small ghost', onclick: () => { s.cuts = suggestCuts(recs, 3); store.save(); go('evolution'); } }, 'Suggest three equal periods')),
      evo.periods.some((p) => p.documents < 30) ? h('p', { class: 'warn small' }, 'A period has fewer than 30 documents, so its clusters rest on few papers. Consider fewer periods.') : null,
    ),
    card('Evolution', evo.periods.length ? h('div', { html: evolutionChart(evo, name) }) : h('p', {}, 'No years found in the data.'),
      h('p', { class: 'muted small' }, 'Box height shows the occurrences of a cluster\'s terms. Bands join clusters that share terms; hover for the inclusion index, |A∩B| / min(|A|, |B|) (Cobo et al., 2011). Periods split by equal size are a convenience; periods set by events in the field are easier to interpret.')),
    card('Clusters by period', h('div', { class: 'grid3' }, evo.periods.map((p) => h('div', {},
      h('h4', {}, `${p.label} (${p.documents} documents)`),
      h('ul', { class: 'plain' }, p.clusters.map((c) => h('li', {}, h('i', { class: 'dot', style: { background: clusterColor(c.cluster) } }), ` ${c.label}`, c.isNew ? h('span', { class: 'flag check' }, 'new') : null, c.ends ? h('span', { class: 'flag weak' }, 'ends') : null))),
    )))),
    card('Links', table(linkRows, [{ key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'inclusion', label: 'Inclusion', num: true, fmt: (v) => v.toFixed(2) }, { key: 'weighted', label: 'Weighted inclusion', num: true, fmt: (v) => v.toFixed(2) }, { key: 'shared', label: 'Shared terms' }], { sortKey: 'inclusion', name: 'thematic-evolution-links' })),
  );
}

export function viewFactorial(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.factorial;
  const upd = setter('factorial', 'factorial', go);
  const fa = memo('factorial:' + JSON.stringify(s), () => factorialAnalysis(recs, s));
  if (!fa.terms.length) return h('div', {}, h('h2', {}, 'Factorial analysis'), card('', h('p', { class: 'warn' }, fa.note)), settingsCard());
  function settingsCard() {
    return card('Settings', h('div', { class: 'grid4' },
      field('Terms', select(FIELDS, s.field, (v) => upd('field', v))),
      field('Minimum occurrences', numberInput(s.minOcc, (v) => upd('minOcc', Math.max(2, v || 5)), { min: 2 })),
      field('Most frequent terms kept', numberInput(s.topN, (v) => upd('topN', Math.max(5, v || 40)), { min: 5 })),
      field('Number of clusters', numberInput(s.k, (v) => upd('k', Math.max(1, v || 3)), { min: 1, max: 12 })),
    ));
  }
  const pts = fa.terms.map((t) => ({ x: t.dim1, y: t.dim2, label: t.term, color: clusterColor(t.cluster), r: 3 + Math.sqrt(t.occurrences) / 1.5, tip: `${t.occurrences} occurrences, cluster ${t.cluster + 1}` }));
  return h('div', {},
    h('h2', {}, 'Factorial analysis'),
    h('p', { class: 'lede muted' }, 'Correspondence analysis of which documents use which terms, the approach bibliometrix calls multiple correspondence analysis. Terms used by the same documents sit close together; Ward clustering then groups them.'),
    settingsCard(),
    card('Conceptual structure map', chartBox(signedScatter(pts, { xLabel: `Dimension 1 (${pct(fa.inertia[0], 1)} of inertia)`, yLabel: `Dimension 2 (${pct(fa.inertia[1], 1)})` }), `factorial-${JSON.stringify(s)}`),
      h('p', { class: 'muted small' }, `${fa.terms.length} terms from ${fa.documents.length} documents that use at least two of them. ${fa.note}`)),
    card('Clusters', h('div', { class: 'clusters' }, fa.clusters.map((c) => h('div', { class: 'facl' },
      h('p', {}, h('i', { class: 'dot', style: { background: clusterColor(c.cluster) } }), h('strong', {}, ` Cluster ${c.cluster + 1}: `), c.terms.join(', ')),
      h('p', { class: 'muted small' }, `${c.documents} documents closest to this cluster. Most cited: `, c.topDocuments.slice(0, 3).map((d) => `${d.title} (${d.year}, ${d.tc} citations)`).join('; ') || 'none'),
    )))),
    card('Terms', table(fa.terms.map((t) => ({ ...t, no: t.cluster + 1 })), [{ key: 'term', label: 'Term' }, { key: 'no', label: 'Cluster', num: true }, { key: 'occurrences', label: 'Occurrences', num: true }, { key: 'dim1', label: 'Dimension 1', num: true, fmt: (v) => v.toFixed(3) }, { key: 'dim2', label: 'Dimension 2', num: true, fmt: (v) => v.toFixed(3) }], { sortKey: 'occurrences', name: 'factorial-terms' })),
  );
}

export function viewCocitation(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.cocitation;
  const upd = setter('cocitation', 'cocitation', go);
  const names = (store.state.refNames ||= {});
  const missing = store.state.refNamesMissing || [];
  const res = memo('cocitation:' + JSON.stringify(s) + ':' + Object.keys(names).length + ':' + missing.length, () => coCitation(recs, { ...s, names, missing }));
  const lookupCard = res.unresolvedShown ? namesCard(res, go) : null;
  const withRefs = recs.filter((r) => r.references.length).length;
  const info = h('div', { class: 'nodeinfo muted' }, 'Click a node to see its numbers.');
  return h('div', {},
    h('h2', {}, 'Co-citation network'),
    h('p', { class: 'lede muted' }, 'Two cited works are linked when the same document cites both. Clusters show the intellectual bases the field draws on (Small, 1973).'),
    card('Settings', h('div', { class: 'grid4' },
      field('Minimum citations', numberInput(s.minCitations, (v) => upd('minCitations', Math.max(1, v || 3)), { min: 1 })),
      field('Most cited works kept', numberInput(s.topN, (v) => upd('topN', Math.max(5, v || 60)), { min: 5 })),
      field('Clustering', select(CLUSTERING_METHODS, s.algorithm || 'leiden', (v) => upd('algorithm', v))),
      field('Resolution', numberInput(s.resolution, (v) => upd('resolution', v || 1), { step: 0.05, min: 0.05 })),
      field('Random seed', numberInput(s.seed, (v) => upd('seed', v ?? 1), { min: 0 })),
    ),
      h('p', { class: 'muted small' }, `${withRefs} of ${recs.length} documents have cited references. ${res.distinctReferences} distinct works after joining spellings that share a DOI or the same first author, year, volume and page. ${res.nodes.length} works shown, ${res.clusters.length} clusters.`),
      withRefs < recs.length * 0.8 ? h('p', { class: 'warn small' }, 'Many documents have no references. Exports without the cited references field cannot be used for co-citation; re-export with "Full record and cited references" (WoS) or "References" (Scopus).') : null),
    lookupCard,
    card('Map', res.nodes.length ? h('div', {}, networkView(res.nodes, res.graph.adj, { key: 'cocitation', title: 'Co-citation network', clusters: res.clusters, sizeLabel: 'Citations here', labelCount: 25, tip: (n) => `${n.label}\n${n.citations} citations${n.inDataset ? ' (also in this dataset)' : ''}`, onSelect: (n) => (info.textContent = n ? `${n.label}: cited by ${n.citations} documents, cluster ${n.cluster + 1}, betweenness ${n.betweenness.toFixed(3)}${n.doi ? `, DOI ${n.doi}` : ''}` : 'Click a node to see its numbers.') }), info,
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'Export for Gephi (GEXF):'), exportButtons('cocitation.gexf', () => toGexf({ ...res, nodes: res.nodes.map((n) => ({ ...n, occurrences: n.citations })) }), 'application/xml'))) : h('p', { class: 'warn' }, 'No cited works meet the threshold.')),
    card('Cited works', table(res.nodes.map((n) => ({ ...n, no: n.cluster + 1, local: n.inDataset ? 'yes' : '' })), [{ key: 'label', label: 'Cited work' }, { key: 'no', label: 'Cluster', num: true }, { key: 'citations', label: 'Citations here', num: true }, { key: 'local', label: 'In dataset' }, { key: 'doi', label: 'DOI' }, { key: 'betweenness', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }], { sortKey: 'citations', name: 'cocitation' })),
  );
}

// OpenAlex lists cited works by id. Those in the dataset get their names from their own record; the ids
// shown on the map are looked up on OpenAlex by themselves (unless the user turned that off in Settings),
// once each, and kept with the project. Ids OpenAlex does not return are remembered so they are not asked again.
let lookupRunning = '';
function namesCard(res, go) {
  const missing = new Set(store.state.refNamesMissing || []);
  const want = res.nodes.filter((n) => n.unresolved && !missing.has(n.openalex)).map((n) => n.openalex);
  const notFound = res.nodes.filter((n) => n.unresolved && missing.has(n.openalex)).length;
  if (!want.length && !notFound) return null;
  const conn = citedNamesConfig();
  const status = h('p', { class: 'muted small', role: 'status' });
  const run = async (ids, btn) => {
    const key = ids.join('|');
    if (lookupRunning === key) return;
    lookupRunning = key;
    if (btn) btn.disabled = true;
    status.textContent = `Looking up the names of ${ids.length} cited works on OpenAlex…`;
    try {
      const got = await lookupWorkNames(ids, conn || {}, (u, i) => fetch(u, i), { onProgress: (a, b) => (status.textContent = `Looking up names on OpenAlex: ${a} of ${b}…`) });
      Object.assign((store.state.refNames ||= {}), got);
      store.state.refNamesMissing = [...new Set([...(store.state.refNamesMissing || []), ...ids.filter((id) => !got[id])])];
      store.save();
      if (location.hash.slice(1).startsWith('cocitation')) go('cocitation');
    } catch (err) {
      status.textContent = `The names could not be looked up (${err.message}). The works keep their OpenAlex ids; try again when you are online.`;
      if (btn) btn.disabled = false;
    } finally {
      lookupRunning = '';
    }
  };
  if (want.length && conn) {
    setTimeout(() => run(want), 0);
    return card('Names of cited works',
      h('p', { class: 'muted' }, `${want.length} of the works on the map are listed only by OpenAlex id. Their authors and years are being looked up on OpenAlex; only the ids are sent. You can turn this off in Settings.`),
      status);
  }
  if (want.length) {
    const btn = h('button', { class: 'btn small primary', onclick: () => run(want, btn) }, 'Look up names now');
    return card('Names of cited works',
      h('p', {}, `${want.length} of the works on the map are listed only by OpenAlex id, because looking up names is turned off in Settings. They are labelled "OpenAlex W…".`),
      h('div', { class: 'row' }, btn, h('button', { class: 'btn small ghost', onclick: () => go('settings') }, 'Settings')), status);
  }
  return card('Names of cited works', h('p', { class: 'muted small' }, `${notFound} of the works on the map were not found on OpenAlex, so they keep their id and are marked "not found".`));
}

export function viewHistoriograph(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.historiograph;
  const upd = setter('historiograph', 'historiograph', go);
  const hg = memo('historiograph:' + JSON.stringify(s), () => historiograph(recs, s));
  return h('div', {},
    h('h2', {}, 'Historiograph'),
    h('p', { class: 'lede muted' }, 'The most locally cited documents and the citations among them, laid out by year (Garfield, 2004). Arrows run from the citing to the cited document.'),
    card('Settings', h('div', { class: 'grid4' }, field('Documents shown', numberInput(s.topN, (v) => upd('topN', Math.max(5, Math.min(80, v || 30))), { min: 5, max: 80 }))),
      h('p', { class: 'muted small' }, `${hg.totalWithLocalCitations} documents are cited by at least one other document in the dataset; the ${hg.nodes.length} most cited are shown, with ${hg.edges.length} links among them. Local citations depend on how well references were matched (see Clean).`)),
    card('Map', hg.nodes.length ? h('div', { html: historiographChart(hg) }) : h('p', { class: 'warn' }, 'No local citations found. The export may lack cited references, or no document cites another in the set.')),
    card('Documents', table(hg.nodes.map((n) => ({ ...n, no: n.cluster + 1 })), [{ key: 'label', label: 'Label' }, { key: 'title', label: 'Title' }, { key: 'year', label: 'Year', num: true }, { key: 'lc', label: 'Local citations', num: true }, { key: 'tc', label: 'Global citations', num: true }, { key: 'citesOut', label: 'Cites (shown)', num: true }, { key: 'no', label: 'Group', num: true }, { key: 'doi', label: 'DOI' }], { sortKey: 'lc', name: 'historiograph' })),
  );
}

export function viewWorldMap(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.worldmap;
  const upd = setter('worldmap', 'worldmap', go);
  const col = memo('countrycollab:' + JSON.stringify(s), () => countryCollaboration(recs, s));
  const { svg, missing } = worldMapSvg(col, { maxLinks: s.maxLinks });
  return h('div', {},
    h('h2', {}, "Countries' collaboration world map"),
    h('p', { class: 'lede muted' }, 'Countries are shaded by the documents with at least one author there. Lines join countries whose authors wrote documents together; thicker lines mean more shared documents.'),
    card('Settings', h('div', { class: 'grid4' },
      field('Fewest shared documents for a line', numberInput(s.minPair, (v) => upd('minPair', Math.max(1, v || 1)), { min: 1 })),
      field('Most lines drawn', numberInput(s.maxLinks, (v) => upd('maxLinks', Math.max(1, v || 40)), { min: 1 })),
    ), h('p', { class: 'muted small' }, `${col.withCountry} of ${recs.length} documents have a recognised country; ${col.multiCountryDocuments} involve more than one country. Countries come from affiliations, so they show where authors work, not where studies took place.`)),
    card('Map', h('div', { html: svg }),
      missing.length ? h('p', { class: 'muted small' }, `Not on the map: ${missing.join(', ')}.`) : null,
      h('p', { class: 'muted small' }, 'Outlines: Natural Earth 1:110m (public domain) via world-atlas (ISC licence).')),
    card('Countries', table(col.countries, [{ key: 'country', label: 'Country' }, { key: 'documents', label: 'Documents', num: true }, { key: 'partners', label: 'Partner countries', num: true }, { key: 'collaborations', label: 'Shared documents', num: true }], { sortKey: 'documents', name: 'countries-collaboration' })),
    card('Collaborations', table(col.links, [{ key: 'a', label: 'Country' }, { key: 'b', label: 'Country' }, { key: 'documents', label: 'Shared documents', num: true }], { sortKey: 'documents', name: 'country-pairs' })),
  );
}

export function viewCoupling(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const s = store.state.settings.coupling;
  const upd = setter('coupling', 'coupling', go);
  const res = memo('coupling:' + JSON.stringify(s), () => bibliographicCoupling(recs, s));
  const unitName = { documents: 'documents', authors: 'authors', sources: 'sources' }[s.unit];
  const withRefs = recs.filter((r) => r.references.length).length;
  const info = h('div', { class: 'nodeinfo muted' }, 'Click a node to see its numbers.');
  const describe = (n) => `${n.label}${n.title ? ` (${n.title})` : ''}: ${n.references} cited works, coupled with ${n.partners} ${unitName} (total strength ${n.coupling}), ${n.tc} citations, cluster ${n.cluster + 1}`;
  // Cluster map: how strongly each cluster is coupled to the others (x) and how cited its units are (y).
  const cmap = res.clusters.map((c) => {
    const ns = res.nodes.filter((n) => n.cluster === c.cluster);
    const ext = ns.reduce((t, n) => t + [...res.graph.raw[n.id]].filter(([j]) => res.nodes[j].cluster !== c.cluster).reduce((a, [, w]) => a + w, 0), 0);
    return { cluster: c.cluster, label: c.label, size: ns.length, centrality: ns.length ? ext / ns.length : 0, impact: ns.length ? ns.reduce((t, n) => t + n.tc, 0) / ns.length : 0 };
  });
  const med = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : 0; };
  return h('div', {},
    h('h2', {}, 'Bibliographic coupling'),
    h('p', { class: 'lede muted' }, 'Two citing units are coupled when they cite the same works (Kessler, 1963). Where co-citation shows the bases a field draws on, coupling groups the current work by what it builds on, so clusters read as research fronts.'),
    card('Settings', h('div', { class: 'grid4' },
      field('Units', select(COUPLING_UNITS, s.unit, (v) => upd('unit', v))),
      field('Most cited units kept', numberInput(s.topN, (v) => upd('topN', Math.max(5, v || 60)), { min: 5 })),
      field('Minimum shared cited works', numberInput(s.minShared, (v) => upd('minShared', Math.max(1, v || 1)), { min: 1 })),
      field('Link normalization', select([['salton', 'Salton (cosine)'], ['association', 'Association strength'], ['none', 'None (shared works)']], s.normalization, (v) => upd('normalization', v))),
      field('Clustering', select(CLUSTERING_METHODS, s.algorithm || 'leiden', (v) => upd('algorithm', v))),
      field('Resolution', numberInput(s.resolution, (v) => upd('resolution', v || 1), { step: 0.05, min: 0.05 })),
      field('Random seed', numberInput(s.seed, (v) => upd('seed', v ?? 1), { min: 0 })),
    ),
      h('p', { class: 'muted small' }, `${withRefs} of ${recs.length} documents have cited references. ${res.nodes.length} ${unitName} shown, ${res.edges} links, ${res.clusters.length} clusters, ${s.algorithm === 'vos' ? 'VOS quality' : 'modularity'} ${res.modularity.toFixed(3)}.${res.isolated ? ` ${res.isolated} of the most cited ${unitName} share no cited work with the others and are left out.` : ''} Node size shows citations; clusters are named by the keywords their documents use more than the rest of the map.`),
      withRefs < recs.length * 0.8 ? h('p', { class: 'warn small' }, 'Many documents have no references. Coupling needs the cited references field; re-export with "Full record and cited references" (WoS) or "References" (Scopus).') : null),
    card('Map', res.nodes.length ? h('div', {}, networkView(res.nodes, res.graph.adj, { key: `coupling-${s.unit}`, title: 'Bibliographic coupling network', clusters: res.clusters, sizeLabel: 'Citations', labelCount: 30, tip: (n) => `${n.label}${n.title ? `\n${n.title}` : ''}\n${n.references} cited works, ${n.tc} citations`, onSelect: (n) => (info.textContent = n ? describe(n) : 'Click a node to see its numbers.') }), info,
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'Export for Gephi (GEXF):'), exportButtons(`coupling-${s.unit}.gexf`, () => toGexf(res), 'application/xml'))) : h('p', { class: 'warn' }, 'No coupling links at these settings. Keep more units or lower the minimum shared cited works.')),
    res.clusters.length > 1 ? card('Cluster map',
      h('p', { class: 'muted' }, 'Each circle is a cluster. Further right: more coupled to the other clusters. Higher: its units are cited more on average. Dashed lines are the medians.'),
      chartBox(scatter(cmap.map((c) => ({ x: c.centrality, y: c.impact, label: `${c.cluster + 1}. ${c.label}`, color: clusterColor(c.cluster), r: 6 + Math.sqrt(c.size) * 2, highlight: true, tip: `${c.size} ${unitName}, mean citations ${c.impact.toFixed(1)}` })), { xLabel: 'Coupling with other clusters (per unit)', yLabel: 'Mean citations per unit', quadrants: { x: med(cmap.map((c) => c.centrality)), y: med(cmap.map((c) => c.impact)) }, labelTop: 0 }), `coupling-map-${JSON.stringify(s)}`)) : null,
    card('Clusters', table(res.clusters.map((c) => ({ no: c.cluster + 1, size: c.size, docs: c.documents, kw: c.keywords.join(', '), top: c.members.slice(0, 3).join('; ') })), [{ key: 'no', label: 'Cluster', num: true }, { key: 'size', label: `${unitName[0].toUpperCase()}${unitName.slice(1)}`, num: true }, { key: 'docs', label: 'Documents', num: true }, { key: 'kw', label: 'Distinctive keywords' }, { key: 'top', label: 'Most cited' }], { limit: 0, name: `coupling-clusters-${s.unit}` })),
    card(`${unitName[0].toUpperCase()}${unitName.slice(1)}`, table(res.nodes.map((n) => ({ ...n, no: n.cluster + 1 })), [{ key: 'label', label: s.unit === 'documents' ? 'Document' : 'Name' }, ...(s.unit === 'documents' ? [{ key: 'title', label: 'Title' }] : [{ key: 'documents', label: 'Documents', num: true }]), { key: 'no', label: 'Cluster', num: true }, { key: 'references', label: 'Cited works', num: true }, { key: 'partners', label: 'Coupled with', num: true }, { key: 'coupling', label: 'Coupling strength', num: true }, { key: 'tc', label: 'Citations', num: true }, { key: 'betweenness', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }], { sortKey: 'coupling', name: `coupling-${s.unit}` })),
  );
}
