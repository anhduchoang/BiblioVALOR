// K2K (Keywords-to-Knowledge) keyword analysis: seven stages with the work and the reporting items.
import { h, card, table, pct, field, select, numberInput, textInput, exportButtons, copyText } from './dom.js';
import { store, records, memo, cleaned } from './state.js';
import { needData } from './views-data.js';
import { analyseNetwork } from '../core/network/analysis.js';
import { parseFile } from '../core/parsers/index.js';
import { toCsv } from '../core/csv.js';
import { STAGES, FIELD_GUIDE, articleNetwork, fieldCoverage, thesaurusCoverage, pendingVariants, thresholdEffect, thresholdWhereCapStops, selectionMeasures, auditTrail, searchTermCheck, thinNodes, parseCoded, matchCoded, coderAgreement, kappaWords, finalCodes, keywordByCode, codeByCode, k2kChecklist, k2kMethodsText } from '../core/k2k.js';
import { tidyKeyword } from '../core/clean.js';
import { clusterColor, hbar } from './charts.js';
import { networkView } from './netview.js';
import { forceLayout } from '../core/network/layout.js';

const FIELDS = [['authorKeywords', 'Author keywords'], ['indexKeywords', 'Index keywords (Keywords Plus, Scopus index terms, MeSH)'], ['both', 'Both combined']];
const FIELD_LABEL = Object.fromEntries(FIELDS);

function area(value, onchange, placeholder, rows = 2) {
  return h('textarea', { rows, placeholder, onchange: (e) => onchange(e.target.value) }, value || '');
}

/** Everything the checklist and the methods text need, computed once per data version and settings. */
function context(recs) {
  const st = store.state;
  const k = st.decisions.k2k;
  const s = st.settings.coword;
  const res = memo('coword:' + JSON.stringify(s), () => analyseNetwork(recs, s));
  const cov = memo('k2k:coverage', () => fieldCoverage(recs));
  const fieldRow = s.field === 'both' ? { missing: cov.noKeywords.length, documents: cov.documents, missingShare: cov.documents ? cov.noKeywords.length / cov.documents : 0 } : { ...cov.rows.find((r) => r.field === s.field), documents: cov.documents };
  const thes = memo('k2k:thes:' + JSON.stringify([st.decisions.thesaurus, st.decisions.tiers, s.field]), () => thesaurusCoverage(cleaned().beforeCleaning, st.decisions.thesaurus, s.field, st.decisions.tiers));
  const thr = st.settings.k2kThreshold;
  const audit = memo('k2k:audit:' + JSON.stringify(s), () => auditTrail(recs, res));
  const coded = codedData(recs);
  const checks = st.decisions.labelChecks;
  const labelsChecked = { total: res.clusters.length, checked: res.clusters.filter((c) => checks[c.cluster]).length };
  return {
    res, cov, audit,
    ctx: {
      k2k: k,
      field: s.field,
      coverage: fieldRow,
      thesaurus: thes,
      threshold: { minOcc: s.minOcc, terms: res.nodes.length, checked: !!thr && thr.key === JSON.stringify(s), minAri: thr?.minAri, ...(thr && thr.key === JSON.stringify(s) && thr.capped ? { capped: true, termsAbove: thr.termsAbove } : {}) },
      audit,
      coded: coded ? { types: coded.types, kappa: coded.agreement?.[0]?.kappa ?? null, agreement: coded.agreement?.[0]?.agreement, combined: st.settings.enrichment.type || '' } : null,
      labelsChecked,
      claim: k.claim,
      selectionRun: !!st.reference.text,
    },
    coded,
  };
}

function codedData(recs) {
  const c = store.state.coded;
  if (!c.text) return null;
  return memo('k2k:coded:' + c.name + c.text.length, () => {
    const p = parseCoded(c.text);
    const m = matchCoded(recs, p.entries);
    const agreement = p.types.map((t) => ({ type: t, ...(coderAgreement(m.entries, t) || {}) })).filter((a) => a.coders);
    return { ...p, entries: m.entries, unmatched: m.unmatched, agreement, codes: finalCodes(m.entries) };
  });
}

