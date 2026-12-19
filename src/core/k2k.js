// K2K (Keywords-to-Knowledge) keyword analysis, following Pham, Luong and Hoang (manuscript under
// review, Frontiers in Research Metrics and Analytics), Table 2 of the revised manuscript. Seven stages:
// input, enrichment, standardization, selection, representation, interpretation and reporting.
// Reporting items come at two levels: minimum (any keyword map) and extended (claims about gaps,
// trends or the state of knowledge), the paper's claim-strength principle.
import { tidyKeyword, suggestMerges } from './clean.js';
import { itemsPerDoc, buildNetwork } from './network/graph.js';
import { leiden, clusterNetwork } from './network/leiden.js';
import { DEFAULT_NETWORK } from './network/analysis.js';
import { adjustedRand } from './stats.js';
import { normalizeDoi, normalizeText, uniq } from './util.js';
import { parseCsv } from './csv.js';

export const STAGES = [
  {
    n: 1, key: 'input', name: 'Input',
    problem: 'The keyword field is chosen without justification, although author keywords, Keywords Plus and index keywords describe different aspects of the same documents; many records carry few or no keywords.',
    why: 'The map depends on the field chosen; documents without matching keywords drop out of the network unnoticed.',
    practice: 'Choose the keyword field deliberately (Zhang et al., 2016); flag records without keywords (Truong, 2026).',
    minimum: 'The keyword field used (e.g., author keywords or Keywords Plus) and the reason for this choice; the number of records without keywords and how they were handled.',
    extended: 'Any keywords added by hand (e.g., missing country names), the reason and the number of records affected.',
  },
  {
    n: 2, key: 'enrichment', name: 'Enrichment',
    problem: 'Database keywords rarely describe the settings in which topics are studied, such as the educational level or the country (Section 4 of the paper).',
    why: 'A map can show that a topic is popular, but not where or for whom it has been studied.',
    practice: 'Add researcher-coded keywords for contexts that matter to the review (e.g., educational level, country, research context); use two coders (Luong et al., 2026).',
    minimum: 'Whether the review team added coded keywords; if so, which types (e.g., educational level, country) and from which parts of the documents (e.g., title, abstract or full text).',
    extended: 'The coding rules; the agreement between coders and how disagreements were resolved; how coded keywords were combined with database keywords (e.g., in a two-mode network).',
  },
  {
    n: 3, key: 'standardization', name: 'Standardization',
    problem: 'Synonyms, spelling variants, acronyms and singular/plural forms are not merged, or are merged by automatic or unstated rules; multi-term keywords are kept whole or aggregated without considering the concepts they contain.',
    why: 'One concept is split across several nodes, or distinct concepts are merged; clusters and their interpretation change.',
    practice: 'Build a thesaurus with explicit merging rules (Nowakowska, 2025; Truong, 2026); restructure multi-term keywords with the help of domain experts (Borsi et al., 2025).',
    minimum: 'The thesaurus, as a table or a supplementary file; the rules for merging synonyms, spelling variants and near-synonyms.',
    extended: 'The share of keyword occurrences covered by the thesaurus; how multi-term keywords were restructured; who made the expert decisions.',
  },
  {
    n: 4, key: 'selection', name: 'Selection',
    problem: 'Keywords are selected by raw frequency, using thresholds that are set arbitrarily and not justified.',
    why: 'General terms dominate the map; specialized, niche and emerging themes disappear.',
    practice: 'Justify the threshold (Hoang, 2025); check whether the main clusters remain under other thresholds; consider measures that favor domain-specific keywords, such as the term frequency–keyword activity index (TF-KAI) (Chen & Xiao, 2016).',
    minimum: 'The threshold used (e.g., a minimum number of occurrences), the number of keywords it kept and the reason for choosing it.',
    extended: 'Whether the main clusters remained stable when the threshold was raised or lowered; results of any alternative selection measure (e.g., TF-KAI).',
  },
  {
    n: 5, key: 'representation', name: 'Representation',
    problem: 'Co-occurrence of keyword labels is treated as a picture of research content; nodes and clusters cannot be traced back to documents; phrase-based keywords distort nodes.',
    why: 'The map shows how authors label their work rather than what the work contains; results cannot be verified.',
    practice: 'Keep an audit trail from nodes to documents, for instance through article-based networks (Borsi et al., 2025); remove search terms, including those inside compound keywords (Pernecky & Faisal, 2025).',
    minimum: 'The type of network (e.g., keyword co-occurrence or article-based); whether and how search terms were removed, including those inside compound keywords.',
    extended: 'An audit trail (e.g., a supplementary file) that lists the documents behind each node and cluster.',
  },
  {
    n: 6, key: 'interpretation', name: 'Interpretation',
    problem: 'Cluster labels are assigned subjectively; terms are treated as static; trends, hot spots and gaps are inferred from the frequency or absence of keywords.',
    why: 'Claims about the field go beyond what the map can support.',
    practice: 'Check cluster labels against document content and use two coders (Luong et al., 2026); limit claims to what the map can show (Hoang, 2025; Truong, 2026).',
    minimum: "What the map can and cannot show; a statement that cluster labels are the authors' interpretation.",
    extended: 'How cluster labels were checked against document content (e.g., by reading a sample of documents in each cluster); the agreement between coders.',
  },
  {
    n: 7, key: 'reporting', name: 'Reporting',
    problem: 'Preprocessing is described in one sentence or not at all; thesauri, code and data are not shared.',
    why: 'Reviewers cannot assess the decisions, and other researchers cannot replicate the results.',
    practice: 'Document every stage (Klarin, 2024; Nowakowska, 2025); share the thesaurus, code and data in an open repository (Truong, 2026).',
    minimum: 'A short description of the decisions made at each stage above, in the methods section.',
    extended: 'The thesaurus, coded data, analysis scripts and software settings, deposited in an open data repository (e.g., Mendeley Data, Zenodo or OSF) with a persistent identifier such as a DOI.',
  },
];

