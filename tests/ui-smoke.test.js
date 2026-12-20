// Renders every screen with the synthetic sample, then with the open sample, using a minimal DOM stand-in.
import './dom-shim.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (u) => ({ text: async () => readFileSync(join(root, u), 'utf8') });

const vd = await import('../src/ui/views-data.js');
const va = await import('../src/ui/views-analysis.js');
const vv = await import('../src/ui/views-validation.js');
const vs = await import('../src/ui/views-structure.js');
const vi = await import('../src/ui/views-impact.js');
const vk = await import('../src/ui/views-k2k.js');
const vab = await import('../src/ui/views-about.js');
const vset = await import('../src/ui/views-settings.js');
const { store, records } = await import('../src/ui/state.js');
await vd.loadSample();
for (const k of ['position', 'bridges', 'rising', 'stability', 'sensitivity', 'contradictions']) vv.runCheck(k);

const views = {
  project: vd.viewProject, upload: vd.viewUpload, merge: vd.viewMerge, clean: vd.viewClean, screening: vd.viewScreen,
  performance: va.viewPerformance, coword: va.viewCoword, thematic: vs.viewThematicMap, evolution: vs.viewEvolution, factorial: vs.viewFactorial,
  cocitation: vs.viewCocitation, coupling: vs.viewCoupling, historiograph: vs.viewHistoriograph, coauthorship: va.viewCoauthor, worldmap: vs.viewWorldMap, impact: vi.viewImpact,
  validation: vv.viewValidation, report: vv.viewReport, about: vab.viewAbout, formats: vab.viewFormats, publications: vab.viewPublications,
};
views['impact, linked'] = (go) => { Object.assign(store.state.settings.impact, { level: 'both', link: true }); return vi.viewImpact(go); };
views['impact, institutions only'] = (go) => { Object.assign(store.state.settings.impact, { level: 'institutions' }); return vi.viewImpact(go); };
for (const unit of ['authors', 'sources']) views[`coupling by ${unit}`] = (go) => { store.state.settings.coupling.unit = unit; return vs.viewCoupling(go); };
const TABS = ['breakdown', 'heatmap', 'profiles', 'factormap', 'sectors', 'network', 'ranges', 'linking'];
for (const tab of TABS) {
  views[`impact chart ${tab}, linked experts`] = (go) => { Object.assign(store.state.settings.impact, { level: 'both', link: true, viz: { tab, level: 'experts', kind: tab === 'network' ? 'bipartite' : 'level' } }); return vi.viewImpact(go); };
  views[`impact chart ${tab}, institutions only`] = (go) => { Object.assign(store.state.settings.impact, { level: 'institutions', link: false, viz: { tab, group: 'sector' } }); return vi.viewImpact(go); };
}
views.settings = vset.viewSettings;
views['settings, connections on'] = (go) => { localStorage.setItem('bibliovalor-connections-v1', JSON.stringify({ openalex: { enabled: true, email: '' }, ai: { enabled: true, provider: 'openai', endpoint: '', model: '', apiKey: '', remember: true } })); return vset.viewSettings(go); };
views['upload with OpenAlex on'] = (go) => vd.viewUpload(go);
views['report with notes and AI set up'] = (go) => { store.state.methods.thresholdReason = 'Clusters held at 2 to 5'; store.state.views.visited.push('coupling', 'thematic', 'cocitation', 'coauthorship'); return vv.viewReport(go); };
views['settings, connections off again'] = (go) => { localStorage.removeItem('bibliovalor-connections-v1'); return vset.viewSettings(go); };
views['k2k article-based network'] = (go) => { store.state.settings.k2kStage = 5; store.state.decisions.k2k.articleNetworkUsed = true; return vk.viewK2K(go); };
for (let st = 1; st <= 7; st++) views[`k2k stage ${st}`] = (go) => { store.state.settings.k2kStage = st; return vk.viewK2K(go); };
const size = (n) => 1 + n.children.reduce((s, c) => s + size(c), 0);

for (const [name, view] of Object.entries(views)) {
  test(`screen renders: ${name}`, () => {
    const el = view(() => {});
    assert.ok(size(el) > 10);
  });
}

test('sample loads the policy and coded files', async () => {
  assert.ok(store.state.policy.table.rows.length > 100);
  const { policyData } = await import('../src/ui/state.js');
  assert.ok(policyData().filled > 100);
  assert.ok(store.state.coded.text.includes('educational level'));
});

test('work saved by an older version still loads', async () => {
  const st = await import('../src/ui/state.js');
  st.store.save();
  const raw = JSON.parse(localStorage.getItem('bibliovalor-autosave-v1'));
  for (const f of raw.files) for (const r of f.records) { delete r.authorAffiliations; delete r.orcids; }
  delete raw.policy; delete raw.coded; delete raw.reference; delete raw.settings.impact;
  localStorage.setItem('bibliovalor-autosave-v1', JSON.stringify(raw));
  st.store.cache = {};
  assert.ok(st.store.restore());
  st.store.cache = {};
  assert.ok(st.records().length > 100);
  assert.equal(st.store.state.settings.impact.level, 'both');
  assert.ok(vi.viewImpact(() => {}));
});

