// Conceptual, intellectual and social structure; weighted impact; K2K keyword analysis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSample, answerKey, sample } from './helpers.js';
import { symmetricEigen, wardClusters, factorialAnalysis, thematicEvolution, suggestCuts } from '../src/core/conceptual.js';
import { parseReference, coCitation, historiograph } from '../src/core/intellectual.js';
import { countryCollaboration, mapName, sectorOf } from '../src/core/social.js';
import { WORLD } from '../src/core/world-map.js';
import { weightedImpact, normaliseValues, scoreActors, parsePolicyFile, policyScope } from '../src/core/impact.js';
import * as K from '../src/core/k2k.js';

const { records } = loadSample();
const key = answerKey();
const community = (term) => key.communities.findIndex((c) => c.keywords.map((k) => k.toLowerCase()).includes(term));

test('Jacobi eigen decomposition of a known matrix', () => {
  const { values, vectors } = symmetricEigen([[2, 1], [1, 2]]);
  assert.ok(Math.abs(values[0] - 3) < 1e-9 && Math.abs(values[1] - 1) < 1e-9);
  assert.ok(Math.abs(Math.abs(vectors[0][0]) - Math.SQRT1_2) < 1e-9);
});

test('Ward clustering separates two groups of points', () => {
  const m = wardClusters([[0, 0], [0.1, 0], [0, 0.1], [5, 5], [5.1, 5], [5, 5.2]], 2);
  assert.equal(new Set(m.slice(0, 3)).size, 1);
  assert.equal(new Set(m.slice(3)).size, 1);
  assert.notEqual(m[0], m[3]);
});

test('factorial analysis recovers the three planted communities', () => {
  const fa = factorialAnalysis(records, { minOcc: 5, topN: 40, k: 3 });
  assert.equal(fa.clusters.length, 3);
  for (const c of fa.clusters) {
    const comms = c.terms.map(community).filter((x) => x >= 0);
    const top = Math.max(...[0, 1, 2].map((i) => comms.filter((x) => x === i).length));
    assert.ok(top / comms.length >= 0.8, `cluster ${c.label} mixes communities`);
  }
  assert.ok(fa.inertia[0] > 0 && fa.inertia[0] <= 1);
});

test('thematic evolution links each community to itself across periods', () => {
  const evo = thematicEvolution(records, { minOcc: 2, topN: 60 }, { cuts: suggestCuts(records, 3) });
  assert.equal(evo.periods.length, 3);
  const strong = evo.links.filter((l) => l.inclusion >= 0.5);
  assert.ok(strong.length >= 4);
  const byId = new Map(evo.periods.flatMap((p) => p.clusters.map((c) => [c.id, c])));
  for (const l of strong) {
    const dom = (c) => {
      const v = c.members.map(community).filter((x) => x >= 0);
      return [0, 1, 2].sort((a, b) => v.filter((x) => x === b).length - v.filter((x) => x === a).length)[0];
    };
    assert.equal(dom(byId.get(l.from)), dom(byId.get(l.to)));
  }
});

test('WoS and Scopus forms of one cited work get the same key', () => {
  const w = parseReference('Shulman LS, 1986, EDUC RESEARCHER, V15, P4, DOI 10.3102/0013189X015002004');
  const s = parseReference('Shulman, L.S., Those who understand: Knowledge growth in teaching (1986) Educational Researcher, 15 (2), pp. 4-14.');
  assert.deepEqual([w.surname, w.year, w.volume, w.page], ['SHULMAN', 1986, '15', '4']);
  assert.deepEqual([s.surname, s.year, s.volume, s.page], ['SHULMAN', 1986, '15', '4']);
  const cc = coCitation(records, { minCitations: 2, topN: 200 });
  assert.equal(cc.nodes.filter((n) => n.label.startsWith('SHULMAN')).length, 1);
  assert.ok(cc.clusters.length >= 3);
});

test('historiograph links run from newer to older documents', () => {
  const hg = historiograph(records, { topN: 25 });
  assert.ok(hg.nodes.length > 10 && hg.edges.length > 10);
  for (const e of hg.edges) assert.ok(hg.nodes[e.from].year >= hg.nodes[e.to].year);
});