export function viewK2K(go) {
  const recs = records();
  if (!recs.length) return needData(go);
  const st = store.state;
  const k = st.decisions.k2k;
  const stage = st.settings.k2kStage || 1;
  const save = (key, v, rerender = false) => {
    k[key] = v;
    store.save();
    if (rerender) go('k2k');
  };
  const { res, cov, audit, ctx, coded } = context(recs);
  const list = k2kChecklist(ctx);
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, STAGES.map((s) => h('button', { role: 'tab', 'aria-selected': String(s.n === stage), class: s.n === stage ? 'tab on' : 'tab', onclick: () => { st.settings.k2kStage = s.n; store.save(); go('k2k'); } }, `${s.n}. ${s.name}`)));
  const body = [stage1, stage5, stage2, stage3, stage4, stage6, stage7][stage - 1]({ go, recs, res, cov, audit, ctx, coded, k, save, list });
  const stageItems = list.items.filter((i) => i.stage === stage);
  return h('div', {},
    h('h2', {}, 'K2K keyword analysis'),
    h('p', { class: 'lede muted' }, 'The Keywords-to-Knowledge framework (Pham, Luong, & Hoang, under review) walks through seven decisions behind a keyword map and what to report for each. Minimum items apply to any keyword map; extended items apply when the map supports claims about gaps, trends or the state of knowledge.'),
    card('',
      h('div', { class: 'row' },
        h('strong', {}, 'Claims this review makes: '),
        select([['minimum', 'Descriptive (main topics only): minimum items'], ['extended', 'Gaps, trends or state of knowledge: extended items']], k.claim, (v) => save('claim', v, true)),
        h('span', { class: 'muted' }, `${list.met} of ${list.total} applicable items met.`),
      ),
      tabs,
    ),
    stageHeader(STAGES[stage - 1]),
    body,
    stageItems.length ? card(`Reporting items for stage ${stage}`, checklistTable(stageItems)) : null,
    h('p', { class: 'row' },
      stage > 1 ? h('button', { class: 'btn ghost', onclick: () => { st.settings.k2kStage = stage - 1; store.save(); go('k2k'); } }, `← Stage ${stage - 1}`) : null,
      stage < 7 ? h('button', { class: 'btn', onclick: () => { st.settings.k2kStage = stage + 1; store.save(); go('k2k'); } }, `Stage ${stage + 1} →`) : null,
    ),
  );
}

function stageHeader(s) {
  return card(`Stage ${s.n}. ${s.name}`,
    h('p', {}, h('strong', {}, 'Recommended practice: '), s.practice),
    h('details', {}, h('summary', {}, 'The problem this stage addresses, and what to report'),
      h('p', {}, h('strong', {}, 'Problem: '), s.problem),
      h('p', {}, h('strong', {}, 'Why it matters: '), s.why),
      h('p', {}, h('strong', {}, 'Minimum reporting items: '), s.minimum),
      h('p', {}, h('strong', {}, 'Extended reporting items: '), s.extended),
      h('p', { class: 'muted small' }, 'From Tables 1 and 2 of the K2K manuscript.'),
    ),
  );
}

function checklistTable(items) {
  const word = { met: 'Met', partly: 'Partly', missing: 'Missing', 'not needed': 'Not needed' };
  const cls = { met: 'holds', partly: 'check', missing: 'weak', 'not needed': '' };
  return table(items.map((i) => ({ ...i, st: i.status })), [
    { key: 'stage', label: 'Stage', num: true },
    { key: 'level', label: 'Level' },
    { key: 'text', label: 'Item' },
    { key: 'st', label: 'Status', render: (r) => (r.applies ? h('span', { class: `flag ${cls[r.status]}` }, word[r.status]) : h('span', { class: 'muted small' }, 'extended only')), csv: (r) => r.status },
    { key: 'seen', label: 'What the app sees' },
  ], { limit: 0, name: 'k2k-checklist' });
}

