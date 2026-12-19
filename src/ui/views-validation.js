// Validation, report and about screens.
import { h, card, table, pct, field, numberInput, exportButtons, flagBadge } from './dom.js';
import { store, records, memo, exportYear, merged, screened } from './state.js';
import { needData } from './views-data.js';
import { actorNetwork, positionVsCitations, bridgeActors } from '../core/validation/position.js';
import { risingAuthors } from '../core/validation/rising.js';
import { clusteringStability } from '../core/validation/stability.js';
import { sourceSensitivity, thresholdSensitivity } from '../core/validation/sensitivity.js';
import { contradictionList } from '../core/validation/contradictions.js';
import { analyseNetwork } from '../core/network/analysis.js';
import { descriptives } from '../core/performance.js';
import { prismaCounts, prismaSvg } from '../core/screen.js';
import { reportHtml } from '../core/report.js';
import { methodsCard, methodsContext } from './methods-ui.js';
import { buildMethods } from '../core/methods.js';
import { toProject, toSettings, tableCsv } from '../core/export.js';
import { scatter } from './charts.js';

const CHECKS = [
  ['position', 'Network position and citations'],
  ['bridges', 'Bridge authors'],
  ['rising', 'Rising authors'],
  ['stability', 'Clustering stability'],
  ['sensitivity', 'Source and threshold sensitivity'],
  ['contradictions', 'Contradiction list'],
];

function coauthorNet(recs) {
  const s = store.state.settings.coauthor;
  return memo('coauthor:' + JSON.stringify(s), () => actorNetwork(recs, s));
}

export function runCheck(key) {
  const recs = records();
  const R = store.results;
  const ey = exportYear();
  const cw = store.state.settings.coword;
  const ca = store.state.settings.coauthor;
  if (key === 'position') R.position = positionVsCitations(recs, { net: coauthorNet(recs), level: ca.level });
  if (key === 'bridges') R.bridges = bridgeActors(recs, { net: coauthorNet(recs) });
  if (key === 'rising') R.rising = risingAuthors(recs, { exportYear: ey, ...store.state.settings.rising });
  if (key === 'stability') R.stability = clusteringStability(recs, cw, store.state.settings.stability);
  if (key === 'sensitivity') {
    R.sensitivity = sourceSensitivity(recs, { keywordField: cw.field === 'both' ? 'both' : cw.field });
    R.threshold = thresholdSensitivity(recs, cw);
  }
  if (key === 'contradictions') {
    const net = memo('coword:' + JSON.stringify(cw), () => analyseNetwork(recs, cw));
    const top = Object.fromEntries(net.clusters.map((c) => [c.cluster, c.topTerms]));
    R.contradictions = contradictionList({ records: recs, exportYear: ey, position: R.position, stability: R.stability, sensitivity: R.sensitivity, clusterLabels: store.state.decisions.clusterLabels, clusterTopTerms: top });
  }
}

export function viewValidation(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const R = store.results;
  const runAll = async (btn) => {
    btn.disabled = true;
    for (const [k, label] of CHECKS) {
      btn.textContent = `Running: ${label}…`;
      await new Promise((r) => setTimeout(r, 20));
      runCheck(k);
    }
    go('validation');
  };
  const runOne = async (k, btn) => {
    btn.disabled = true;
    btn.textContent = 'Running…';
    await new Promise((r) => setTimeout(r, 20));
    runCheck(k);
    if (k !== 'contradictions' && R.contradictions) runCheck('contradictions');
    go('validation');
  };
  const runBtn = (k) => h('button', { class: 'btn small', onclick: (e) => runOne(k, e.currentTarget) }, R[k] ? 'Run again' : 'Run');
  const summaryRows = [
    ['position', R.position], ['bridges', R.bridges], ['rising', R.rising], ['stability', R.stability], ['sensitivity', R.sensitivity], ['threshold', R.threshold],
  ];
  const names = { position: 'Network position and citations', bridges: 'Bridge authors', rising: 'Rising authors', stability: 'Clustering stability', sensitivity: 'Source sensitivity', threshold: 'Threshold sensitivity' };
  return h('div', {},
    h('h2', {}, 'Validation'),
    h('p', { class: 'lede' }, 'These checks ask whether a finding would survive a different database, setting or random start, and where indicators disagree. Holds means the result is robust; Check means report it with care; Weak means do not rely on it alone.'),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: (e) => runAll(e.currentTarget) }, 'Run all checks'), h('span', { class: 'muted small' }, 'Uses the co-word and co-authorship settings from those screens.')),
    Object.keys(R).length ? card('Summary', h('table', { class: 'summary' }, h('tbody', {}, summaryRows.filter((x) => x[1]).map(([k, v]) => h('tr', {}, h('th', {}, names[k]), h('td', {}, flagBadge(v.flag)), h('td', {}, v.summary)))))) : null,
    sectionPosition(R, runBtn),
    sectionBridges(R, runBtn),
    sectionRising(R, runBtn, go),
    sectionStability(R, runBtn, go),
    sectionSensitivity(R, runBtn),
    sectionContradictions(R, runBtn),
  );
}

