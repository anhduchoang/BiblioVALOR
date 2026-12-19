// Weighted impact analysis screen (first version, for discussion).
import { h, card, table, pct, field, select, numberInput, textInput, flagBadge } from './dom.js';
import { store, records, memo, exportYear, policyData } from './state.js';
import { needData } from './views-data.js';
import { FACTORS, NORMALISATIONS, AGGREGATIONS, POLICY_TERMS, weightedImpact, weightedImpactBoth, policyScope } from '../core/impact.js';
import { exportCard, policyUploadCard } from './policy-ui.js';
import { rankRangeChart, hbar } from './charts.js';
import { impactVizCard } from './impact-charts.js';

const LEVELS = [['both', 'Experts and institutions'], ['institutions', 'Institutions only'], ['authors', 'Experts (authors) only'], ['countries', 'Countries']];
const FLABEL = Object.fromEntries(FACTORS.map((f) => [f.key, f.label]));

export function viewImpact(go) {
  const all = records();
  if (!all.length) return needData(go);
  const s = store.state.settings.impact;
  if (!s.weights) s.weights = Object.fromEntries(FACTORS.map((f) => [f.key, f.weight]));
  const upd = (k, v) => {
    s[k] = v;
    store.save();
    go('impact');
  };
  const setW = (k, v) => {
    s.weights = { ...s.weights, [k]: Math.max(0, Math.min(10, v || 0)) };
    store.save();
    go('impact');
  };
  const scopeTerms = (s.scopeTerms || POLICY_TERMS.join('; ')).split(/;\s*/);
  const recs = s.scopeOn ? policyScope(all, scopeTerms) : all;
  const pol = policyData();
  const key = 'impact:' + JSON.stringify([s, recs.length, pol.name, pol.measure, pol.filled]);
  const isBoth = s.level === 'both';
  const common = { minDocs: s.minDocs, weights: s.weights, normalisation: s.normalisation, aggregation: s.aggregation, policyMap: pol.map, exportYear: exportYear(), top: s.top };
  const both = isBoth ? memo(key, () => weightedImpactBoth(recs, { ...common, link: !!s.link, linkShare: s.linkShare ?? 0.3 })) : null;
  const res = isBoth
    ? { rows: both.institutions, used: both.used, available: Object.fromEntries(FACTORS.map((f) => [f.key, both.available.experts[f.key] === 'ok' || both.available.institutions[f.key] === 'ok' ? 'ok' : both.available.experts[f.key]])), sensitivity: null }
    : memo(key, () => weightedImpact(recs, { ...common, level: s.level }));
  const sens = res.sensitivity;
  const top = res.rows.slice(0, 20);
  const weightTotal = res.used.reduce((x, k) => x + s.weights[k], 0) || 1;
  return h('div', {},
    h('h2', {}, 'Weighted impact analysis'),
    h('p', { class: 'lede' }, h('span', { class: 'flag check' }, 'First version for discussion'), ' A composite score for the experts, institutions or countries that produce policy knowledge. It combines their place in the co-authorship network, the citations of their work, its uptake in policy documents and their ties across sectors. You set the weights; the sensitivity test shows how much the ranking depends on them.'),
    card('1. Actors and documents', h('div', { class: 'grid4' },
      field('Actors', select(LEVELS, s.level, (v) => upd('level', v)), 'Experts and institutions are scored with the same weights; you choose whether to link them.'),
      field('Minimum documents per actor', numberInput(s.minDocs, (v) => upd('minDocs', Math.max(1, v || 1)), { min: 1 })),
      field('Leaders counted as top', numberInput(s.top, (v) => upd('top', Math.max(3, Math.min(50, v || 10))), { min: 3, max: 50 })),
    ),
      isBoth ? h('div', { class: 'grid2' },
        h('div', { class: 'checks' }, h('label', {}, h('input', { type: 'checkbox', checked: !!s.link, onchange: (e) => upd('link', e.target.checked) }), 'Link experts to their institutions')),
        s.link ? field('Share of each score taken from linked actors', numberInput(s.linkShare ?? 0.3, (v) => upd('linkShare', Math.min(0.9, Math.max(0, v ?? 0.3))), { step: 0.05, min: 0, max: 0.9 }), 'An expert gains from strong institutions, and an institution from strong experts. 0 means no linking.') : null,
      ) : null,
      h('div', { class: 'checks' }, h('label', {}, h('input', { type: 'checkbox', checked: !!s.scopeOn, onchange: (e) => upd('scopeOn', e.target.checked) }), 'Use only documents about policy (terms in the title, keywords or abstract)')),
      s.scopeOn ? field('Policy terms, separated by semicolons', textInput(scopeTerms.join('; '), (v) => upd('scopeTerms', v))) : null,
      h('p', { class: 'muted small' }, isBoth ? `${recs.length} of ${all.length} documents in scope; ${both.experts.length} experts and ${both.institutions.length} institutions with at least ${s.minDocs} documents; ${both.links.length} expert–institution links.` : `${recs.length} of ${all.length} documents in scope; ${res.rows.length} actors with at least ${s.minDocs} documents.`),
    ),
    h('h3', { class: 'step' }, '2. Policy uptake data'),
    policyUploadCard(go, 'impact'),
    h('details', { class: 'card', open: !pol.name || pol.name.startsWith('synthetic-') }, h('summary', {}, 'Get a template to fill in: the merged data with policy uptake columns'), exportCard(go, 'impact', { title: '' })),
    card('3. Weights and method',
      h('div', { class: 'weights' }, FACTORS.map((f) => {
        const av = res.available[f.key];
        return h('div', { class: 'wrow' },
          h('label', { class: 'wlab' }, h('strong', {}, f.label), h('span', { class: 'muted small' }, f.help), av !== 'ok' ? h('span', { class: 'warn small' }, av === 'no policy file' ? 'Left out: no policy file.' : 'Left out: every actor has the same value.') : null),
          h('input', { type: 'range', min: 0, max: 10, step: 1, value: s.weights[f.key] ?? 0, 'aria-label': `Weight for ${f.label}`, onchange: (e) => setW(f.key, Number(e.target.value)) }),
          h('span', { class: 'wval' }, `${s.weights[f.key] ?? 0}`, res.used.includes(f.key) ? h('span', { class: 'muted small' }, ` (${pct((s.weights[f.key] || 0) / weightTotal)})`) : null),
        );
      })),
      h('div', { class: 'grid2' },
        field('Normalisation', select(NORMALISATIONS, s.normalisation, (v) => upd('normalisation', v))),
        field('Aggregation', select(AGGREGATIONS, s.aggregation, (v) => upd('aggregation', v)), s.normalisation === 'zscore' ? 'z-scores can be negative, so the arithmetic mean is used.' : null),
      ),
      h('p', { class: 'row' }, h('button', { class: 'btn small ghost', onclick: () => { s.weights = Object.fromEntries(FACTORS.map((f) => [f.key, f.weight])); store.save(); go('impact'); } }, 'Reset to the starting weights'), h('button', { class: 'btn small ghost', onclick: () => { s.weights = Object.fromEntries(FACTORS.map((f) => [f.key, f.key === 'recency' ? 0 : 1])); store.save(); go('impact'); } }, 'Equal weights')),
    ),
    (isBoth ? both.experts.length || both.institutions.length : res.rows.length) ? impactVizCard({ s, save: () => store.save(), isBoth, res, both, weights: s.weights }) : null,
    isBoth ? bothCards(both, s) : null,
    !isBoth && res.rows.length ? card('Ranking',
      h('div', { class: 'checkhead' }, h('h3', {}, 'How stable is the ranking?'), flagBadge(sens.flag)),
      h('p', {}, `With each weight moved at random by up to ±${Math.round(sens.spread * 100)}% (${sens.runs} runs), the ranking agrees with yours at Kendall's tau ${sens.meanTau.toFixed(2)} on average, and ${pct(sens.meanOverlap)} of your top ${sens.top} stay in the top ${sens.top}. ${sens.stableTop} of your top ${sens.top} are in the top ${sens.top} in at least 90% of runs.`),
      h('div', { html: rankRangeChart(top) }),
      h('p', { class: 'muted small' }, 'Red dot: rank with your weights. Blue bar: the middle 90% of ranks under the random weights. A long bar means the position depends on the weighting.'),
      table(res.rows.map((r) => ({ ...r, lead: `${FLABEL[r.leadFactor] || ''} (${pct(r.leadShare)})`, range: `${Math.round(r.rankLow)}–${Math.round(r.rankHigh)}` })), [
        { key: 'rank', label: 'Rank', num: true }, { key: 'actor', label: 'Actor' }, { key: 'sector', label: 'Sector (guess)' }, { key: 'score', label: 'Score', num: true, fmt: (v) => v.toFixed(3) },
        { key: 'range', label: 'Rank range', noExport: false }, { key: 'topShare', label: `In top ${sens.top}`, num: true, fmt: (v) => pct(v) }, { key: 'lead', label: 'Largest part of score' },
        { key: 'production', label: 'Documents', num: true }, { key: 'citations', label: 'Citations', num: true }, { key: 'localCitations', label: 'Local citations', num: true }, { key: 'policyUptake', label: 'Policy mentions', num: true },
        { key: 'centrality', label: 'Eigenvector', num: true, fmt: (v) => v.toFixed(3) }, { key: 'brokerage', label: 'Betweenness', num: true, fmt: (v) => v.toFixed(3) }, { key: 'crossSector', label: 'Cross-sector share', num: true, fmt: (v) => pct(v) },
      ], { sortKey: 'rank', sortDir: 1, name: 'weighted-impact' }),
      h('p', { class: 'muted small' }, 'Sectors are guessed from words in the affiliation (Ministry, OECD, Foundation, Univ and so on). Check them before you report a cross-sector finding.'),
    ) : !isBoth ? card('Ranking', h('p', { class: 'warn' }, 'No actors meet the minimum number of documents.')) : null,
    !isBoth && res.rows.length ? card('Does the method change the result?',
      table(sens.methods.map((m) => ({ ...m, method: `${NORMALISATIONS.find((n) => n[0] === m.normalisation)[1].split(' (')[0]}, ${m.aggregation}`, mark: m.chosen ? 'yours' : '' })), [{ key: 'method', label: 'Normalisation and aggregation' }, { key: 'mark', label: '' }, { key: 'tau', label: "Kendall's tau with yours", num: true, fmt: (v) => v.toFixed(2) }, { key: 'topOverlap', label: `Same top ${sens.top}`, num: true, fmt: (v) => pct(v) }], { limit: 0 }),
      h('h4', {}, 'Leaving out one factor'),
      table(sens.leaveOut.map((l) => ({ ...l, factorName: FLABEL[l.factor], move: l.biggestMove ? `${l.biggestMove.actor}: ${l.biggestMove.from} → ${l.biggestMove.to}` : 'none' })), [{ key: 'factorName', label: 'Factor left out' }, { key: 'rho', label: 'Spearman with yours', num: true, fmt: (v) => v.toFixed(2) }, { key: 'topOverlap', label: `Same top ${sens.top}`, num: true, fmt: (v) => pct(v) }, { key: 'move', label: 'Largest move in the top' }], { limit: 0 }),
      h('p', { class: 'muted small' }, 'A factor whose removal changes the top list a lot carries the result. Say so when you report it.'),
    ) : null,
    !isBoth && res.rows.length ? card('What drives the leaders', h('div', { html: hbar(top.slice(0, 10).flatMap((r) => [{ label: r.actor, value: r.score }])) }),
      h('p', { class: 'muted small' }, 'Part of each score by factor:'),
      table(top.slice(0, 10).map((r) => ({ actor: r.actor, ...Object.fromEntries(res.used.map((k) => [k, r.parts[k] ?? 0])) })), [{ key: 'actor', label: 'Actor' }, ...res.used.map((k) => ({ key: k, label: FLABEL[k], num: true, fmt: (v) => v.toFixed(3) }))], { limit: 0, name: 'impact-parts' })) : null,
    methodCard(),
  );
}