function stage1({ go, cov, k, save, ctx }) {
  const s = store.state.settings.coword;
  const dbs = new Set(store.state.files.map((f) => f.db));
  const guide = FIELD_GUIDE.filter((g) => g.type === 'Database' && dbs.has(g.db));
  return card('Keyword fields in your data',
    h('p', {}, 'Different fields describe different things: author keywords name topics, Keywords Plus come from the titles of cited references and lean towards methods (Zhang et al., 2016).'),
    table(cov.rows, [{ key: 'label', label: 'Field' }, { key: 'withKeywords', label: 'Records with keywords', num: true }, { key: 'missing', label: 'Records without', num: true }, { key: 'missingShare', label: 'Share without', num: true, fmt: (v) => pct(v, 1) }, { key: 'meanPerDoc', label: 'Keywords per record', num: true, fmt: (v) => v.toFixed(1) }, { key: 'distinct', label: 'Distinct keywords', num: true }], { limit: 0, name: 'k2k-field-coverage' }),
    h('p', {}, cov.withBoth ? `${cov.withBoth} records have both fields. In ${pct(cov.shareWithCommonTerm, 1)} of them the two fields share at least one term (mean Jaccard ${cov.meanJaccard.toFixed(2)}). Zhang et al. (2016) found 19.4% in patient adherence research, so low overlap is common: the choice changes the map.` : 'No record has both fields, so the two cannot be compared.'),
    cov.noKeywords.length ? h('details', {}, h('summary', {}, `${cov.noKeywords.length} records have no keywords in either field (flag these before the analysis)`), table(cov.noKeywords, [{ key: 'title', label: 'Title' }, { key: 'year', label: 'Year', num: true }, { key: 'db', label: 'Source' }], { name: 'k2k-no-keywords' })) : h('p', { class: 'muted small' }, 'Every record has at least one keyword.'),
    h('div', { class: 'grid2' },
      field('Field used for the keyword map', select(FIELDS, s.field, (v) => { s.field = v; store.save(); go('k2k'); }), 'This also sets the co-occurrence network and the thematic maps.'),
      field('Why this field', area(k.fieldReason, (v) => save('fieldReason', v, true), 'For example: author keywords describe the topics authors claim; Keywords Plus are missing for 30% of records.')),
    ),
    cov.noKeywords.length ? field('How records without keywords were handled', area(k.missingHandled, (v) => save('missingHandled', v, true), 'For example: they were kept in the performance analysis but drop out of the keyword map.')) : null,
    field('Keywords added by hand: which, why and how many records (or say none)', area(k.addedKeywordsStated, (v) => save('addedKeywordsStated', v, true), 'For example: No keywords were added. / Country names were added by hand to 37 records that lacked them, so that every record carries its country.')),
    h('p', { class: 'muted small' }, `Current field: ${FIELD_LABEL[ctx.field]}.`),
    h('h4', {}, 'What to report for your sources (Table 3)'),
    guide.length ? table(guide, [{ key: 'source', label: 'Source' }, { key: 'fields', label: 'Keyword fields' }, { key: 'report', label: 'What to report' }], { limit: 0 }) : h('p', { class: 'muted small' }, 'None of your files comes from a database listed in Table 3.'),
    h('details', {}, h('summary', {}, 'Other sources and tools in Table 3'), table(FIELD_GUIDE.filter((g) => !guide.includes(g)), [{ key: 'type', label: 'Type' }, { key: 'source', label: 'Source or tool' }, { key: 'fields', label: 'Keyword fields' }, { key: 'report', label: 'What to report' }], { limit: 0 })),
    h('p', { class: 'muted small' }, 'For BiblioVALOR itself, report the field chosen, full or fractional counting (set on the co-occurrence network screen) and the thesaurus from stage 3.'),
  );
}

function stage2({ go, recs, ctx, k, save }) {
  const st = store.state;
  const thes = ctx.thesaurus;
  const pending = memo('k2k:pending:' + JSON.stringify(st.decisions.thesaurus), () => pendingVariants(recs, st.decisions.thesaurus));
  const tiers = st.decisions.tiers;
  const setTier = (variant, key, v) => {
    tiers[variant] = { ...(tiers[variant] || {}), [key]: v };
    store.save();
  };
  const thesCsv = () => toCsv(thes.merges, [{ key: 'variant', label: 'variant' }, { key: 'target', label: 'merged into' }, { key: 'tier', label: 'tier' }, { key: 'reason', label: 'reason' }]);
  return card('Thesaurus',
    h('p', {}, 'Merge spelling variants, plurals, acronyms and synonyms, by human judgment. Merge direct synonyms; merge near-synonyms only when the difference does not matter for the review (Luong et al., 2026). Merges are made on the Clean screen; here you record the rule for each and the reason.'),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, String(thes.merges.length)), h('span', {}, 'merges in the thesaurus')),
      h('div', { class: 'stat' }, h('b', {}, pct(thes.occurrenceShare, 1)), h('span', {}, 'of keyword occurrences changed')),
      h('div', { class: 'stat' }, h('b', {}, String(thes.distinctTouched)), h('span', {}, `of ${thes.distinct} distinct keywords changed`)),
      h('div', { class: 'stat' }, h('b', {}, String(pending.length)), h('span', {}, 'suggested groups not decided yet')),
    ),
    thes.merges.length ? table(thes.merges, [
      { key: 'variant', label: 'Variant' }, { key: 'target', label: 'Merged into' },
      { key: 'tier', label: 'Rule', render: (r) => select([['', 'not set'], ['spelling variant', 'Spelling or form variant'], ['direct synonym', 'Direct synonym'], ['near-synonym', 'Near-synonym']], r.tier, (v) => setTier(r.variant, 'tier', v)), csv: (r) => r.tier },
      { key: 'reason', label: 'Reason', render: (r) => textInput(r.reason, (v) => setTier(r.variant, 'reason', v), { placeholder: 'Why merged' }), csv: (r) => r.reason },
    ], { limit: 0 }) : h('p', { class: 'warn' }, 'No thesaurus yet.'),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => go('clean') }, 'Open the Clean screen'), h('span', { class: 'muted small' }, 'Thesaurus as CSV:'), exportButtons('k2k-thesaurus.csv', thesCsv, 'text/csv')),
    field('General merging rules (for the report)', area(k.mergeRules, (v) => save('mergeRules', v, true), 'For example: spelling variants and singular/plural forms were merged after checking; direct synonyms were merged; near-synonyms were merged only when the difference did not matter for the research purpose.')),
    field('How multi-term keywords were restructured', area(k.restructuring, (v) => save('restructuring', v, true), 'For example: compound keywords such as "online teacher professional development" were split into their concepts with a domain expert. / Multi-term keywords were not restructured.')),
    field('Who made the expert decisions', textInput(k.decidedBy, (v) => save('decidedBy', v, true), { placeholder: 'For example: two authors (HHP, DHL), disagreements settled by discussion' })),
  );
}