/** Table 3: keyword fields by data source and tool, and what to report at Stage 1 (Input). */
export const FIELD_GUIDE = [
  { type: 'Database', source: 'Web of Science Core Collection', db: 'WoS', fields: 'Author Keywords (DE); Keywords Plus (ID), generated from the titles of cited references (Zhang et al., 2016)', report: 'Which field or combination was used, and the number of records with no keywords in that field' },
  { type: 'Database', source: 'Scopus', db: 'Scopus', fields: 'Author Keywords; Index Keywords (terms added by the database, including controlled vocabularies)', report: 'Whether index keywords were included, and the number of records with no keywords' },
  { type: 'Database', source: 'OpenAlex', db: 'OpenAlex', fields: 'No author keyword field; keywords and topics are assigned automatically', report: 'Which machine-assigned field was used, and the date of retrieval' },
  { type: 'Database', source: 'Dimensions', db: 'Dimensions', fields: 'Concepts extracted automatically from titles and abstracts', report: 'That the terms are machine-extracted, and the date of retrieval' },
  { type: 'Tool', source: 'VOSviewer (van Eck & Waltman, 2010)', fields: 'All keywords, author keywords or Keywords Plus/index keywords from bibliographic files; terms text-mined from titles and abstracts', report: 'Which unit of analysis was selected, the counting method (full or fractional) and the thesaurus file' },
  { type: 'Tool', source: 'Bibliometrix/Biblioshiny (Aria & Cuccurullo, 2017)', fields: 'Author keywords (DE), Keywords Plus or index keywords (ID), and terms from titles or abstracts', report: 'Which field was selected, and any synonym or stop-word lists' },
  { type: 'Tool', source: 'CiteSpace', fields: 'Keywords (author and index keywords together) and noun-phrase terms from titles, abstracts and keywords', report: 'Which node type was selected, and the selection criteria (e.g., top N per time slice)' },
];


// ---- Stage 1: input ----

/** Coverage of each keyword field and how far author keywords and index keywords agree. */
export function fieldCoverage(records) {
  const n = records.length;
  const fields = [['authorKeywords', 'Author keywords'], ['indexKeywords', 'Index keywords (Keywords Plus, Scopus index terms, MeSH)']];
  const rows = fields.map(([key, label]) => {
    const withK = records.filter((r) => r[key].length);
    const distinct = new Set(records.flatMap((r) => r[key].map(tidyKeyword)));
    return { field: key, label, withKeywords: withK.length, missing: n - withK.length, missingShare: n ? (n - withK.length) / n : 0, meanPerDoc: withK.length ? withK.reduce((s, r) => s + r[key].length, 0) / withK.length : 0, distinct: distinct.size };
  });
  const both = records.filter((r) => r.authorKeywords.length && r.indexKeywords.length);
  let share = 0;
  let jac = 0;
  for (const r of both) {
    const a = new Set(r.authorKeywords.map(tidyKeyword));
    const b = new Set(r.indexKeywords.map(tidyKeyword));
    const inter = [...a].filter((x) => b.has(x)).length;
    if (inter) share++;
    jac += inter / (a.size + b.size - inter);
  }
  const noKeywords = records.filter((r) => !r.authorKeywords.length && !r.indexKeywords.length);
  return {
    rows,
    documents: n,
    withBoth: both.length,
    shareWithCommonTerm: both.length ? share / both.length : NaN,
    meanJaccard: both.length ? jac / both.length : NaN,
    noKeywords: noKeywords.map((r) => ({ uid: r.uid, title: r.title, year: r.year, db: r.sources.join(', ') })),
  };
}

// ---- Stage 3: standardization ----

/**
 * How much of the keyword corpus the thesaurus touched (Borsi et al., 2025, use this to decide when to stop).
 * before: records before cleaning; thesaurus: {keywords, removeKeywords}; tiers: {variant: {tier, reason}}.
 */
export function thesaurusCoverage(before, thesaurus = {}, field = 'authorKeywords', tiers = {}) {
  const map = new Map(Object.entries(thesaurus.keywords || {}).map(([k, v]) => [tidyKeyword(k), tidyKeyword(v)]));
  const remove = new Set((thesaurus.removeKeywords || []).map(tidyKeyword));
  let occ = 0;
  let touched = 0;
  const distinct = new Set();
  const distinctTouched = new Set();
  const fields = field === 'both' ? ['authorKeywords', 'indexKeywords'] : [field];
  for (const r of before)
    for (const f of fields)
      for (const k of r[f]) {
        const t = tidyKeyword(k);
        occ++;
        distinct.add(t);
        if (map.has(t) || remove.has(t)) {
          touched++;
          distinctTouched.add(t);
        }
      }
  const merges = [...map].map(([variant, target]) => ({ variant, target, tier: tiers[variant]?.tier || '', reason: tiers[variant]?.reason || '' }));
  const tierCounts = merges.reduce((a, m) => ((a[m.tier || 'not set'] = (a[m.tier || 'not set'] || 0) + 1), a), {});
  return { occurrences: occ, touched, occurrenceShare: occ ? touched / occ : 0, distinct: distinct.size, distinctTouched: distinctTouched.size, merges, removed: [...remove], tierCounts };
}

