// App state and the data pipeline: files → merge → local citations → cleaning → screening.
// Each stage is cached and recomputed only when something upstream changes.
import { parseFile } from '../core/parsers/index.js';
import { mergeRecords, DEFAULT_PRIORITY } from '../core/merge.js';
import { computeLocalCitations } from '../core/citations.js';
import { applyCleaning } from '../core/clean.js';
import { applyFilters } from '../core/screen.js';
import { DEFAULT_NETWORK } from '../core/network/analysis.js';
import { resetUids } from '../core/model.js';
import { resolvePolicy } from '../core/policy.js';

const KEY = 'bibliovalor-autosave-v1';

export function emptyState() {
  return {
    project: { title: '', questions: '', exportDate: new Date().toISOString().slice(0, 10) },
    files: [],
    decisions: {
      priority: [...DEFAULT_PRIORITY],
      accepted: [],
      rejected: [],
      removed: [], // uids of records the user removed as not real (for example a copy with no authors)
      thesaurus: { keywords: {}, removeKeywords: [], authors: {} },
      filters: [],
      clusterLabels: {},
      notes: {},
      tiers: {},
      labelChecks: {},
      k2k: { fieldReason: '', missingHandled: '', addedKeywordsStated: '', noCodedStated: false, codedFrom: '', disagreements: '', mergeRules: '', restructuring: '', labelsStatement: false, articleNetworkUsed: false, decidedBy: '', thresholdReason: '', searchTerms: [], searchTermsDecision: '', removeSearchTerms: false, comparesContexts: false, codingRules: '', limits: '', labelAgreement: '', dataShared: '', claim: 'minimum' },
    },
    methods: { searchReason: '', wildcards: '', searchDates: '', limits: '', earlyAccess: '', thresholdReason: '', clusterLabelling: '', timeSlices: '', toolsUsed: '', dataAvailability: '', aiText: '' },
    views: { net: {}, labels: {}, visited: [] },
    policy: { name: '', map: {}, table: null, measure: '' },
    coded: { name: '', text: '' },
    refNames: {}, // OpenAlex work id -> reference string, looked up so cited works show author and year
    refNamesMissing: [], // OpenAlex ids that the lookup did not find, so they are not asked again
    reference: { name: '', text: '' },
    settings: {
      coword: { ...DEFAULT_NETWORK },
      coauthor: { level: 'authors', minDocs: 1, topN: 150, resolution: 1, seed: 1 },
      rising: { slices: 3, minDocs: 2 },
      stability: { seeds: 10, bootstraps: 20 },
      evolution: { cuts: null, minOcc: 2, topN: 60, minInclusion: 0.1 },
      factorial: { field: 'authorKeywords', minOcc: 5, topN: 40, k: 3 },
      cocitation: { minCitations: 3, topN: 60, resolution: 1, seed: 1 },
      coupling: { unit: 'documents', topN: 60, minShared: 1, normalization: 'salton', resolution: 1, seed: 1 },
      historiograph: { topN: 30 },
      worldmap: { minPair: 1, maxLinks: 40 },
      impact: { level: 'both', link: false, linkShare: 0.3, minDocs: 2, normalisation: 'rank', aggregation: 'arithmetic', weights: null, scopeOn: false, scopeTerms: '', top: 10 },
      enrichment: { type: '', typeB: '' },
      display: { palette: 'bibliovalor', width: 'single', widthMm: 85, dpi: 300, format: 'png', background: 'white' },
    },
  };
}

const LIST_FIELDS = ['authors', 'authorsFull', 'authorKeywords', 'indexKeywords', 'references', 'affiliations', 'countries', 'institutions', 'orcids', 'authorAffiliations', 'sources'];

/** Bring a record saved by an older version up to the current shape. */
export function upgradeRecord(r) {
  const out = { ...r };
  for (const k of LIST_FIELDS) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.sources.length && out.db) out.sources = [out.db];
  if (!out.tcBySource || typeof out.tcBySource !== 'object') out.tcBySource = {};
  if (!out.provenance || typeof out.provenance !== 'object') out.provenance = {};
  if (!Number.isFinite(out.tc)) out.tc = 0;
  return out;
}

/** Fill a saved state (autosave or project file) with defaults for anything added since it was saved. */
export function loadState(s) {
  const e = emptyState();
  const st = { ...e, ...s, views: { ...e.views, ...(s.views || {}) }, methods: { ...e.methods, ...(s.methods || {}) }, decisions: { ...e.decisions, ...s.decisions, k2k: { ...e.decisions.k2k, ...(s.decisions?.k2k || {}) } }, settings: { ...e.settings, ...s.settings } };
  // Work saved by an older version may lack fields added since: fill them so the pipeline runs.
  st.files = (st.files || []).map((f) => ({ warnings: [], ...f, records: (f.records || []).map(upgradeRecord) }));
  for (const k of Object.keys(e.settings)) st.settings[k] = { ...e.settings[k], ...(st.settings[k] || {}) };
  return st;
}