function stage3({ go, recs, res, k, save }) {
  const st = store.state;
  const s = st.settings.coword;
  const thrKey = JSON.stringify(s);
  const thresholds = [...new Set([Math.max(1, s.minOcc - 2), Math.max(1, s.minOcc - 1), s.minOcc, s.minOcc + 1, s.minOcc + 2, s.minOcc + 4])].sort((a, b) => a - b);
  const capStop = memo('k2k:capstop:' + thrKey, () => thresholdWhereCapStops(recs, s));
  if (capStop && !thresholds.includes(capStop)) thresholds.push(capStop);
  thresholds.sort((a, b) => a - b);
  const effect = memo('k2k:thr:' + thrKey, () => thresholdEffect(recs, s, thresholds));
  const chosenRow = effect.find((e) => e.chosen);
  const methodName = { leiden: 'Leiden', louvain: 'Louvain', vos: 'VOSviewer clustering' }[s.algorithm || 'leiden'];
  const minAri = Math.min(...effect.filter((e) => !e.chosen && Number.isFinite(e.ari)).map((e) => e.ari));
  st.settings.k2kThreshold = { key: thrKey, minAri, termsAbove: chosenRow?.termsAbove, capped: !!chosenRow?.capped };
  const ref = st.reference;
  const refRecs = ref.text ? memo('k2k:ref:' + ref.name + ref.text.length, () => parseFile(ref.text, ref.name).records) : null;
  const sel = memo('k2k:sel:' + s.field + (ref.name || ''), () => selectionMeasures(recs, s.field, { reference: refRecs, top: 30 }));
  const refInput = h('input', { type: 'file', class: 'hidden', onchange: async (e) => { const f = e.target.files[0]; if (!f) return; st.reference = { name: f.name, text: await f.text() }; store.save(); go('k2k'); } });
  return h('div', {},
    card('Threshold',
      h('p', {}, 'A frequency threshold favours general terms and hides specialised or emerging ones (Chen & Xiao, 2016). Justify the threshold and check whether the main clusters remain under other thresholds.'),
      h('div', { class: 'grid2' },
        field('Minimum occurrences for the map', numberInput(s.minOcc, (v) => { s.minOcc = Math.max(1, v || 1); store.save(); go('k2k'); }, { min: 1 })),
        field('Why this threshold', area(k.thresholdReason, (v) => save('thresholdReason', v, true), 'For example: keeps terms used in at least 2% of records; lower thresholds add single-author terms.')),
      ),
      h('p', { class: 'muted small' }, `Each row builds the map as the co-occurrence network screen does: the ${s.topN} most frequent terms at most, ${{ association: 'association strength', cosine: 'cosine', jaccard: 'Jaccard', inclusion: 'inclusion', none: 'raw counts' }[s.normalization] || s.normalization} links, ${s.counting} counting, ${methodName} at resolution ${s.resolution}, best of ${s.starts || 10} random starts.`),
      table(effect.map((e) => ({ ...e, mark: [e.chosen ? 'chosen' : '', e.capped ? 'cap applies' : ''].filter(Boolean).join(', ') })), [{ key: 'minOcc', label: 'Minimum occurrences', num: true }, { key: 'mark', label: '' }, { key: 'termsAbove', label: 'Keywords passing', num: true }, { key: 'terms', label: 'Keywords kept', num: true }, { key: 'clusters', label: 'Clusters', num: true }, { key: 'coverage', label: 'Records covered', num: true, fmt: (v) => pct(v) }, { key: 'commonTerms', label: 'Keywords shared with chosen', num: true }, { key: 'ari', label: 'Cluster agreement (ARI)', num: true, fmt: (v) => (Number.isFinite(v) ? v.toFixed(2) : '–') }], { limit: 0, name: 'k2k-thresholds' }),
      chosenRow?.capped ? h('p', { class: 'warn small' }, `At your threshold ${chosenRow.termsAbove} keywords pass, and the map keeps the ${chosenRow.terms} most frequent (the "Most frequent terms kept" setting on the co-occurrence network screen). Rows marked "cap applies" keep the same keywords, so their clusters can only agree; there, justify the cap as well as the threshold. ${capStop ? `The threshold starts to change the map at ${capStop} occurrences, shown in the table.` : ''}`) : null,
      h('p', {}, Number.isFinite(minAri) ? (minAri >= 0.75 ? `The main clusters hold across these thresholds (lowest ARI ${minAri.toFixed(2)}).` : `The clusters change with the threshold (lowest ARI ${minAri.toFixed(2)}); report this and avoid strong claims on the clusters that move.`) : 'Too few shared keywords to compare clusters.'),
    ),
    card('Frequency against specificity',
      h('p', {}, 'K2K suggests measures that favour domain-specific keywords, such as TF-KAI. Chen and Xiao (2016) found that TF-KAI chose keywords closer to expert choices than frequency did. Such a measure needs a reference set: records from a broader or neighbouring field.'),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => refInput.click() }, ref.name ? 'Replace the reference set' : 'Add a reference set (any supported export)'), ref.name ? h('span', {}, `${ref.name}: ${refRecs?.length || 0} records`) : null, ref.name ? h('button', { class: 'btn small ghost', onclick: () => { st.reference = { name: '', text: '' }; store.save(); go('k2k'); } }, 'Remove') : null, refInput),
      sel.hasReference ? h('div', {},
        h('p', {}, `Of the 30 most frequent keywords, ${pct(sel.overlapFreqSpec)} are also among the 30 most specific. Specific but less frequent: ${sel.onlySpecific.join(', ') || 'none'}.`),
        table(sel.rows, [{ key: 'term', label: 'Keyword' }, { key: 'frequency', label: 'Records here', num: true }, { key: 'referenceFrequency', label: 'Records in reference', num: true }, { key: 'tfidf', label: 'TF-IDF', num: true, fmt: (v) => v.toFixed(1) }, { key: 'activityIndex', label: 'Activity index', num: true, fmt: (v) => v.toFixed(2) }, { key: 'specificity', label: 'Specificity', num: true, fmt: (v) => v.toFixed(1) }], { sortKey: 'specificity', name: 'k2k-selection' }),
        h('p', { class: 'muted small' }, "Specificity is frequency × log(activity index), where the activity index is the share of records here with the keyword divided by its share in the reference set. The K2K manuscript names TF-KAI without giving its formula, and this measure has not been checked against Chen and Xiao's paper, so report it as a specificity measure in the spirit of TF-KAI, not as TF-KAI itself."),
      ) : h('p', { class: 'muted small' }, 'Without a reference set only frequency can be used.'),
    ),
  );
}