/** Suggested variants that no decision covers yet. */
export function pendingVariants(records, thesaurus = {}) {
  const done = new Set([...Object.keys(thesaurus.keywords || {}), ...(thesaurus.removeKeywords || [])].map(tidyKeyword));
  return suggestMerges(records).filter((s) => !s.variants.every((v) => done.has(v.term) || v.term === s.target));
}

// ---- Stage 4: selection ----

/**
 * How the keyword map changes with the occurrence threshold. Each threshold builds the network the way
 * the co-occurrence screen does (same field, counting, normalization and cap on the number of terms) and
 * clusters it with the same method, resolution, seed and random starts; the clusters are compared with
 * those at the chosen threshold by the adjusted Rand index on the terms both keep. termsAbove counts the
 * terms that pass the threshold before the cap; capped is true when the cap, not the threshold, decides
 * which terms the map keeps.
 */
export function thresholdEffect(records, settings, thresholds) {
  const s = { ...DEFAULT_NETWORK, ...settings };
  const docs = itemsPerDoc(records, s.field);
  const occ = new Map();
  for (const items of docs) for (const t of items) occ.set(t, (occ.get(t) || 0) + 1);
  const run = (m) => {
    const g = buildNetwork(docs, { ...s, minOcc: m });
    const { membership } = g.labels.length ? clusterNetwork(g, s) : { membership: [] };
    const set = new Set(g.labels);
    const covered = docs.filter((items) => items.some((t) => set.has(t))).length;
    const termsAbove = [...occ.values()].filter((c) => c >= m).length;
    return { m, g, membership, covered, termsAbove };
  };
  const base = run(s.minOcc);
  const baseIdx = new Map(base.g.labels.map((l, i) => [l, i]));
  return thresholds.map((m) => {
    const r = m === s.minOcc ? base : run(m);
    const idx = new Map(r.g.labels.map((l, i) => [l, i]));
    const common = r.g.labels.filter((l) => baseIdx.has(l));
    const ari = common.length > 2 ? adjustedRand(common.map((l) => base.membership[baseIdx.get(l)]), common.map((l) => r.membership[idx.get(l)])) : NaN;
    return { minOcc: m, terms: r.g.labels.length, termsAbove: r.termsAbove, capped: r.termsAbove > r.g.labels.length, clusters: r.membership.length ? Math.max(...r.membership) + 1 : 0, documentsCovered: r.covered, coverage: docs.length ? r.covered / docs.length : 0, commonTerms: common.length, ari, chosen: m === s.minOcc };
  });
}

/** The lowest occurrence threshold at which fewer terms pass than the cap keeps, so the threshold starts to change the map. */
export function thresholdWhereCapStops(records, settings) {
  const s = { ...DEFAULT_NETWORK, ...settings };
  const counts = [...itemsPerDoc(records, s.field).reduce((m, items) => { for (const t of items) m.set(t, (m.get(t) || 0) + 1); return m; }, new Map()).values()].sort((a, b) => b - a);
  if (counts.length <= s.topN) return null;
  return Math.max(s.minOcc, counts[s.topN - 1] + 1);
}

/**
 * Frequency, TF-IDF and domain specificity against a reference set of records. Chen and Xiao (2016)
 * compared frequency, TF-IDF and TF-KAI; the K2K manuscript names TF-KAI but gives no formula, and the
 * formula here has not been checked against Chen and Xiao. Specificity = frequency × log(activity index),
 * where the activity index is the share of domain documents with the term over its share in the
 * reference set. It is an approximation in the spirit of TF-KAI, not their published measure.
 */
export function selectionMeasures(records, field, { reference = null, top = 30 } = {}) {
  const docs = itemsPerDoc(records, field);
  const N = docs.length;
  const df = new Map();
  for (const items of docs) for (const t of items) df.set(t, (df.get(t) || 0) + 1);
  const rdf = new Map();
  let R = 0;
  if (reference && reference.length) {
    const rdocs = itemsPerDoc(reference, field).map((items) => uniq(items.map(tidyKeyword)));
    R = rdocs.length;
    for (const items of rdocs) for (const t of items) rdf.set(t, (rdf.get(t) || 0) + 1);
  }
  const rows = [...df].map(([term, f]) => {
    const r = rdf.get(tidyKeyword(term)) || 0;
    const tfidf = R ? f * Math.log((N + R) / (f + r)) : NaN;
    const ai = R ? f / N / ((r + 0.5) / (R + 1)) : NaN;
    return { term, frequency: f, referenceFrequency: R ? r : null, tfidf, activityIndex: ai, specificity: R ? f * Math.log(Math.max(ai, 1)) : NaN };
  });
  const pick = (key) => new Set([...rows].sort((a, b) => b[key] - a[key] || (a.term < b.term ? -1 : 1)).slice(0, top).map((r) => r.term));
  const byFreq = pick('frequency');
  const byTfidf = R ? pick('tfidf') : null;
  const bySpec = R ? pick('specificity') : null;
  for (const r of rows) {
    r.topFrequency = byFreq.has(r.term);
    r.topTfidf = byTfidf ? byTfidf.has(r.term) : null;
    r.topSpecificity = bySpec ? bySpec.has(r.term) : null;
  }
  const overlap = (a, b) => (a && b ? [...a].filter((x) => b.has(x)).length / Math.max(1, Math.min(a.size, b.size)) : NaN);
  return { rows: rows.sort((a, b) => b.frequency - a.frequency), hasReference: !!R, referenceDocuments: R, overlapFreqTfidf: overlap(byFreq, byTfidf), overlapFreqSpec: overlap(byFreq, bySpec), onlySpecific: bySpec ? [...bySpec].filter((t) => !byFreq.has(t)) : [] };
}