test('country collaboration and the world map names', () => {
  const col = countryCollaboration(records);
  assert.ok(col.links.some((l) => (l.a === 'Netherlands' && l.b === 'USA') || (l.a === 'USA' && l.b === 'Netherlands')));
  const names = new Set(WORLD.map((w) => w.name));
  for (const c of col.countries) assert.ok(names.has(mapName(c.country)), `${c.country} missing from the map`);
});

test('sectors are guessed from affiliation words', () => {
  assert.equal(sectorOf('Minist Educ & Training, Hanoi, Vietnam'), 'government');
  assert.equal(sectorOf('OECD, Directorate Educ & Skills, Paris, France'), 'international organisation');
  assert.equal(sectorOf('Kanto Univ Educ, Grad Sch Educ, Tokyo, Japan'), 'academic');
});

test('normalisation and aggregation behave as documented', () => {
  assert.deepEqual(normaliseValues([10, 20, 20, 40], 'rank'), [0, 0.5, 0.5, 1]);
  assert.deepEqual(normaliseValues([0, 5, 10], 'minmax'), [0, 0.5, 1]);
  const actors = [{ values: { production: 1, citations: 0 } }, { values: { production: 0.5, citations: 0.5 } }, { values: { production: 0, citations: 0.2 } }];
  const avail = { production: 'ok', citations: 'ok' };
  const w = { production: 1, citations: 1 };
  const ar = scoreActors(actors, w, { normalisation: 'minmax', aggregation: 'arithmetic', available: avail });
  const ge = scoreActors(actors, w, { normalisation: 'minmax', aggregation: 'geometric', available: avail });
  // the actor strong on one factor and zero on the other is pulled down by the geometric mean
  assert.ok(ar[0].score > 0 && ar[1].score > 0);
  assert.ok(ge[0].score < ge[1].score);
});

test('policy uptake weight moves the planted policy broker up', () => {
  const pol = parsePolicyFile(sample('synthetic-policy-mentions.csv'));
  assert.ok(pol.entries > 100);
  const base = { level: 'authors', minDocs: 2, policyMap: pol.map, exportYear: 2026, runs: 50 };
  const rankOf = (w) => weightedImpact(records, { ...base, weights: { production: 1, citations: 2, localCitations: 1, policyUptake: w, centrality: 2, brokerage: 2, crossSector: 2, recency: 0 } }).rows.find((r) => r.actor === 'BERGSTROM K').rank;
  assert.ok(rankOf(10) < rankOf(0), 'more weight on policy uptake should raise BERGSTROM K');
  const a = weightedImpact(records, base);
  const b = weightedImpact(records, base);
  assert.equal(a.sensitivity.meanTau, b.sensitivity.meanTau);
  assert.ok(a.rows.every((r) => r.rankLow <= r.rank + 1e-9 || r.rankHigh >= r.rank));
  assert.equal(weightedImpact(records, { ...base, policyMap: {} }).available.policyUptake, 'no policy file');
  assert.ok(policyScope(records, ['lesson study']).length < records.length);
});

test('K2K stage 1: field coverage and overlap', () => {
  const fc = K.fieldCoverage(records);
  const ak = fc.rows.find((r) => r.field === 'authorKeywords');
  assert.equal(ak.missing, 0);
  assert.ok(fc.withBoth > 0 && fc.shareWithCommonTerm >= 0 && fc.shareWithCommonTerm <= 1);
});

test("K2K stage 5: Cohen's kappa on a known table", () => {
  // 10 documents, coders agree on 8; marginal proportions 0.5/0.5 for both, so kappa = (0.8-0.5)/0.5 = 0.6
  const e = [];
  const a = ['x', 'x', 'x', 'x', 'x', 'y', 'y', 'y', 'y', 'y'];
  const b = ['x', 'x', 'x', 'x', 'y', 'x', 'y', 'y', 'y', 'y'];
  a.forEach((v, i) => e.push({ uid: `d${i}`, type: 'level', value: v, coder: 'A' }));
  b.forEach((v, i) => e.push({ uid: `d${i}`, type: 'level', value: v, coder: 'B' }));
  const ag = K.coderAgreement(e, 'level');
  assert.equal(ag.documents, 10);
  assert.ok(Math.abs(ag.agreement - 0.8) < 1e-9);
  assert.ok(Math.abs(ag.kappa - 0.6) < 1e-9);
  assert.equal(K.kappaWords(0.6), 'moderate');
});