function bothCards(b, s) {
  const pct0 = (v) => pct(v);
  const cols = (who) => [
    { key: 'rank', label: 'Rank', num: true }, { key: 'actor', label: who }, ...(who === 'Institution' ? [{ key: 'sector', label: 'Sector (guess)' }] : []),
    { key: 'score', label: b.link ? 'Linked score' : 'Score', num: true, fmt: (v) => v.toFixed(3) },
    ...(b.link ? [{ key: 'ownScore', label: 'Own score', num: true, fmt: (v) => v.toFixed(3) }] : []),
    { key: 'range', label: 'Rank range' }, { key: 'topShare', label: `In top ${s.top}`, num: true, fmt: pct0 },
    { key: 'partnersText', label: who === 'Expert' ? 'Main institutions' : 'Main experts' },
    { key: 'production', label: 'Documents', num: true }, { key: 'citations', label: 'Citations', num: true }, { key: 'policyUptake', label: 'Policy mentions', num: true },
  ];
  const prep = (rows) => rows.map((r) => ({ ...r, range: `${Math.round(r.rankLow)}–${Math.round(r.rankHigh)}`, partnersText: r.partners.join('; ') }));
  const le = b.linkEffect;
  const mv = (m) => (m && m.from !== m.to ? `${m.actor} moves from ${m.from} to ${m.to}` : 'no actor changes rank');
  return h('div', {},
    card(b.link ? 'Experts and institutions, linked' : 'Experts and institutions, scored separately',
      h('p', {}, b.link
        ? `Each score is ${Math.round((1 - b.linkShare) * 100)}% the actor's own and ${Math.round(b.linkShare * 100)}% the weighted mean of the actors it is linked to. Linking keeps the expert ranking at Spearman ${le.experts.toFixed(2)} and the institution ranking at ${le.institutions.toFixed(2)} of the unlinked ones; the largest moves: ${mv(le.biggestExpertMove)}; ${mv(le.biggestInstitutionMove)}.`
        : 'The two rankings use the same weights but do not influence each other. Tick "Link experts to their institutions" to let them.'),
      h('p', { class: 'muted small' }, `Links come from the export's author–affiliation pairs in ${b.affiliation.exactDocuments} documents${b.affiliation.inferredDocuments ? `, and are inferred in ${b.affiliation.inferredDocuments} documents that lack them (authors linked to every institution on the paper, weight split evenly)` : ''}. With random weights (±${Math.round(b.sensitivity.spread * 100)}%, ${b.sensitivity.runs} runs) the rankings agree with yours at Kendall's tau ${b.sensitivity.meanTauExperts.toFixed(2)} for experts and ${b.sensitivity.meanTauInstitutions.toFixed(2)} for institutions.`),
    ),
    card('Experts', h('div', { html: rankRangeChart(b.experts.slice(0, 15)) }), table(prep(b.experts), cols('Expert'), { sortKey: 'rank', sortDir: 1, name: b.link ? 'impact-experts-linked' : 'impact-experts' })),
    card('Institutions', h('div', { html: rankRangeChart(b.institutions.slice(0, 15)) }), table(prep(b.institutions), cols('Institution'), { sortKey: 'rank', sortDir: 1, name: b.link ? 'impact-institutions-linked' : 'impact-institutions' }),
      h('p', { class: 'muted small' }, 'Sectors are guessed from words in the institution name. Check them before you report a cross-sector finding.')),
    card('Expert–institution links', table(b.links.map((l) => ({ ...l, kind: l.exact === l.documents ? 'from the export' : l.exact ? 'partly inferred' : 'inferred' })), [{ key: 'expert', label: 'Expert' }, { key: 'institution', label: 'Institution' }, { key: 'documents', label: 'Documents', num: true }, { key: 'weight', label: 'Link weight', num: true, fmt: (v) => v.toFixed(2) }, { key: 'kind', label: 'Source' }], { sortKey: 'weight', name: 'expert-institution-links' })),
    h('p', { class: 'muted small' }, 'The method comparison and leave-one-factor-out checks run on one level at a time: choose "Institutions only" or "Experts only" to see them.'),
  );
}