// ---- Stage 5: representation ----

/**
 * Audit trail: which documents stand behind each term and cluster of a co-word map.
 * A document belongs to the cluster with which it shares most terms.
 */
export function auditTrail(records, res) {
  const field = res.settings.field;
  const docs = itemsPerDoc(records, field);
  const idx = new Map(res.nodes.map((n) => [n.label, n]));
  const termRows = [];
  const docRows = [];
  records.forEach((r, k) => {
    const hits = docs[k].map((t) => idx.get(t)).filter(Boolean);
    if (!hits.length) return;
    const count = new Map();
    for (const n of hits) {
      count.set(n.cluster, (count.get(n.cluster) || 0) + 1);
      termRows.push({ cluster: n.cluster + 1, term: n.label, uid: r.uid, year: r.year, doi: r.doi, title: r.title });
    }
    const best = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    docRows.push({ cluster: best[0] + 1, sharedTerms: best[1], terms: hits.filter((n) => n.cluster === best[0]).map((n) => n.label).join('; '), uid: r.uid, year: r.year, tc: r.tc, doi: r.doi, title: r.title });
  });
  const perTerm = new Map();
  for (const t of termRows) {
    if (!perTerm.has(t.term)) perTerm.set(t.term, new Set());
    perTerm.get(t.term).add(t.uid);
  }
  return { termRows, docRows, documentsPerTerm: perTerm };
}

/** Search terms that appear as nodes, alone or inside compound keywords ("tourism" in "dark tourism"). */
export function searchTermCheck(labels, searchTerms) {
  const terms = searchTerms.map((t) => tidyKeyword(t)).filter(Boolean);
  const out = [];
  for (const l of labels) {
    const nl = ` ${normalizeText(l)} `;
    for (const t of terms) {
      const nt = normalizeText(t);
      if (!nt) continue;
      if (normalizeText(l) === nt) out.push({ term: l, searchTerm: t, kind: 'is a search term' });
      else if (nl.includes(` ${nt} `)) out.push({ term: l, searchTerm: t, kind: 'contains a search term' });
    }
  }
  return out;
}

/** Nodes that rest on very few documents or on one first author. */
export function thinNodes(records, res, { minDocs = 3 } = {}) {
  const trail = auditTrail(records, res);
  const byUid = new Map(records.map((r) => [r.uid, r]));
  return res.nodes
    .map((n) => {
      const uids = [...(trail.documentsPerTerm.get(n.label) || [])];
      const firsts = new Set(uids.map((u) => byUid.get(u)?.authors[0]).filter(Boolean));
      return { term: n.label, documents: uids.length, firstAuthors: firsts.size, cluster: n.cluster + 1 };
    })
    .filter((x) => x.documents < minDocs || x.firstAuthors <= 1);
}

/**
 * Article-based network (Borsi et al., 2025): documents are nodes, linked when they share keywords
 * (counted after the threshold). Each cluster is a group of documents that can be read.
 */
export function articleNetwork(records, { field = 'authorKeywords', minOcc = 2, resolution = 1, seed = 1, maxDocs = 400 } = {}) {
  const docs = itemsPerDoc(records, field);
  const df = new Map();
  for (const items of docs) for (const t of items) df.set(t, (df.get(t) || 0) + 1);
  const keep = records.map((r, k) => ({ r, items: docs[k].filter((t) => df.get(t) >= minOcc) })).filter((d) => d.items.length).slice(0, maxDocs);
  const adj = keep.map(() => new Map());
  const byTerm = new Map();
  keep.forEach((d, i) => d.items.forEach((t) => (byTerm.has(t) ? byTerm.get(t).push(i) : byTerm.set(t, [i]))));
  for (const list of byTerm.values())
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        const i = list[a];
        const j = list[b];
        adj[i].set(j, (adj[i].get(j) || 0) + 1);
        adj[j].set(i, (adj[j].get(i) || 0) + 1);
      }
  const { membership } = keep.length ? leiden(adj, { resolution, seed }) : { membership: [] };
  const k = membership.length ? Math.max(...membership) + 1 : 0;
  const clusters = Array.from({ length: k }, (_, c) => {
    const members = keep.filter((_, i) => membership[i] === c);
    const counts = new Map();
    for (const d of members) for (const t of d.items) counts.set(t, (counts.get(t) || 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t);
    return { cluster: c, size: members.length, label: top.slice(0, 3).join(' · '), topTerms: top, documents: members.map((d) => d.r).sort((a, b) => b.tc - a.tc) };
  }).sort((a, b) => b.size - a.size);
  return {
    nodes: keep.map((d, i) => ({ id: i, uid: d.r.uid, label: `${(d.r.authors[0] || '').split(' ')[0]} ${d.r.year ?? ''}`.trim(), title: d.r.title, year: d.r.year, occurrences: 1 + d.r.tc / 50, tc: d.r.tc, cluster: membership[i], terms: d.items })),
    adj,
    clusters,
    dropped: records.length - keep.length,
  };
}