function head(title, flag, btn) {
  return h('div', { class: 'checkhead' }, h('h3', {}, title), flag ? flagBadge(flag) : null, btn);
}

const GROUP_COLOR = { core: '#0b4f8a', 'isolated star': '#ae0625', 'hidden connector': '#d97706', peripheral: '#9aa1ad', middle: '#c9cdd4' };

function sectionPosition(R, runBtn) {
  const p = R.position;
  return h('section', { class: 'card' }, head('Network position and citations', p?.flag, runBtn('position')),
    h('p', { class: 'muted' }, 'Are the most cited actors also the most central in the collaboration network? Isolated stars are cited but work alone; hidden connectors link groups but are rarely cited.'),
    p ? [
      h('p', {}, p.summary),
      table(p.correlations, [{ key: 'measure', label: 'Centrality' }, { key: 'withGlobal', label: 'Spearman with global citations', num: true }, { key: 'withLocal', label: 'Spearman with local citations', num: true }], { limit: 0, name: 'position-correlations' }),
      h('div', { html: scatter(p.rows.map((r) => ({ x: r.betweenness, y: r.tc, label: r.actor, color: GROUP_COLOR[r.group], highlight: r.group === 'isolated star' || r.group === 'hidden connector' || r.group === 'core', tip: `${r.group}; betweenness ${r.betweenness.toFixed(3)}, ${r.tc} citations` })), { xLabel: 'Betweenness', yLabel: 'Global citations', logY: true, quadrants: { x: p.cuts.centralityHigh, y: p.cuts.citationsHigh }, labelTop: 0 }) }),
      h('div', { class: 'legend' }, Object.entries(GROUP_COLOR).map(([g, c]) => h('span', { class: 'leg' }, h('i', { style: { background: c } }), `${g} (${p.groupCounts[g] || 0})`))),
      table(p.rows, [{ key: 'actor', label: 'Actor' }, { key: 'group', label: 'Group' }, { key: 'documents', label: 'Documents', num: true }, { key: 'tc', label: 'Citations', num: true }, { key: 'degree', label: 'Degree', num: true }, { key: 'betweenness', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }, { key: 'eigenvector', label: 'Eigenvector', num: true, fmt: (v) => v.toFixed(3) }, { key: 'constraint', label: 'Constraint', num: true, fmt: (v) => (Number.isFinite(v) ? v.toFixed(3) : '–') }], { sortKey: 'betweenness', name: 'network-position' }),
    ] : null,
  );
}

function sectionBridges(R, runBtn) {
  const b = R.bridges;
  return h('section', { class: 'card' }, head('Bridge authors', b?.flag, runBtn('bridges')),
    h('p', { class: 'muted' }, 'Actors whose collaborations join different groups. Roles follow Gould and Fernandez: a liaison links two groups it does not belong to; a gatekeeper or representative links its own group to another.'),
    b ? [h('p', {}, b.summary), table(b.bridges.map((x) => ({ ...x, joinsText: x.joins.join(' · ') })), [{ key: 'actor', label: 'Actor' }, { key: 'betweenness', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }, { key: 'clustersTouched', label: 'Groups linked', num: true }, { key: 'crossShare', label: 'Ties outside own group', num: true, fmt: (v) => pct(v) }, { key: 'effectiveSize', label: 'Effective size', num: true }, { key: 'mainRole', label: 'Main brokerage role' }, { key: 'tc', label: 'Citations', num: true }, { key: 'joinsText', label: 'Groups' }], { limit: 15, name: 'bridge-authors' })] : null,
  );
}

function sectionRising(R, runBtn, go) {
  const r = R.rising;
  const s = store.state.settings.rising;
  return h('section', { class: 'card' }, head('Rising authors', r?.flag, runBtn('rising')),
    h('p', { class: 'muted' }, 'Authors whose network position and citations per year grew most between the last two time slices. Each row shows the evidence per slice.'),
    h('div', { class: 'grid4' }, field('Time slices', numberInput(s.slices, (v) => { s.slices = Math.max(2, v || 3); store.save(); }, { min: 2, max: 8 })), field('Minimum documents', numberInput(s.minDocs, (v) => { s.minDocs = Math.max(1, v || 1); store.save(); }, { min: 1 }))),
    r ? [h('p', {}, r.summary), h('p', { class: 'muted small' }, 'Slices: ', r.slices.map((x) => `${x.from}–${x.to} (${x.documents} documents)`).join(', ')),
      table(r.rows.map((x) => ({ ...x, trail: x.evidence.map((e) => `${e.slice}: ${e.docs} docs, degree ${e.degree}, ${e.citationsPerYear.toFixed(1)} cites/yr`).join(' → ') })), [{ key: 'author', label: 'Author' }, { key: 'score', label: 'Score', num: true }, { key: 'entrant', label: 'New in last slice', fmt: (v) => (v ? 'yes' : '') }, { key: 'firstYear', label: 'First year', num: true }, { key: 'trail', label: 'Evidence by slice' }], { limit: 15, name: 'rising-authors' })] : null,
  );
}