export const store = {
  state: emptyState(),
  version: 0,
  cache: {},
  listeners: new Set(),
  results: {}, // validation results, cleared when data changes
  changed(stage = 'files') {
    this.version++;
    const order = ['files', 'merge', 'clean', 'screen', 'analysis'];
    const from = order.indexOf(stage);
    for (const s of order.slice(Math.max(0, from))) delete this.cache[s];
    this.results = {};
    this.save();
    this.listeners.forEach((f) => f());
  },
  save() {
    try {
      const s = this.state;
      const light = { ...s, files: s.files.map((f) => ({ ...f, text: undefined })) };
      localStorage.setItem(KEY, JSON.stringify(light));
    } catch {}
  },
  restore() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      this.state = loadState(JSON.parse(raw));
      return this.state.files.length > 0;
    } catch {
      return false;
    }
  },
  reset() {
    this.state = emptyState();
    resetUids();
    try {
      localStorage.removeItem(KEY);
    } catch {}
    this.changed('files');
  },
};

export function exportYear() {
  const d = store.state.project.exportDate;
  const y = d ? parseInt(d.slice(0, 4), 10) : NaN;
  return Number.isFinite(y) ? y : new Date().getFullYear();
}

let fileId = 0;
export function addFile(name, text) {
  const res = parseFile(text, name);
  const id = ++fileId + '-' + Date.now().toString(36);
  for (const r of res.records) r.uid = `${id}:${r.uid}`;
  const f = { id, name, format: res.format, label: res.label, db: res.records[0]?.db || res.label, records: res.records, warnings: res.warnings, searchString: '', exportDate: '', searchCount: null };
  if (res.records.length) store.state.files.push(f);
  store.changed('files');
  return f;
}

export function removeFile(id) {
  store.state.files = store.state.files.filter((f) => f.id !== id);
  store.changed('files');
}

export function merged() {
  if (!store.cache.merge) {
    const every = store.state.files.flatMap((f) => f.records);
    const d = store.state.decisions;
    const gone = new Set(d.removed || []);
    const all = gone.size ? every.filter((r) => !gone.has(r.uid)) : every;
    const m = mergeRecords(all, { priority: d.priority, acceptedPairs: new Set(d.accepted), rejectedPairs: new Set(d.rejected) });
    // Records the user removed stay listed, so they can be restored and counted in the report and PRISMA.
    m.removedRecords = gone.size ? every.filter((r) => gone.has(r.uid)) : [];
    m.report = { ...m.report, read: every.length, removedByUser: m.removedRecords.length };
    store.cache.merge = m;
  }
  return store.cache.merge;
}

export function cleaned() {
  if (!store.cache.clean) {
    const lc = computeLocalCitations(merged().records);
    store.cache.clean = { records: applyCleaning(lc.records, store.state.decisions.thesaurus), citationStats: lc.stats, beforeCleaning: lc.records };
  }
  return store.cache.clean;
}

export function screened() {
  if (!store.cache.screen) store.cache.screen = applyFilters(cleaned().records, store.state.decisions.filters);
  return store.cache.screen;
}

/** Records used by every analysis. */
export function records() {
  return store.state.files.length ? screened().records : [];
}

/** Memoize an analysis result for the current data version. */
export function memo(key, fn) {
  const c = (store.cache.analysis ||= {});
  if (!(key in c)) c[key] = fn();
  return c[key];
}

/**
 * Policy uptake for the current records: values from a filled file (matched by BiblioVALOR id,
 * DOI or title), or an older DOI-to-count map.
 */
export function policyData() {
  const p = store.state.policy || {};
  if (p.table?.rows?.length) {
    const measure = p.measure && p.table.numeric.includes(p.measure) ? p.measure : p.table.numeric[0] || '';
    return memo('policy:' + (p.name || '') + p.table.rows.length + measure, () => ({ name: p.name, measure, numeric: p.table.numeric, columns: p.table.columns, ...resolvePolicy(records(), p.table, measure) }));
  }
  const map = p.map || {};
  const recs = records();
  const matched = recs.filter((r) => r.doi && map[r.doi] != null).length;
  return { name: p.name || '', measure: '', numeric: [], columns: [], map, values: new Map(), matched, unmatched: Math.max(0, Object.keys(map).length - matched), filled: matched };
}