// ---- Stage 2: enrichment ----

/**
 * Read researcher-coded keywords. Long layout: document, code type, value[, coder].
 * Wide layout: document[, coder], then one column per code type. The document column may hold a
 * DOI, a title or a BiblioVALOR id. Several values in one cell are split on ";".
 */
export function parseCoded(text) {
  const { header, records: rows } = parseCsv(text);
  const low = header.map((h) => h.toLowerCase().trim());
  const docCol = header[Math.max(0, low.findIndex((h) => /^(doc|document|doi|title|id|uid|record)/.test(h)))];
  const coderCol = header[low.findIndex((h) => /coder|rater|annotator/.test(h))];
  const typeCol = header[low.findIndex((h) => /^(code[ _]?type|type|dimension|category)$/.test(h))];
  const valueCol = header[low.findIndex((h) => /^(value|code|label)$/.test(h))];
  const entries = [];
  if (typeCol && valueCol) {
    for (const r of rows) for (const v of String(r[valueCol] || '').split(';')) if (v.trim()) entries.push({ doc: r[docCol], type: r[typeCol].trim(), value: v.trim(), coder: coderCol ? r[coderCol] || '' : '' });
  } else {
    const skip = new Set([docCol, coderCol, ...header.filter((h) => /^(title|year|doi|authors?)$/i.test(h) && h !== docCol)]);
    const types = header.filter((h) => !skip.has(h));
    for (const r of rows) for (const t of types) for (const v of String(r[t] || '').split(';')) if (v.trim()) entries.push({ doc: r[docCol], type: t.trim(), value: v.trim(), coder: coderCol ? r[coderCol] || '' : '' });
  }
  return { entries, types: uniq(entries.map((e) => e.type)), coders: uniq(entries.map((e) => e.coder).filter(Boolean)), docColumn: docCol || '' };
}

/** Match coded entries to records by DOI, id or title. */
export function matchCoded(records, entries) {
  const byDoi = new Map(records.filter((r) => r.doi).map((r) => [r.doi, r]));
  const byUid = new Map(records.map((r) => [r.uid, r]));
  const byTitle = new Map(records.map((r) => [normalizeText(r.title), r]));
  let unmatched = 0;
  const out = [];
  for (const e of entries) {
    const key = String(e.doc || '').trim();
    const r = byDoi.get(normalizeDoi(key)) || byUid.get(key) || byTitle.get(normalizeText(key));
    if (r) out.push({ ...e, uid: r.uid });
    else unmatched++;
  }
  return { entries: out, unmatched };
}

/** Cohen's kappa for two coders on documents both coded (one value per document and type). */
export function coderAgreement(entries, type) {
  const coders = uniq(entries.filter((e) => e.type === type && e.coder).map((e) => e.coder));
  if (coders.length < 2) return null;
  const [c1, c2] = coders;
  const val = (c) => {
    const m = new Map();
    for (const e of entries) if (e.type === type && e.coder === c && !m.has(e.uid)) m.set(e.uid, e.value);
    return m;
  };
  const a = val(c1);
  const b = val(c2);
  const both = [...a.keys()].filter((u) => b.has(u));
  if (!both.length) return { coders: [c1, c2], documents: 0, agreement: NaN, kappa: NaN };
  const cats = uniq([...both.map((u) => a.get(u)), ...both.map((u) => b.get(u))]);
  const agree = both.filter((u) => a.get(u) === b.get(u)).length / both.length;
  let pe = 0;
  for (const c of cats) pe += (both.filter((u) => a.get(u) === c).length / both.length) * (both.filter((u) => b.get(u) === c).length / both.length);
  const kappa = pe < 1 ? (agree - pe) / (1 - pe) : 1;
  return { coders: [c1, c2], documents: both.length, agreement: agree, kappa, disagreements: both.filter((u) => a.get(u) !== b.get(u)).map((u) => ({ uid: u, [c1]: a.get(u), [c2]: b.get(u) })) };
}

/** Kappa against the usual bands (Landis & Koch, 1977). */
export function kappaWords(k) {
  if (!Number.isFinite(k)) return 'not available';
  return k < 0 ? 'poor' : k <= 0.2 ? 'slight' : k <= 0.4 ? 'fair' : k <= 0.6 ? 'moderate' : k <= 0.8 ? 'substantial' : 'almost perfect';
}

/**
 * Final code per document and type: the first coder's value, or a resolved value when a coder named
 * "final", "consensus" or "resolved" exists.
 */