function sectionStability(R, runBtn, go) {
  const st = R.stability;
  const s = store.state.settings.stability;
  return h('section', { class: 'card' }, head('Clustering stability', st?.flag, runBtn('stability')),
    h('p', { class: 'muted' }, 'The co-word clustering is rerun with other random seeds, resolutions, link normalizations, thresholds and bootstrap samples of documents. Agreement with your clustering is measured with the adjusted Rand index (1 means identical).'),
    h('div', { class: 'grid4' }, field('Random seeds', numberInput(s.seeds, (v) => { s.seeds = Math.max(2, v || 10); store.save(); }, { min: 2 })), field('Bootstrap samples', numberInput(s.bootstraps, (v) => { s.bootstraps = Math.max(0, v ?? 20); store.save(); }, { min: 0 }))),
    st ? [
      h('p', {}, st.summary),
      h('p', {}, h('strong', {}, 'Suggested resolution: '), st.recommendation.reason, ' ', st.recommendation.resolution !== store.state.settings.coword.resolution ? h('button', { class: 'btn small', onclick: () => { store.state.settings.coword.resolution = st.recommendation.resolution; store.save(); go('coword'); } }, `Use ${st.recommendation.resolution}`) : null),
      table(st.familySummary, [{ key: 'family', label: 'What changed' }, { key: 'runs', label: 'Runs', num: true }, { key: 'meanAri', label: 'Mean ARI', num: true }, { key: 'minAri', label: 'Lowest ARI', num: true }, { key: 'meanNmi', label: 'Mean NMI', num: true }], { limit: 0, name: 'stability-summary' }),
      table(st.clusters.map((c) => ({ ...c, label: store.state.decisions.clusterLabels[c.cluster] || `Cluster ${c.cluster + 1}`, core: c.stableCore.join(', ') })), [{ key: 'label', label: 'Cluster' }, { key: 'size', label: 'Terms', num: true }, { key: 'meanStability', label: 'Terms staying together', num: true, fmt: (v) => pct(v) }, { key: 'unstable', label: 'Unstable', fmt: (v) => (v ? 'yes' : '') }, { key: 'core', label: 'Stable core (in 80% or more of runs)' }], { limit: 0, name: 'cluster-stability', rowClass: (c) => (c.unstable ? 'hl' : '') }),
      table(st.nodeStability.map((n) => ({ ...n, clusterNo: n.cluster + 1 })), [{ key: 'node', label: 'Term' }, { key: 'clusterNo', label: 'Cluster', num: true }, { key: 'stability', label: 'Stays in its cluster', num: true, fmt: (v) => pct(v) }], { sortKey: 'stability', sortDir: 1, limit: 10, name: 'term-stability', caption: 'Least stable terms first' }),
    ] : null,
  );
}

function sectionSensitivity(R, runBtn) {
  const s = R.sensitivity;
  const t = R.threshold;
  const fmtRes = (res) => `${Number.isFinite(res.tau) ? res.tau.toFixed(2) : '–'} (${res.overlap10}/10)`;
  return h('section', { class: 'card' }, head('Source and threshold sensitivity', s?.flag, runBtn('sensitivity')),
    h('p', { class: 'muted' }, "Rankings computed from each database alone are compared with the merged data (Kendall's tau on the union of the top 20; the number in brackets is how many of the top 10 are shared)."),
    s ? [h('p', {}, s.summary), s.rows.length ? table(s.rows.map((r) => ({ ...r, a: fmtRes(r.authorsByDocuments), c: fmtRes(r.authorsByCitations), k: fmtRes(r.keywords) })), [{ key: 'database', label: 'Database' }, { key: 'records', label: 'Records', num: true }, { key: 'shareOfMerged', label: 'Share of merged', num: true, fmt: (v) => pct(v) }, { key: 'a', label: 'Authors by documents' }, { key: 'c', label: 'Authors by citations' }, { key: 'k', label: 'Keywords' }], { limit: 0, name: 'source-sensitivity' }) : null] : null,
    t ? [h('p', {}, h('strong', {}, 'Occurrence threshold: '), t.summary), table(t.rows, [{ key: 'minOcc', label: 'Min occurrences', num: true }, { key: 'nodes', label: 'Terms', num: true }, { key: 'commonNodes', label: 'Shared with yours', num: true }, { key: 'tau', label: "Kendall's tau", num: true }], { limit: 0, name: 'threshold-sensitivity' })] : null,
  );
}