test('every chart carries the BiblioVALOR watermark', async () => {
  const ch = await import('../src/ui/charts.js');
  const ic = await import('../src/ui/impact-charts.js');
  const svg = ch.yearChart([{ x: 2020, y: 3 }, { x: 2021, y: 5 }]);
  assert.match(svg, /class="bvmark"[^>]*>BiblioVALOR</);
  assert.equal(svg.match(/bvmark/g).length, 1);
  const rows = [{ actor: 'A', rank: 1, score: 0.8, sector: 'government', normalised: { citations: 1, policyUptake: 0.5, centrality: 0.2 } }, { actor: 'B', rank: 2, score: 0.4, sector: 'academic', normalised: { citations: 0.1, policyUptake: 1, centrality: 0.9 } }];
  const used = ['citations', 'policyUptake', 'centrality'];
  for (const s of [ic.scoreBreakdownChart(rows, used, { citations: 2, policyUptake: 3, centrality: 2 }), ic.factorHeatmap(rows, used), ic.radarChart(rows, used), ic.factorMapChart(rows, 'citations', 'policyUptake'), ic.sectorChart(rows, 1)]) assert.match(s, />BiblioVALOR</);
});

test('a project file keeps records, notes and map edits, and never the connection keys', async () => {
  const { toProject } = await import('../src/core/export.js');
  const { openProjectText } = await import('../src/ui/project-io.js');
  localStorage.setItem('bibliovalor-connections-v1', JSON.stringify({ ai: { enabled: true, apiKey: 'sk-ant-secret' } }));
  store.state.methods.dataAvailability = 'Data on OSF.';
  store.state.views.labels['thematic-map'] = { '0|Teaching': [12, -8] };
  store.state.views.net['toy|3|a|b|c'] = { pos: [[1, 2]], node: { 0: { color: '#123456' } } };
  const n = store.state.files.reduce((t, f) => t + f.records.length, 0);
  const text = toProject(store.state);
  assert.ok(!text.includes('sk-ant-secret'));
  store.reset();
  assert.equal(store.state.files.length, 0);
  const info = openProjectText(text);
  assert.equal(info.records, n);
  assert.equal(store.state.methods.dataAvailability, 'Data on OSF.');
  assert.deepEqual(store.state.views.labels['thematic-map']['0|Teaching'], [12, -8]);
  assert.equal(store.state.views.net['toy|3|a|b|c'].node[0].color, '#123456');
  assert.ok(records().length > 100);
  assert.throws(() => openProjectText('{"app":"Other"}'), /not a BiblioVALOR project/);
  assert.throws(() => openProjectText('not json'), /not valid JSON/);
  localStorage.removeItem('bibliovalor-connections-v1');
});

test('open sample loads and every main screen renders with it', async () => {
  store.reset();
  await vd.loadOpenSample();
  assert.equal(records().length > 1500, true);
  assert.equal(store.state.files[0].name, vd.OPEN_SAMPLE);
  for (const k of ['position', 'bridges', 'rising', 'stability', 'sensitivity', 'contradictions']) vv.runCheck(k);
  const main = { project: vd.viewProject, upload: vd.viewUpload, merge: vd.viewMerge, clean: vd.viewClean, screening: vd.viewScreen,
    performance: va.viewPerformance, coword: va.viewCoword, thematic: vs.viewThematicMap, evolution: vs.viewEvolution, factorial: vs.viewFactorial,
    cocitation: vs.viewCocitation, coupling: vs.viewCoupling, historiograph: vs.viewHistoriograph, coauthorship: va.viewCoauthor, worldmap: vs.viewWorldMap,
    impact: vi.viewImpact, validation: vv.viewValidation, report: vv.viewReport, k2k: vk.viewK2K };
  for (const [name, view] of Object.entries(main)) assert.ok(size(view(() => {})) > 10, name);
});

test("about: Team's publications lists the six items in order", async () => {
  const { TEAM_PUBLICATIONS } = await import('../src/ui/views-about.js');
  assert.equal(TEAM_PUBLICATIONS.length, 6);
  assert.ok(TEAM_PUBLICATIONS[0].startsWith('Hoang, A. D. (2025). Evaluating bibliometrics reviews'));
  assert.ok(TEAM_PUBLICATIONS[3].includes('https://doi.org/10.5281/zenodo.25437071'));
  assert.ok(TEAM_PUBLICATIONS[5].includes('https://doi.org/10.5281/zenodo.25433280'));
});