export function finalCodes(entries) {
  const out = new Map();
  const pri = (c) => (/final|consensus|resolved|agreed/i.test(c) ? 0 : 1);
  const sorted = [...entries].sort((a, b) => pri(a.coder) - pri(b.coder));
  const firstCoder = new Map();
  for (const e of sorted) {
    const k = `${e.uid}|${e.type}`;
    if (!firstCoder.has(k)) firstCoder.set(k, e.coder);
    if (e.coder !== firstCoder.get(k)) continue;
    if (!out.has(e.uid)) out.set(e.uid, {});
    const o = out.get(e.uid);
    (o[e.type] ||= []).includes(e.value) || o[e.type].push(e.value);
  }
  return out;
}

/** Two-mode analysis: database keywords against the values of one code type. */
export function keywordByCode(records, codes, type, field = 'authorKeywords', { minOcc = 3 } = {}) {
  const counts = new Map();
  const valueDocs = new Map();
  records.forEach((r) => {
    const vals = codes.get(r.uid)?.[type];
    if (!vals) return;
    for (const v of vals) valueDocs.set(v, (valueDocs.get(v) || 0) + 1);
    const kws = field === 'both' ? uniq([...r.authorKeywords, ...r.indexKeywords]) : r[field];
    for (const k of kws) {
      if (!counts.has(k)) counts.set(k, new Map());
      const m = counts.get(k);
      for (const v of vals) m.set(v, (m.get(v) || 0) + 1);
    }
  });
  const values = [...valueDocs].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  const rows = [...counts]
    .map(([keyword, m]) => {
      const total = [...m.values()].reduce((s, x) => s + x, 0);
      const [top, topN] = [...m].sort((a, b) => b[1] - a[1])[0];
      return { keyword, total, mostlyWith: top, share: topN / total, ...Object.fromEntries(values.map((v) => [`v:${v}`, m.get(v) || 0])) };
    })
    .filter((r) => r.total >= minOcc)
    .sort((a, b) => b.total - a.total);
  const coded = records.filter((r) => codes.get(r.uid)?.[type]).length;
  return { values, valueDocs: Object.fromEntries(valueDocs), rows, codedDocuments: coded };
}

/** Links between the values of two code types (for example home country to host country). */
export function codeByCode(records, codes, typeA, typeB) {
  const m = new Map();
  for (const r of records) {
    const c = codes.get(r.uid);
    if (!c?.[typeA] || !c?.[typeB]) continue;
    for (const a of c[typeA]) for (const b of c[typeB]) m.set(`${a}→${b}`, (m.get(`${a}→${b}`) || 0) + 1);
  }
  return [...m].map(([k, n]) => {
    const [from, to] = k.split('→');
    return { from, to, documents: n };
  }).sort((a, b) => b.documents - a.documents);
}

// ---- Stage 7: reporting ----

/**
 * The K2K checklist (Table 2), filled from what was done in the app. Each item: stage, level, text,
 * status (met, partly, missing, not needed) and what the app saw.
 */