function methodCard() {
  return card('Method and open questions',
    h('p', {}, 'The steps follow the OECD and JRC Handbook on Constructing Composite Indicators (2008): choose factors, normalise them to a common scale, weight, aggregate, and test how the result depends on each choice.'),
    h('ol', {},
      h('li', {}, h('strong', {}, 'Factors. '), 'Production, scholarly citations, citations within the field, policy uptake, eigenvector centrality and betweenness in the co-authorship network, the share of documents written across sectors, and recent activity. Each is computed for the actor from the documents they (co-)authored, with full counting.'),
      h('li', {}, h('strong', {}, 'Normalisation. '), 'Percentile rank by default, because citation and policy counts are very skewed and a few large values would otherwise decide the ranking. Min–max, log min–max and z-scores are offered for comparison.'),
      h('li', {}, h('strong', {}, 'Weights. '), 'Set by the user on a 0 to 10 scale and turned into shares. The starting weights favour policy uptake (3), then citations, network position and cross-sector ties (2), then production and local citations (1).'),
      h('li', {}, h('strong', {}, 'Aggregation. '), 'A weighted arithmetic mean lets a strength make up for a weakness; a weighted geometric mean does not, so an actor with no policy uptake cannot lead on citations alone.'),
      h('li', {}, h('strong', {}, 'Experts and institutions. '), 'Both levels are scored with the same weights. The user can link them: each score then takes a set share (30% to start) from the weighted mean of the linked actors, using the author–affiliation pairs in the export. The link is one step, not repeated, so each number can be traced.'),
      h('li', {}, h('strong', {}, 'Sensitivity. '), 'Random weights within ±50%, every normalisation and aggregation pair, and leaving out each factor in turn. The rank range and the share of runs in the top list are reported for every actor.'),
    ),
    h('p', {}, h('strong', {}, 'Open questions to settle: ')),
    h('ul', {},
      h('li', {}, 'Where policy uptake comes from (Overton, Altmetric policy mentions, or a hand-coded list of policy documents), and whether to count mentions, distinct policy documents or distinct policy bodies.'),
      h('li', {}, 'For linked scores: what share each score should take from linked actors, and whether the link should be repeated until scores settle (a mutual reinforcement in the style of HITS) rather than taken once.'),
      h('li', {}, 'How to set the weights: by the user, by a panel of experts (budget allocation or analytic hierarchy process), or from the data (principal components). The first version lets the user set them.'),
      h('li', {}, 'Whether co-authorship should be counted fractionally, and whether citation counts should be normalised by field and year.'),
      h('li', {}, 'How to classify sectors: the word rules here are a first guess, and a reviewed list of actors would be more reliable.'),
      h('li', {}, 'Whether the score should also use the citation network of policy knowledge (who cites whose policy-relevant work), not only co-authorship.'),
    ),
  );
}