function stage4({ go, recs, res, audit, k, save }) {
  const terms = k.searchTerms || [];
  const hits = searchTermCheck(res.nodes.map((n) => n.label), terms);
  const thin = memo('k2k:thin:' + JSON.stringify(store.state.settings.coword), () => thinNodes(recs, res));
  const csvTerms = () => toCsv(audit.termRows, ['cluster', 'term', 'uid', 'year', 'doi', 'title']);
  const csvDocs = () => toCsv(audit.docRows, ['cluster', 'sharedTerms', 'terms', 'uid', 'year', 'tc', 'doi', 'title']);
  const th = store.state.decisions.thesaurus;
  const removeHits = () => {
    th.removeKeywords = [...new Set([...(th.removeKeywords || []), ...hits.filter((x) => x.kind === 'is a search term').map((x) => tidyKeyword(x.term))])];
    k.searchTermsDecision = 'were removed as nodes; compound keywords that contain them were kept';
    store.changed('clean');
    go('k2k');
  };
  const cw = store.state.settings.coword;
  const showArt = !!k.articleNetworkUsed;
  const art = showArt ? memo('k2k:art:' + JSON.stringify(cw), () => {
    const a = articleNetwork(recs, { field: cw.field, minOcc: cw.minOcc, resolution: cw.resolution });
    const pos = a.nodes.length ? forceLayout(a.adj, { membership: a.nodes.map((n) => n.cluster), seed: 1 }) : [];
    a.nodes.forEach((n, i) => { n.x = pos[i][0]; n.y = pos[i][1]; });
    return a;
  }) : null;
  return card('Network type, search terms and audit trail',
    h('p', {}, 'A keyword map shows how authors label their work, not what the work contains (Pernecky & Faisal, 2025). Keep an audit trail from each node and cluster to its documents, and state whether search terms, also inside compound keywords, were removed.'),
    h('h4', {}, 'Type of network'),
    h('p', {}, 'The main map is a keyword co-occurrence network. An article-based network (Borsi et al., 2025) turns this around: documents are the nodes, linked when they share keywords, so each cluster is a group of documents that can be read.'),
    showArt ? h('div', {},
      h('p', { class: 'muted small' }, `${art.nodes.length} documents in ${art.clusters.length} clusters${art.dropped ? `; ${art.dropped} documents share no keyword above the threshold and are left out` : ''}. Node size shows citations.`),
      networkView(art.nodes, art.adj, { key: 'k2k-articles', title: 'Article-based network', clusters: art.clusters, sizeLabel: 'Citations', labelCount: 0, tip: (n) => `${n.title} (${n.year})\n${n.tc} citations\n${n.terms.join(', ')}` }),
      table(art.clusters.map((c) => ({ no: c.cluster + 1, size: c.size, terms: c.topTerms.join(', '), top: c.documents.slice(0, 3).map((d) => `${d.title} (${d.year})`).join('; ') })), [{ key: 'no', label: 'Cluster', num: true }, { key: 'size', label: 'Documents', num: true }, { key: 'terms', label: 'Most shared keywords' }, { key: 'top', label: 'Most cited documents' }], { limit: 0, name: 'k2k-article-network' }),
      h('button', { class: 'btn small ghost', onclick: () => save('articleNetworkUsed', false, true) }, 'Hide the article-based network'),
    ) : h('button', { class: 'btn small', onclick: () => save('articleNetworkUsed', true, true) }, 'Build the article-based network'),
    h('h4', {}, 'Search terms'),
    field('Search terms used to collect the data, separated by semicolons', textInput(terms.join('; '), (v) => save('searchTerms', v.split(/;\s*/).map((x) => x.trim()).filter(Boolean), true))),
    terms.length ? (hits.length ? h('div', {},
      table(hits, [{ key: 'term', label: 'Node' }, { key: 'searchTerm', label: 'Search term' }, { key: 'kind', label: 'Found' }], { limit: 0 }),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: removeHits }, 'Remove the exact search terms from the map'), h('span', { class: 'muted small' }, 'Compound keywords stay; say so in the report.')),
    ) : h('p', {}, 'No node is or contains a search term.')) : null,
    field('Decision on search terms (for the report)', textInput(k.searchTermsDecision, (v) => save('searchTermsDecision', v, true), { placeholder: 'For example: were removed as nodes; compound keywords containing them were kept' })),
    h('h4', {}, 'Audit trail'),
    h('p', {}, `${audit.docRows.length} documents are linked to the map. Each document is assigned to the cluster with which it shares most keywords.`),
    h('div', { class: 'row' }, h('span', {}, 'Keyword–document links:'), exportButtons('k2k-audit-terms.csv', csvTerms, 'text/csv'), h('span', {}, ' Document–cluster list:'), exportButtons('k2k-audit-documents.csv', csvDocs, 'text/csv')),
    table(audit.docRows, [{ key: 'cluster', label: 'Cluster', num: true }, { key: 'title', label: 'Document' }, { key: 'year', label: 'Year', num: true }, { key: 'sharedTerms', label: 'Keywords in cluster', num: true }, { key: 'terms', label: 'Which' }], { sortKey: 'sharedTerms', limit: 10 }),
    thin.length ? h('div', {}, h('h4', {}, 'Nodes that rest on few documents or one first author'), table(thin, [{ key: 'term', label: 'Keyword' }, { key: 'cluster', label: 'Cluster', num: true }, { key: 'documents', label: 'Documents', num: true }, { key: 'firstAuthors', label: 'First authors', num: true }], { limit: 10 })) : h('p', { class: 'muted small' }, 'Every node rests on at least three documents from more than one first author.'),
  );
}