export function k2kChecklist(ctx) {
  const { k2k = {}, field, coverage, thesaurus, threshold, audit, coded, labelsChecked, claim, selectionRun } = ctx;
  const items = [];
  const add = (stage, level, text, ok, seen) => items.push({ stage, level, text, status: ok === null ? 'not needed' : ok === 'partly' ? 'partly' : ok ? 'met' : 'missing', seen });
  const has = (x) => !!(x && String(x).trim());
  // 1 Input
  add(1, 'minimum', 'The keyword field used and the reason for this choice.', has(k2k.fieldReason), `Field: ${FIELD_NAME[field] || field}. ${has(k2k.fieldReason) ? 'Reason written.' : 'No reason written yet.'}`);
  add(1, 'minimum', 'The number of records without keywords and how they were handled.', coverage ? (coverage.missing === 0 || has(k2k.missingHandled) ? true : 'partly') : false, coverage ? `${coverage.missing} of ${coverage.documents} records have no keywords in this field. ${coverage.missing === 0 ? '' : has(k2k.missingHandled) ? 'Handling written.' : 'Handling not written yet.'}` : '');
  add(1, 'extended', 'Any keywords added by hand, the reason and the number of records affected.', has(k2k.addedKeywordsStated), has(k2k.addedKeywordsStated) ? 'Stated.' : 'Not stated yet (say "none" if none were added).');
  // 2 Enrichment
  const hasCoded = !!coded?.types?.length;
  add(2, 'minimum', 'Whether coded keywords were added; if so, which types and from which parts of the documents.', hasCoded ? (has(k2k.codedFrom) ? true : 'partly') : k2k.noCodedStated ? true : false, hasCoded ? `Coded types: ${coded.types.join(', ')}. ${has(k2k.codedFrom) ? `Coded from: ${k2k.codedFrom}.` : 'The parts of the documents used are not stated yet.'}` : k2k.noCodedStated ? 'Stated that no coded keywords were added.' : 'Not stated yet.');
  add(2, 'extended', 'The coding rules; the agreement between coders and how disagreements were resolved.', hasCoded ? (has(k2k.codingRules) && coded.kappa != null && has(k2k.disagreements) ? true : 'partly') : k2k.comparesContexts ? false : null, hasCoded ? `${coded.kappa != null ? `Cohen's kappa ${coded.kappa.toFixed(2)}.` : 'No second coder.'} ${has(k2k.codingRules) ? 'Rules written.' : 'Rules not written.'} ${has(k2k.disagreements) ? 'Resolution written.' : 'Resolution not written.'}` : k2k.comparesContexts ? 'The review compares contexts but no coded keywords were added.' : 'No coded keywords.');
  add(2, 'extended', 'How coded keywords were combined with database keywords (e.g., in a two-mode network).', hasCoded ? (coded.combined ? true : 'partly') : null, hasCoded ? (coded.combined ? `Combined in a two-mode table of keywords by ${coded.combined}.` : 'Not combined yet.') : '');
  // 3 Standardization
  add(3, 'minimum', 'The thesaurus, as a table or a supplementary file.', thesaurus.merges.length > 0 || (thesaurus.removed || []).length > 0, `${thesaurus.merges.length} merges and ${(thesaurus.removed || []).length} removed terms; export it on this stage.`);
  add(3, 'minimum', 'The rules for merging synonyms, spelling variants and near-synonyms.', thesaurus.merges.length ? (thesaurus.merges.every((m) => m.tier) || has(k2k.mergeRules) ? true : 'partly') : false, `${thesaurus.tierCounts['not set'] || 0} merges without a rule (direct synonym, spelling variant or near-synonym). ${has(k2k.mergeRules) ? 'General rules written.' : ''}`);
  add(3, 'extended', 'The share of keyword occurrences covered by the thesaurus.', thesaurus.merges.length > 0, `${(thesaurus.occurrenceShare * 100).toFixed(1)}% of keyword occurrences and ${thesaurus.distinctTouched} distinct keywords were changed or removed.`);
  add(3, 'extended', 'How multi-term keywords were restructured.', has(k2k.restructuring), has(k2k.restructuring) ? 'Written.' : 'Not written yet (say "not restructured" if so).');
  add(3, 'extended', 'Who made the expert decisions.', has(k2k.decidedBy), has(k2k.decidedBy) ? `Decided by: ${k2k.decidedBy}.` : 'Not stated yet.');
  // 4 Selection
  add(4, 'minimum', 'The threshold used, the number of keywords it kept and the reason for choosing it.', threshold ? (has(k2k.thresholdReason) ? true : 'partly') : false, threshold ? `Minimum occurrences ${threshold.minOcc}, ${threshold.terms} keywords kept. ${has(k2k.thresholdReason) ? 'Reason written.' : 'No reason written yet.'}` : '');
  add(4, 'extended', 'Whether the main clusters remained stable when the threshold was raised or lowered.', !!threshold?.checked, threshold?.checked ? `Checked at other thresholds (lowest ARI ${Number.isFinite(threshold.minAri) ? threshold.minAri.toFixed(2) : '–'}).` : 'Open this stage to run the check.');
  add(4, 'extended', 'Results of any alternative selection measure (e.g., TF-KAI).', selectionRun ? true : 'partly', selectionRun ? 'A specificity measure was run against a reference set.' : 'Add a reference set on this stage to run one.');
  // 5 Representation
  add(5, 'minimum', 'The type of network (e.g., keyword co-occurrence or article-based).', true, `Keyword co-occurrence network${k2k.articleNetworkUsed ? ', with an article-based network as a check' : ''}.`);
  add(5, 'minimum', 'Whether and how search terms were removed, including those inside compound keywords.', k2k.searchTerms?.length ? (has(k2k.searchTermsDecision) ? true : 'partly') : false, k2k.searchTerms?.length ? `Search terms entered: ${k2k.searchTerms.join(', ')}. ${has(k2k.searchTermsDecision) ? `Decision: ${k2k.searchTermsDecision}.` : 'No decision recorded.'}` : 'No search terms entered.');
  add(5, 'extended', 'An audit trail that lists the documents behind each node and cluster.', !!audit, audit ? `Audit trail ready for ${audit.docRows.length} documents; export it on this stage.` : '');
  // 6 Interpretation
  add(6, 'minimum', 'What the map can and cannot show.', has(k2k.limits), has(k2k.limits) ? 'Written.' : 'Not written yet.');
  add(6, 'minimum', "A statement that cluster labels are the authors' interpretation.", !!k2k.labelsStatement, k2k.labelsStatement ? 'Included in the methods text.' : 'Not included yet.');
  add(6, 'extended', 'How cluster labels were checked against document content.', labelsChecked.total ? (labelsChecked.checked === labelsChecked.total ? true : labelsChecked.checked ? 'partly' : false) : false, `${labelsChecked.checked} of ${labelsChecked.total} cluster labels checked against documents.`);
  add(6, 'extended', 'The agreement between coders on the labels.', has(k2k.labelAgreement), has(k2k.labelAgreement) ? `Agreement: ${k2k.labelAgreement}.` : 'Not stated yet.');
  // 7 Reporting
  add(7, 'minimum', 'A short description of the decisions made at each stage, in the methods section.', true, 'The methods text on this stage is written from what was done here.');
  const pid = /(doi\.org\/|\b10\.\d{4,9}\/|zenodo|osf\.io|data\.mendeley)/i.test(k2k.dataShared || '');
  add(7, 'extended', 'The thesaurus, coded data, analysis scripts and software settings, in an open repository with a persistent identifier.', has(k2k.dataShared) ? (pid ? true : 'partly') : false, has(k2k.dataShared) ? `Shared at: ${k2k.dataShared}.${pid ? '' : ' Add a persistent identifier such as a DOI.'}` : 'Not shared yet. Export the thesaurus, coded data and audit trail here, and the settings file from Report & export.');
  const applies = (i) => claim === 'extended' || i.level === 'minimum';
  const relevant = items.filter((i) => applies(i) && i.status !== 'not needed');
  const met = relevant.filter((i) => i.status === 'met').length;
  return { items: items.map((i) => ({ ...i, applies: applies(i) })), met, total: relevant.length };
}

const FIELD_NAME = { authorKeywords: 'author keywords', indexKeywords: 'index keywords (Keywords Plus or database index terms)', both: 'author and index keywords combined' };
const clean = (t) => String(t || '').trim().replace(/\.$/, '');

/** A methods paragraph for the keyword analysis, written from what was done, in the order of the K2K stages. */
export function k2kMethodsText(ctx) {
  const { k2k = {}, field, coverage, thesaurus, threshold, coded, labelsChecked } = ctx;
  const p = [];
  p.push('Keyword analysis followed the seven stages of the K2K framework (Pham, Luong, & Hoang, under review).');
  // 1 Input
  p.push(`We used ${FIELD_NAME[field] || field}${k2k.fieldReason ? ` because ${clean(k2k.fieldReason).replace(/^because\s+/i, '')}` : ''}.${coverage ? ` ${coverage.missing} of ${coverage.documents} records (${(coverage.missingShare * 100).toFixed(1)}%) had no keywords in this field${coverage.missing && k2k.missingHandled ? `; ${clean(k2k.missingHandled)}` : ''}.` : ''}${k2k.addedKeywordsStated ? ` ${clean(k2k.addedKeywordsStated)}.` : ''}`);
  // 2 Enrichment
  if (coded?.types?.length) p.push(`We added researcher-coded keywords for ${coded.types.join(' and ')}${k2k.codedFrom ? `, coded from ${clean(k2k.codedFrom)}` : ''}.${k2k.codingRules ? ` ${clean(k2k.codingRules)}.` : ''}${coded.kappa != null ? ` Two coders agreed on ${(coded.agreement * 100).toFixed(0)}% of the documents they both coded (Cohen's kappa ${coded.kappa.toFixed(2)})${k2k.disagreements ? `; ${clean(k2k.disagreements)}` : ''}.` : ''}${coded.combined ? ` Coded keywords were linked to database keywords in a two-mode analysis by ${coded.combined}.` : ''}`);
  else if (k2k.noCodedStated) p.push('No researcher-coded keywords were added.');
  // 3 Standardization
  if (thesaurus.merges.length) {
    const direct = thesaurus.tierCounts['direct synonym'] || 0;
    const spell = thesaurus.tierCounts['spelling variant'] || 0;
    const near = thesaurus.tierCounts['near-synonym'] || 0;
    p.push(`Keywords were standardized with a thesaurus of ${thesaurus.merges.length} merges (${spell} spelling or form variants, ${direct} direct synonyms and ${near} near-synonyms merged only where the difference did not matter for the review's purpose)${(thesaurus.removed || []).length ? ` and ${thesaurus.removed.length} removed terms` : ''}${k2k.mergeRules ? `; ${clean(k2k.mergeRules)}` : ''}. The thesaurus covered ${(thesaurus.occurrenceShare * 100).toFixed(1)}% of keyword occurrences.${k2k.restructuring ? ` ${clean(k2k.restructuring)}.` : ''}${k2k.decidedBy ? ` Merging decisions were made by ${clean(k2k.decidedBy)}.` : ''}`);
  } else p.push('No thesaurus was applied.');
  // 4 Selection
  if (threshold) p.push(`${threshold.capped && threshold.termsAbove ? `The map kept the ${threshold.terms} most frequent of the ${threshold.termsAbove} keywords with at least ${threshold.minOcc} occurrences` : `The map kept keywords with at least ${threshold.minOcc} occurrences (${threshold.terms} keywords)`}${k2k.thresholdReason ? `, because ${clean(k2k.thresholdReason)}` : ''}.${threshold.checked ? ` The main clusters were compared at lower and higher thresholds (lowest adjusted Rand index ${Number.isFinite(threshold.minAri) ? threshold.minAri.toFixed(2) : 'not available'}).` : ''}`);
  // 5 Representation
  p.push(`We mapped a keyword co-occurrence network${k2k.articleNetworkUsed ? ' and checked it against an article-based network in which documents sharing keywords are linked' : ''}.${k2k.searchTerms?.length ? ` Search terms (${k2k.searchTerms.join(', ')}) ${clean(k2k.searchTermsDecision) || 'were checked as nodes and inside compound keywords'}.` : ''} An audit trail lists the documents behind each node and cluster.`);
  // 6 Interpretation
  if (k2k.labelsStatement) p.push("Cluster labels are the authors' interpretation.");
  if (labelsChecked.total) p.push(`${labelsChecked.checked} of ${labelsChecked.total} cluster labels were checked against the documents in each cluster${k2k.labelAgreement ? ` (${clean(k2k.labelAgreement)})` : ''}.`);
  if (k2k.limits) p.push(`The map cannot show ${clean(k2k.limits).replace(/^the map cannot show\s+/i, '')}.`);
  // 7 Reporting
  if (k2k.dataShared) p.push(`The thesaurus, coded data, audit trail and software settings are available at ${clean(k2k.dataShared)}.`);
  return p.filter(Boolean).join(' ');
}