test('K2K stage 5: coded sample file matches documents and links keywords to levels', () => {
  const p = K.parseCoded(sample('synthetic-coded-keywords.csv'));
  assert.deepEqual(p.types, ['educational level', 'study country']);
  const m = K.matchCoded(records, p.entries);
  assert.equal(m.unmatched, 0);
  const codes = K.finalCodes(m.entries);
  const kb = K.keywordByCode(records, codes, 'educational level');
  const lesson = kb.rows.find((r) => r.keyword === 'mathematics anxiety');
  assert.equal(lesson.mostlyWith, 'general education');
  assert.ok(K.coderAgreement(m.entries, 'educational level').kappa > 0.4);
});

test('K2K stage 4: search terms inside compound keywords are found', () => {
  const hits = K.searchTermCheck(['dark tourism', 'tourism', 'heritage'], ['tourism']);
  assert.deepEqual(hits.map((h) => h.kind), ['contains a search term', 'is a search term']);
});

test('K2K stages follow Table 2 of the manuscript', () => {
  assert.deepEqual(K.STAGES.map((x) => x.name), ['Input', 'Enrichment', 'Standardization', 'Selection', 'Representation', 'Interpretation', 'Reporting']);
  assert.equal(K.FIELD_GUIDE.length, 7);
});

test('K2K article-based network groups documents by community', () => {
  const a = K.articleNetwork(records, { minOcc: 3 });
  assert.ok(a.clusters.length >= 3);
  const big = a.clusters.slice(0, 3);
  for (const c of big) {
    const comms = c.topTerms.slice(0, 3).map(community).filter((x) => x >= 0);
    assert.ok(new Set(comms).size <= 1, `cluster ${c.label} mixes communities`);
  }
});

