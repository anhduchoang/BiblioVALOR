// Export formats: CSV tables, GEXF (Gephi), VOSviewer map and network files, project files.
import { toCsv } from './csv.js';
import { edgeList } from './network/graph.js';

export const PROJECT_VERSION = 2;

/**
 * Writes table rows as CSV text, with the given columns as the header row; values are quoted where needed.
 * @param {*} rows
 * @param {*} columns
 */
export function tableCsv(rows, columns) {
  return toCsv(rows, columns);
}

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** GEXF 1.3 with node size, cluster and position, readable by Gephi. result = analyseNetwork output. */
export function toGexf(result, { title = 'BiblioVALOR network' } = {}) {
  const { nodes } = result;
  const edges = edgeList(result.graph, 'raw');
  const out = [];
  out.push('<?xml version="1.0" encoding="UTF-8"?>');
  out.push('<gexf xmlns="http://gexf.net/1.3" xmlns:viz="http://gexf.net/1.3/viz" version="1.3">');
  out.push(`  <meta><creator>BiblioVALOR</creator><description>${xmlEscape(title)}</description></meta>`);
  out.push('  <graph defaultedgetype="undirected">');
  out.push('    <attributes class="node"><attribute id="0" title="cluster" type="integer"/><attribute id="1" title="occurrences" type="integer"/><attribute id="2" title="betweenness" type="double"/></attributes>');
  out.push('    <nodes>');
  nodes.forEach((n, i) => {
    out.push(`      <node id="${i}" label="${xmlEscape(n.label)}"><attvalues><attvalue for="0" value="${n.cluster + 1}"/><attvalue for="1" value="${n.occurrences}"/><attvalue for="2" value="${n.betweenness}"/></attvalues><viz:size value="${Math.sqrt(n.occurrences) * 3}"/><viz:position x="${n.x.toFixed(2)}" y="${(-n.y).toFixed(2)}" z="0"/></node>`);
  });
  out.push('    </nodes>');
  out.push('    <edges>');
  edges.forEach(([a, b, w], k) => out.push(`      <edge id="${k}" source="${a}" target="${b}" weight="${w}"/>`));
  out.push('    </edges>');
  out.push('  </graph>');
  out.push('</gexf>');
  return out.join('\n');
}

/** VOSviewer map file (tab separated) and network file (id, id, strength). */
export function toVosviewer(result) {
  const map = ['id\tlabel\tx\ty\tcluster\tweight<Occurrences>\tweight<Links>'];
  result.nodes.forEach((n, i) => map.push(`${i + 1}\t${n.label.replace(/\t/g, ' ')}\t${(n.x / 100).toFixed(4)}\t${(n.y / 100).toFixed(4)}\t${n.cluster + 1}\t${n.occurrences}\t${n.degree}`));
  const net = edgeList(result.graph, 'raw').map(([a, b, w]) => `${a + 1}\t${b + 1}\t${w}`);
  return { map: map.join('\n'), network: net.join('\n') };
}

/**
 * Project file: everything needed to pick the work up again on another day or computer: the records,
 * decisions, settings, methods notes, policy and coded files, and the edits made to maps and labels.
 * Connection settings (API keys) are never included.
 */
export function toProject(state) {
  return JSON.stringify({
    app: 'BiblioVALOR',
    version: PROJECT_VERSION,
    savedAt: new Date().toISOString(),
    project: state.project,
    files: state.files.map((f) => ({ id: f.id, name: f.name, format: f.format, label: f.label, db: f.db, count: f.records.length, searchString: f.searchString, exportDate: f.exportDate, searchCount: f.searchCount ?? null, records: f.records })),
    decisions: state.decisions,
    settings: state.settings,
    methods: state.methods,
    views: state.views,
    policy: state.policy,
    coded: state.coded,
    reference: state.reference,
  });
}

/**
 * Reads a saved BiblioVALOR project file (JSON) and checks that it was written by BiblioVALOR and by this or an older version.
 * @param {*} text
 */
export function fromProject(text) {
  const data = JSON.parse(text);
  if (data.app !== 'BiblioVALOR') throw new Error('This is not a BiblioVALOR project file.');
  if (data.version > PROJECT_VERSION) throw new Error('This project was saved by a newer version of BiblioVALOR.');
  return data;
}

/** Settings only: lets another researcher repeat the analysis on their own export. */
export function toSettings(state) {
  return JSON.stringify({ app: 'BiblioVALOR', kind: 'settings', version: PROJECT_VERSION, settings: state.settings, decisions: { thesaurus: state.decisions.thesaurus, filters: state.decisions.filters, priority: state.decisions.priority } }, null, 2);
}