function stage5({ go, recs, coded, k, save }) {
  const st = store.state;
  const s = st.settings.enrichment;
  const input = h('input', { type: 'file', accept: '.csv,.txt', class: 'hidden', onchange: async (e) => { const f = e.target.files[0]; if (!f) return; st.coded = { name: f.name, text: await f.text() }; store.save(); go('k2k'); } });
  const template = () => toCsv(recs.map((r) => ({ doi: r.doi || r.uid, title: r.title, year: r.year, coder: '', 'educational level': '', 'study country': '' })), ['doi', 'title', 'year', 'coder', 'educational level', 'study country']);
  const head = card('Researcher-coded keywords',
    h('p', {}, 'Database keywords rarely describe where or for whom a topic was studied. Researcher-coded keywords, assigned after reading each document, add the setting: educational level, country of study, context, method, type of data, or the role of a variable in a model.'),
    h('div', { class: 'checks' },
      h('label', {}, h('input', { type: 'checkbox', checked: !!k.comparesContexts, onchange: (e) => save('comparesContexts', e.target.checked, true) }), 'This review compares contexts (levels, countries, settings)'),
      coded ? null : h('label', {}, h('input', { type: 'checkbox', checked: !!k.noCodedStated, onchange: (e) => save('noCodedStated', e.target.checked, true) }), 'No coded keywords were added (say so in the report)'),
    ),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => input.click() }, coded ? 'Replace the coded file' : 'Add a coded file'), coded ? h('button', { class: 'btn small ghost', onclick: () => { st.coded = { name: '', text: '' }; store.save(); go('k2k'); } }, 'Remove') : null, h('span', { class: 'muted small' }, 'Coding template with one row per document:'), exportButtons('k2k-coding-template.csv', template, 'text/csv'), input),
    h('p', { class: 'muted small' }, 'Layout: a document column (DOI, title or id), an optional coder column, then one column per code type; or long form with columns document, code type, value, coder. Several values in one cell are split on semicolons.'),
    coded ? field('Parts of the documents coded from', textInput(k.codedFrom, (v) => save('codedFrom', v, true), { placeholder: 'For example: titles and abstracts, with the full text where these were unclear' })) : null,
    coded ? field('Coding rules (for the report)', area(k.codingRules, (v) => save('codingRules', v, true), 'For example: Two authors coded a random 100 records independently, discussed disagreements and wrote rules before coding the rest.')) : null,
    coded ? field('How disagreements between coders were resolved', textInput(k.disagreements, (v) => save('disagreements', v, true), { placeholder: 'For example: by discussion, with a third author deciding where needed' })) : null,
  );
  if (!coded) return head;
  if (!s.type || !coded.types.includes(s.type)) s.type = coded.types[0] || '';
  const kb = s.type ? memo('k2k:kb:' + s.type + st.settings.coword.field + st.coded.text.length, () => keywordByCode(recs, coded.codes, s.type, st.settings.coword.field)) : null;
  const typeB = coded.types.includes(s.typeB) && s.typeB !== s.type ? s.typeB : '';
  const cc = typeB ? codeByCode(recs, coded.codes, s.type, typeB) : [];
  return h('div', {},
    head,
    card(`Coded data: ${st.coded.name}${st.coded.name.startsWith('synthetic-') ? ' (made-up codes that go with the sample)' : ''}`,
      h('p', {}, `${coded.entries.length} codes for ${coded.codes.size} documents; code types: ${coded.types.join(', ')}.${coded.unmatched ? ` ${coded.unmatched} rows did not match a document.` : ''}`),
      coded.agreement.length ? table(coded.agreement.map((a) => ({ ...a, coderPair: a.coders.join(' and '), words: kappaWords(a.kappa) })), [{ key: 'type', label: 'Code type' }, { key: 'coderPair', label: 'Coders' }, { key: 'documents', label: 'Documents coded by both', num: true }, { key: 'agreement', label: 'Agreement', num: true, fmt: (v) => pct(v) }, { key: 'kappa', label: "Cohen's kappa", num: true, fmt: (v) => (Number.isFinite(v) ? v.toFixed(2) : '–') }, { key: 'words', label: 'Reading (Landis & Koch)' }], { limit: 0, name: 'k2k-agreement' }) : h('p', { class: 'muted small' }, 'Only one coder in the file, so agreement cannot be computed. Final codes use the first coder unless a coder is named "final" or "consensus".'),
    ),
    kb ? card('Keywords by coded value (two-mode)',
      h('div', { class: 'grid2' }, field('Code type', select(coded.types.map((t) => [t, t]), s.type, (v) => { s.type = v; store.save(); go('k2k'); })), field('Link with a second code type', select([['', 'none'], ...coded.types.filter((t) => t !== s.type).map((t) => [t, t])], typeB, (v) => { s.typeB = v; store.save(); go('k2k'); }))),
      h('div', { html: hbar(kb.values.map((v, i) => ({ label: v, value: kb.valueDocs[v], color: clusterColor(i) }))) }),
      h('p', { class: 'muted small' }, `${kb.codedDocuments} documents coded for ${s.type}. Each keyword row counts the documents that carry both the keyword and the value.`),
      table(kb.rows, [{ key: 'keyword', label: 'Keyword' }, { key: 'total', label: 'Links', num: true }, { key: 'mostlyWith', label: 'Mostly with' }, { key: 'share', label: 'Share', num: true, fmt: (v) => pct(v) }, ...kb.values.map((v) => ({ key: `v:${v}`, label: v, num: true }))], { sortKey: 'total', name: `k2k-keywords-by-${s.type.replace(/\W+/g, '-')}` }),
      typeB ? h('div', {}, h('h4', {}, `${s.type} → ${typeB}`), table(cc, [{ key: 'from', label: s.type }, { key: 'to', label: typeB }, { key: 'documents', label: 'Documents', num: true }], { sortKey: 'documents', name: 'k2k-code-links' })) : null,
    ) : null,
  );
}