test('K2K selection and the checklist respond to what was done', () => {
  const s = { field: 'authorKeywords', minOcc: 3, topN: 80, counting: 'full', normalization: 'association', resolution: 1, seed: 1 };
  const eff = K.thresholdEffect(records, s, [2, 3, 6]);
  assert.equal(eff.find((e) => e.chosen).ari, 1);
  const sel = K.selectionMeasures(records, 'authorKeywords', { reference: records.slice(0, 40), top: 10 });
  assert.ok(sel.hasReference && Number.isFinite(sel.overlapFreqSpec));
  const thes = K.thesaurusCoverage(records, { keywords: { 'math anxiety': 'mathematics anxiety' } }, 'authorKeywords', { 'math anxiety': { tier: 'direct synonym' } });
  const coded = { types: ['educational level'], kappa: 0.7, agreement: 0.85, combined: 'educational level' };
  const ctx = (k2k) => ({ k2k, field: 'authorKeywords', coverage: { missing: 0, documents: records.length, missingShare: 0 }, thesaurus: thes, threshold: { minOcc: 3, terms: 22, checked: true, minAri: 0.9 }, audit: { docRows: [1] }, coded, labelsChecked: { total: 3, checked: 3 }, claim: 'extended', selectionRun: true });
  const before = K.k2kChecklist(ctx({}));
  const full = { fieldReason: 'they name topics', addedKeywordsStated: 'None were added', codedFrom: 'titles and abstracts', codingRules: 'two coders on 100 records', disagreements: 'by discussion', restructuring: 'not restructured', decidedBy: 'two authors', thresholdReason: 'covers all records', searchTerms: ['teachers'], searchTermsDecision: 'kept', limits: 'methods', labelsStatement: true, labelAgreement: '3 of 3', dataShared: 'https://doi.org/10.5281/zenodo.1' };
  const after = K.k2kChecklist(ctx(full));
  assert.ok(after.met > before.met);
  assert.equal(after.met, after.total);
  assert.equal(after.items.filter((i) => i.stage === 2).length, 3);
  const noDoi = K.k2kChecklist(ctx({ ...full, dataShared: 'on request' }));
  assert.equal(noDoi.items.find((i) => i.stage === 7 && i.level === 'extended').status, 'partly');
  const text = K.k2kMethodsText(ctx(full));
  assert.match(text, /K2K framework/);
  assert.ok(text.indexOf('researcher-coded') < text.indexOf('thesaurus'), 'enrichment comes before standardization');
  assert.match(text, /authors' interpretation/);
});

test('experts and institutions: links come from the export, and linking blends scores', async () => {
  const { weightedImpactBoth, affiliationLinks } = await import('../src/core/impact.js');
  const aff = affiliationLinks(records);
  assert.equal(aff.inferredDocuments, 0);
  assert.ok(aff.links.some((l) => l.expert === 'TRAN M' && l.institution === 'CENTRAL VIETNAM UNIV'));
  const pol = parsePolicyFile(sample('synthetic-policy-mentions.csv'));
  const base = { policyMap: pol.map, exportYear: 2026, runs: 30 };
  const off = weightedImpactBoth(records, { ...base, link: false });
  const on = weightedImpactBoth(records, { ...base, link: true, linkShare: 0.3 });
  assert.equal(off.linkEffect, null);
  assert.ok(off.experts.every((r) => Math.abs(r.score - r.ownScore) < 1e-12));
  const tran = on.experts.find((r) => r.actor === 'TRAN M');
  const cvu = on.institutions.find((r) => r.actor === 'CENTRAL VIETNAM UNIV');
  // TRAN M's only institution scores higher than TRAN M, so linking raises TRAN M
  assert.ok(cvu.ownScore > tran.ownScore && tran.score > tran.ownScore);
  assert.ok(Math.abs(tran.score - (0.7 * tran.ownScore + 0.3 * cvu.ownScore)) < 1e-9);
  const zero = weightedImpactBoth(records, { ...base, link: true, linkShare: 0 });
  assert.ok(zero.experts.every((r) => Math.abs(r.score - r.ownScore) < 1e-12));
});

test('WoS C1 brackets give author–affiliation pairs', async () => {
  const { parseFile } = await import('../src/core/parsers/index.js');
  const txt = 'FN x\nVR 1.0\nPT J\nAU Hansen, E\n   Reyes, M\nAF Hansen, Emma\n   Reyes, Miguel\nTI A title\nC1 [Hansen, Emma] Univ Northfield, Sch Educ, Boston, MA 02115 USA.\n   [Reyes, Miguel] Minist Educ, Madrid, Spain.\nPY 2020\nER\nEF\n';
  const r = parseFile(txt, 'x.txt').records[0];
  assert.deepEqual(r.authorAffiliations, [{ author: 'HANSEN E', institution: 'UNIV NORTHFIELD' }, { author: 'REYES M', institution: 'MINIST EDUC' }]);
});

test('bibliographic coupling links documents that cite the same works', async () => {
  const { bibliographicCoupling } = await import('../src/core/intellectual.js');
  const rec = (uid, refs, tc, kw) => ({ uid, authors: [`AUTHOR${uid} X`], source: uid < 'c' ? 'J ONE' : 'J TWO', year: 2020, tc, title: `Doc ${uid}`, doi: '', references: refs, authorKeywords: kw, indexKeywords: [] });
  const R = (n) => `10.1000/ref${n}`;
  const records = [rec('a', [R(1), R(2), R(3)], 10, ['x']), rec('b', [R(1), R(2)], 8, ['x']), rec('c', [R(9)], 5, ['y']), rec('d', [R(9), R(3)], 2, ['y'])];
  const res = bibliographicCoupling(records, { unit: 'documents', normalization: 'none' });
  const idx = Object.fromEntries(res.nodes.map((n) => [n.key, n.id]));
  assert.equal(res.graph.raw[idx.a].get(idx.b), 2, 'a and b share two cited works');
  assert.equal(res.graph.raw[idx.c].get(idx.d), 1);
  assert.equal(res.graph.raw[idx.a].get(idx.d), 1);
  assert.equal(res.graph.raw[idx.b].get(idx.c), undefined);
  const strict = bibliographicCoupling(records, { unit: 'documents', normalization: 'none', minShared: 2 });
  assert.equal(strict.nodes.length, 2, 'only a and b remain at two shared works');
  const bySource = bibliographicCoupling(records, { unit: 'sources', normalization: 'none' });
  assert.equal(bySource.nodes.length, 2);
});