function sectionContradictions(R, runBtn) {
  const c = R.contradictions;
  const notes = store.state.decisions.notes;
  return h('section', { class: 'card' }, head('Contradiction list', null, runBtn('contradictions')),
    h('p', { class: 'muted' }, 'Places where two indicators point different ways. Write a short explanation for each before reporting the finding; your notes go into the report. Run the other checks first for a fuller list.'),
    c ? [h('p', {}, c.summary), c.skipped.length ? h('ul', { class: 'muted small' }, c.skipped.map((s) => h('li', {}, s))) : null,
      h('div', { class: 'contra' }, c.items.map((it) => {
        const key = `${it.kind}|${it.subject}`;
        return h('div', { class: `citem sev${it.severity}` },
          h('div', { class: 'ckind' }, it.kind),
          h('div', { class: 'csubj' }, it.subject),
          h('div', {}, it.evidence),
          h('div', { class: 'cprompt' }, it.prompt),
          h('textarea', { rows: 2, placeholder: 'Your explanation', 'aria-label': `Explanation for ${it.subject}`, onchange: (e) => { notes[key] = e.target.value; store.save(); } }, notes[key] || ''),
        );
      }))] : null,
  );
}

function reportContext() {
  const recs = records();
  const ey = exportYear();
  const R = store.results;
  const cw = store.state.settings.coword;
  const network = memo('coword:' + JSON.stringify(cw), () => analyseNetwork(recs, cw));
  const files = store.state.files.map((f) => ({ db: f.db, count: f.records.length, exportDate: f.exportDate || store.state.project.exportDate, searchString: f.searchString }));
  const sc = screened();
  const searchCounts = {};
  for (const f of store.state.files) if (f.searchCount != null) searchCounts[f.db] = (searchCounts[f.db] || 0) + f.searchCount;
  const prisma = prismaCounts({ files: files.map((f) => ({ db: f.db, count: f.count })), merge: merged().report, steps: sc.steps, included: recs.length, searchCounts });
  const th = store.state.decisions.thesaurus;
  const notes = store.state.decisions.notes;
  const contradictions = R.contradictions ? { ...R.contradictions, items: R.contradictions.items.map((i) => ({ ...i, note: notes[`${i.kind}|${i.subject}`] || '' })) } : null;
  return {
    project: store.state.project,
    files,
    merge: merged().report,
    cleaning: { mergedTerms: Object.keys(th.keywords).length, removed: th.removeKeywords.length, authorMerges: Object.keys(th.authors).length },
    filters: sc.steps,
    network,
    clusterLabels: store.state.decisions.clusterLabels,
    descriptives: descriptives(recs, { exportYear: ey }),
    prisma,
    prismaSvg: prismaSvg(prisma),
    validation: { position: R.position, bridges: R.bridges, rising: R.rising, stability: R.stability, sensitivity: R.sensitivity, threshold: R.threshold },
    contradictions,
  };
}

export function viewReport(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const ctx = reportContext();
  const ran = Object.keys(store.results).length;
  const recCsv = () => tableCsv(recs.map((r) => ({ ...r, sources: r.sources.join('; ') })), ['title', 'authors', 'year', 'source', 'doi', 'tc', 'lc', 'authorKeywords', 'indexKeywords', 'countries', 'docType', 'sources']);
  return h('div', {},
    h('h2', {}, 'Report and export'),
    !ran ? h('p', { class: 'warn' }, 'No validation checks have run yet, so the report will have no validation section. ', h('button', { class: 'btn small', onclick: () => go('validation') }, 'Go to Validation')) : null,
    methodsCard(ctx),
    card('Full report (HTML)', h('p', { class: 'muted' }, 'Methods, PRISMA diagram, main information, validation results, clusters and the contradiction list with your explanations.'), exportButtons('bibliovalor-report.html', () => reportHtml({ ...ctx, methodsBuilt: buildMethods(methodsContext(ctx)) }), 'text/html')),
    card('Data',
      h('div', { class: 'row' }, h('span', {}, 'Merged and cleaned records (CSV) '), exportButtons('records.csv', recCsv, 'text/csv')),
      h('div', { class: 'row' }, h('span', {}, 'Project file, to reopen later (JSON) '), exportButtons('bibliovalor-project.json', () => toProject(store.state), 'application/json')),
      h('div', { class: 'row' }, h('span', {}, 'Settings only, so others can repeat the analysis (JSON) '), exportButtons('bibliovalor-settings.json', () => toSettings(store.state), 'application/json')),
      h('p', { class: 'muted small' }, 'Tables on each screen have their own Copy and Download buttons. Network files for Gephi and VOSviewer are on the Co-word network screen.'),
    ),
  );
}