function stage6({ go, recs, res, audit, k, save }) {
  const labels = store.state.decisions.clusterLabels;
  const checks = store.state.decisions.labelChecks;
  const byCluster = new Map();
  for (const d of audit.docRows) {
    if (!byCluster.has(d.cluster)) byCluster.set(d.cluster, []);
    byCluster.get(d.cluster).push(d);
  }
  return h('div', {},
    card('Labels and claims',
      h('p', {}, 'The algorithm groups terms; people name and interpret the groups. Check each label against the documents behind it, and do not read the absence of a keyword as the absence of knowledge: the concept may be studied under other names (Hoang, 2025).'),
      field('Agreement between coders on the labels (for the report)', textInput(k.labelAgreement, (v) => save('labelAgreement', v, true), { placeholder: 'For example: two authors agreed on 3 of 3 labels after discussion' })),
      h('div', { class: 'checks' }, h('label', {}, h('input', { type: 'checkbox', checked: !!k.labelsStatement, onchange: (e) => save('labelsStatement', e.target.checked, true) }), "State in the report that cluster labels are the authors' interpretation")),
      field('What this map can and cannot show', area(k.limits, (v) => save('limits', v, true), 'For example: which methods were used, what was found, or how a term changed meaning over time; absent keywords are not evidence of a research gap.', 3)),
    ),
    ...res.clusters.map((c) => {
      const docs = (byCluster.get(c.cluster + 1) || []).sort((a, b) => b.sharedTerms - a.sharedTerms || b.tc - a.tc).slice(0, 6);
      return card(`Cluster ${c.cluster + 1}`,
        h('div', { class: 'grid2' },
          field('Label', textInput(labels[c.cluster] || '', (v) => { if (v.trim()) labels[c.cluster] = v.trim(); else delete labels[c.cluster]; store.save(); }, { placeholder: c.label })),
          h('div', {}, h('span', { class: 'muted small' }, 'Keywords: '), c.topTerms.join(', ')),
        ),
        h('p', { class: 'muted small' }, 'Read these documents before you settle the label:'),
        h('ol', {}, docs.map((d) => h('li', {}, `${d.title} (${d.year})`, h('span', { class: 'muted small' }, ` · ${d.terms}`)))),
        h('label', { class: 'checks' }, h('input', { type: 'checkbox', checked: !!checks[c.cluster], onchange: (e) => { checks[c.cluster] = e.target.checked; store.save(); go('k2k'); } }), 'Label checked against these documents'),
      );
    }),
  );
}

function stage7({ ctx, k, save, list }) {
  const text = k2kMethodsText(ctx);
  const coded = ctx.coded ? codedData(records()) : null;
  const codedCsv = () => {
    const rows = [];
    for (const [uid, o] of coded.codes) for (const [type, vals] of Object.entries(o)) rows.push({ uid, type, value: vals.join('; ') });
    return toCsv(rows, ['uid', 'type', 'value']);
  };
  const thesCsv = () => toCsv(ctx.thesaurus.merges, ['variant', 'target', 'tier', 'reason']);
  return h('div', {},
    card('Methods and open data',
      h('p', {}, 'Describe the decisions at each stage in the methods section. For claims about gaps, trends or the state of knowledge, deposit the thesaurus, coded data, analysis scripts and software settings in an open repository (for example Mendeley Data, Zenodo or OSF) with a persistent identifier such as a DOI.'),
      h('div', { class: 'row' }, h('span', {}, 'Thesaurus:'), exportButtons('k2k-thesaurus.csv', thesCsv, 'text/csv'), coded ? h('span', {}, ' Coded data:') : null, coded ? exportButtons('k2k-coded-data.csv', codedCsv, 'text/csv') : null, h('span', {}, ' Audit trail:'), exportButtons('k2k-audit-documents.csv', () => toCsv(ctx.audit.docRows, ['cluster', 'sharedTerms', 'terms', 'uid', 'year', 'tc', 'doi', 'title']), 'text/csv')),
      h('p', { class: 'muted small' }, 'The settings file (software settings) is on the Report & export screen.'),
      field('Where the data are shared (repository DOI or link)', textInput(k.dataShared, (v) => save('dataShared', v, true), { placeholder: 'For example: OSF project link' })),
    ),
    card('Methods text', h('p', { class: 'methods' }, text), h('p', {}, h('button', { class: 'btn small', onclick: (e) => copyText(text, e.currentTarget) }, 'Copy')), h('p', { class: 'muted small' }, 'Written from what was done in BiblioVALOR. Edit it to fit your paper.')),
    card(`All reporting items (${list.met} of ${list.total} applicable met)`, checklistTable(list.items)),
  );
}
