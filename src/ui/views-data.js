// Screens for preparing data: project, upload, merge, clean, screening and PRISMA.
import { h, card, table, fmt, pct, field, textInput, numberInput, exportButtons, svgEl } from './dom.js';
import { parsePolicyTable } from '../core/policy.js';
import { exportCard } from './policy-ui.js';
import { store, addFile, removeFile, merged, cleaned, screened, exportYear } from './state.js';
import { fieldCompleteness, FORMATS } from '../core/parsers/index.js';
import { suggestMerges, suggestAuthorMerges, yearMismatches, tidyKeyword } from '../core/clean.js';
import { prismaCounts, prismaSvg } from '../core/screen.js';
import { countBy } from '../core/util.js';
import { openProjectText, saveProject } from './project-io.js';
import { openAlexCard } from './openalex-ui.js';
import { xlsxToCsv, isZip } from '../core/xlsx.js';
import { xlsToCsv, isXls } from '../core/xls.js';

export function viewProject(go) {
  const s = store.state;
  const p = s.project;
  const open = h('input', { type: 'file', accept: '.json', class: 'hidden', onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      openProjectText(await f.text());
      go('upload');
    } catch (err) {
      msg.textContent = err.message;
    }
  } });
  const msg = h('p', { class: 'warn' });
  return h('div', {},
    h('img', { class: 'logo', src: 'assets/logo.png', alt: 'BiblioVALOR logo', width: 640, height: 450 }),
    h('h2', {}, 'Project'),
    h('p', { class: 'lede' }, 'BiblioVALOR helps you run a bibliometric analysis and check whether its findings hold. Everything runs in your browser: uploaded files are not stored on external servers.'),
    h('p', {}, 'Please cite: Hoang, A. D. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv. ', h('a', { href: 'https://doi.org/10.48550/arXiv.2612.34500', target: '_blank', rel: 'noopener' }, 'https://doi.org/10.48550/arXiv.2612.34500'), ' ', h('a', { href: '#guide/how-to-cite' }, 'How to cite BiblioVALOR'), ' gives the full reference, the software record and the methods to cite with it.'),
    card('About this review',
      field('Title', textInput(p.title, (v) => { p.title = v; store.save(); }, { placeholder: 'For example: Teacher noticing research, 2000–2025' })),
      field('Research questions', h('textarea', { rows: 3, onchange: (e) => { p.questions = e.target.value; store.save(); } }, p.questions || ''), 'The report repeats them so each result can be read against a question.'),
      field('Date of the data export', h('input', { type: 'date', value: p.exportDate, onchange: (e) => { p.exportDate = e.target.value; store.changed('screen'); } }), 'Used to mark the export year as incomplete, so growth rates and trends leave it out.'),
    ),
    card('Start',
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => go('upload') }, 'Upload your exports'),
        h('button', { class: 'btn', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; msg.textContent = 'Loading the open sample (11 MB)…'; try { await loadOpenSample(); msg.textContent = ''; go('upload'); } catch { msg.textContent = 'The open sample could not be loaded. Check your connection and try again.'; b.disabled = false; } } }, 'Try the open sample'),
        h('button', { class: 'btn', onclick: async (e) => { e.currentTarget.disabled = true; await loadSample(); go('upload'); } }, 'Try the synthetic sample'),
        h('button', { class: 'btn ghost', onclick: () => open.click() }, 'Open a saved project'),
        open,
      ),
      store.state.files.length ? h('p', { class: 'row' }, h('button', { class: 'btn small', onclick: saveProject }, 'Save this project'), h('span', { class: 'muted small' }, 'One file with your data, settings, notes, weights and the edits you made to maps and labels. Open it later with "Open project" at the top. Connection keys are never saved in it.')) : null,
      h('p', { class: 'muted small' }, 'The open sample is real data: 1,834 articles and reviews citing Pashler et al. (2008) on learning styles, from OpenAlex (CC0); please cite Hoang & Hoang (2026), https://doi.org/10.5281/zenodo.25093069. The synthetic sample is made-up data (125 Web of Science and 93 Scopus records) with known answers, so you can see what each check finds.'),
      msg,
      s.files.length ? h('p', {}, h('button', { class: 'btn small ghost', onclick: () => { store.reset(); go('project'); } }, 'Clear all data and start again')) : null,
    ),
  );
}

/** Fetch one of the app's own files as text, giving up after a while so the page never hangs. */
async function getText(path, ms = 15000) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), ms);
  try {
    const res = await fetch(path, ctl ? { signal: ctl.signal } : undefined);
    if (res.ok === false) throw new Error(`${path}: ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export const OPEN_SAMPLE = 'learning-styles-openalex.json';

/** The open sample: real OpenAlex records (CC0), built by scripts/build-learning-styles-sample.py. */
export async function loadOpenSample() {
  const text = await getText(`samples/learning-styles/${OPEN_SAMPLE}`, 120000);
  // The two samples are not mixed: trying the open sample takes the synthetic one out (and its policy
  // and coded-keyword files), and the other way round. Files the user uploaded stay.
  dropSampleFiles(SYNTHETIC_FILES);
  if (!store.state.files.some((f) => f.name === OPEN_SAMPLE)) addFile(OPEN_SAMPLE, text);
  const p = store.state.project;
  if (!p.title || p.title.startsWith('Synthetic sample')) p.title = 'Open sample: works citing Pashler et al. (2008) on learning styles';
  p.exportDate = '2026-12-19';
  const k = store.state.decisions.k2k;
  if (!k.searchTerms.length || k.searchTerms.join('|') === 'mathematics education|teachers') k.searchTerms = ['learning styles'];
  store.changed('screen');
}

const SYNTHETIC_FILES = ['synthetic-wos.txt', 'synthetic-scopus.csv'];

function dropSampleFiles(names) {
  const had = store.state.files.some((f) => names.includes(f.name));
  if (!had) return;
  store.state.files = store.state.files.filter((f) => !names.includes(f.name));
  if (names === SYNTHETIC_FILES) {
    if (store.state.policy?.name === 'synthetic-policy-mentions.csv') store.state.policy = { name: '', map: {}, table: null, measure: '' };
    if (store.state.coded?.name === 'synthetic-coded-keywords.csv') store.state.coded = { name: '', text: '' };
  }
  store.changed('files');
}

export async function loadSample() {
  dropSampleFiles([OPEN_SAMPLE]);
  for (const name of SYNTHETIC_FILES) {
    if (!store.state.files.some((f) => f.name === name)) addFile(name, await getText(`samples/${name}`));
  }
  const pt = store.state.project;
  if (!pt.title || pt.title.startsWith('Open sample')) pt.title = 'Synthetic sample: mathematics teacher education';
  store.state.project.exportDate = '2026-06-30';
  try {
    const pol = await getText('samples/synthetic-policy-mentions.csv');
    store.state.policy = { name: 'synthetic-policy-mentions.csv', map: {}, table: parsePolicyTable(pol), measure: 'policy_mentions' };
    store.state.coded = { name: 'synthetic-coded-keywords.csv', text: await getText('samples/synthetic-coded-keywords.csv') };
    const k = store.state.decisions.k2k;
    if (!k.searchTerms.length || k.searchTerms.join('|') === 'learning styles') k.searchTerms = ['mathematics education', 'teachers'];
  } catch {}
  store.changed('screen');
}

// Messages about the last upload. They live outside the view, because the view is drawn again
// after the files are read and a message kept only on the old page would never be seen.
let uploadNotes = [];
const SUPPORTED = 'Web of Science (plain text or tab-delimited), Scopus (CSV or BibTeX), PubMed, Lens.org CSV, Dimensions CSV, OpenAlex (CSV from openalex.org or JSON), and any of these tables saved as an Excel file (.xlsx or .xls).';

export function viewUpload(go) {
  const s = store.state;
  const input = h('input', { type: 'file', multiple: true, class: 'hidden', onchange: (e) => readFiles(e.target.files) });
  const status = h('div', { class: 'status', role: 'status' }, ...uploadNotes.map((n) => h('p', { class: 'warn' }, n)));
  async function readFiles(list) {
    const notes = [];
    for (const f of list) {
      status.replaceChildren(h('p', { class: 'muted' }, `Reading ${f.name}…`));
      await new Promise((r) => setTimeout(r, 0)); // let the message show before a large file is parsed
      try {
        if (/\.(numbers|ods)$/i.test(f.name)) {
          notes.push(`${f.name} was not added. Save it as .xlsx or CSV and upload it again.`);
          continue;
        }
        const buf = await f.arrayBuffer();
        // an Excel workbook (.xlsx): read its first sheet from the header row on
        // an older Excel workbook (.xls), such as the Web of Science Excel export
        const text = isZip(buf) ? await xlsxToCsv(buf) : isXls(buf) ? xlsToCsv(buf) : new TextDecoder('utf-8').decode(buf);
        const res = addFile(f.name, text);
        if (!res.records.length) notes.push(`${f.name} was not added. ${res.warnings.join(' ')} BiblioVALOR reads ${SUPPORTED}`);
      } catch (err) {
        notes.push(`${f.name} could not be read: ${err?.message || err}. If it is one of the supported formats, please report the problem with the first line of the file.`);
      }
    }
    uploadNotes = notes;
    input.value = '';
    go('upload');
  }
  const drop = h('div', { class: 'drop', onclick: () => input.click(), ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); readFiles(e.dataTransfer.files); } },
    h('strong', {}, 'Drop export files here, or click to choose'),
    h('span', { class: 'muted' }, Object.values(FORMATS).map((f) => f.label).join(' · ') + ' · Excel (.xlsx, .xls) copies of these tables'),
    input,
  );
  const files = s.files.map((f) => card(`${f.name}`,
    h('p', {}, h('strong', {}, f.label), ` · ${f.records.length} records`, ' ', h('button', { class: 'btn small ghost', onclick: () => { removeFile(f.id); go('upload'); } }, 'Remove')),
    f.warnings?.length ? h('ul', { class: 'warnlist' }, f.warnings.map((w) => h('li', {}, w))) : null,
    h('div', { class: 'grid3' },
      field('Search string used', textInput(f.searchString, (v) => { f.searchString = v; store.save(); }, { placeholder: 'TS=("teacher noticing")' })),
      field('Date of this export', h('input', { type: 'date', value: f.exportDate || '', onchange: (e) => { f.exportDate = e.target.value; store.save(); } })),
      field('Records the search page reported', numberInput(f.searchCount ?? '', (v) => { f.searchCount = v; store.save(); }), 'For PRISMA: shows if the export lost records.'),
    ),
  ));
  const comp = s.files.length ? card('How complete each field is', compTable(s.files)) : null;
  return h('div', {},
    h('h2', {}, 'Upload'),
    h('p', { class: 'lede' }, 'Add one or more exports. Files from different databases are merged in the next step. Formats are recognised automatically.'),
    drop, status, openAlexCard(go), ...files, comp,
    s.files.length ? h('div', { class: 'next' }, h('button', { class: 'btn primary', onclick: () => go('merge') }, 'Next: merge and remove duplicates')) : null,
  );
}

function compTable(files) {
  const byDb = {};
  for (const f of files) (byDb[f.db] ||= []).push(...f.records);
  const dbs = Object.keys(byDb);
  const fields = fieldCompleteness(files[0].records).map((x) => x.field);
  const per = Object.fromEntries(dbs.map((d) => [d, Object.fromEntries(fieldCompleteness(byDb[d]).map((x) => [x.field, x.share]))]));
  const rows = fields.map((fl) => ({ field: fl, ...Object.fromEntries(dbs.map((d) => [d, per[d][fl]])) }));
  return table(rows, [{ key: 'field', label: 'Field' }, ...dbs.map((d) => ({ key: d, label: d, num: true, render: (r) => h('span', { class: r[d] < 0.5 ? 'bad' : r[d] < 0.9 ? 'mid' : '' }, pct(r[d])) }))], { limit: 0, name: 'field-completeness' });
}

const pairTicks = new Set();

export function viewMerge(go) {
  if (!store.state.files.length) return needData(go);
  const m = merged();
  const r = m.report;
  const d = store.state.decisions;
  const pending = m.reviewPairs.filter((p) => p.decision === 'not reviewed');
  // accept: true = same paper, false = different papers, null = back to not reviewed.
  const setDecision = (keys, accept) => {
    const ks = new Set(keys);
    d.accepted = d.accepted.filter((k) => !ks.has(k));
    d.rejected = d.rejected.filter((k) => !ks.has(k));
    if (accept !== null) (accept ? d.accepted : d.rejected).push(...ks);
    for (const k of ks) pairTicks.delete(k);
    store.changed('merge');
    go('merge');
  };
  const decide = (key, accept) => setDecision([key], accept);
  // Records that are not real (for example a copy with no authors) can be taken out of the data and restored later.
  const setRemoved = (uids, remove) => {
    const now = new Set(d.removed || []);
    for (const u of uids) remove ? now.add(u) : now.delete(u);
    d.removed = [...now];
    pairTicks.clear();
    store.changed('merge');
    go('merge');
  };
  const byKey = new Map(m.reviewPairs.map((p) => [p.key, p]));
  const removeTicked = (side) => pairTicks.size && setRemoved([...pairTicks].map((k) => byKey.get(k)?.[side]?.uid).filter(Boolean), true);
  // Ticked pairs, for deciding many at once. Ticks are kept while the page is redrawn.
  const allKeys = m.reviewPairs.map((p) => p.key);
  for (const k of [...pairTicks]) if (!allKeys.includes(k)) pairTicks.delete(k);
  const boxes = [];
  const selectAll = h('input', { type: 'checkbox', 'aria-label': 'Select all pairs', onchange: (e) => {
    for (const k of allKeys) e.target.checked ? pairTicks.add(k) : pairTicks.delete(k);
    for (const b of boxes) b.checked = e.target.checked;
    sync();
  } });
  const tickedCount = h('span', { class: 'muted small' });
  const bulk = (label, accept, cls = 'btn small') => h('button', { class: cls, onclick: () => pairTicks.size && setDecision([...pairTicks], accept) }, label);
  const bulkButtons = [bulk('Same paper: merge ticked', true), bulk('Different papers: ticked', false, 'btn small ghost'), bulk('Clear decision on ticked', null, 'btn small ghost'),
    h('button', { class: 'btn small ghost', onclick: () => removeTicked('a') }, 'Remove left record of ticked'),
    h('button', { class: 'btn small ghost', onclick: () => removeTicked('b') }, 'Remove right record of ticked')];
  function sync() {
    const n = allKeys.filter((k) => pairTicks.has(k)).length;
    selectAll.checked = n > 0 && n === allKeys.length;
    selectAll.indeterminate = n > 0 && n < allKeys.length;
    tickedCount.textContent = `${n} of ${allKeys.length} ticked`;
    for (const b of bulkButtons) b.disabled = n === 0;
  }
  const tickBox = (p) => {
    const b = h('input', { type: 'checkbox', checked: pairTicks.has(p.key), 'aria-label': 'Tick this pair', onchange: (e) => {
      e.target.checked ? pairTicks.add(p.key) : pairTicks.delete(p.key);
      sync();
    } });
    boxes.push(b);
    return b;
  };
  const toolbar = h('div', { class: 'row pair-tools' },
    h('label', { class: 'checks' }, selectAll, ' Select all'),
    tickedCount, ...bulkButtons,
    h('button', { class: 'btn small ghost', onclick: () => { pairTicks.clear(); for (const k of allKeys) if (m.reviewPairs.find((p) => p.key === k).decision === 'not reviewed') pairTicks.add(k); for (const [i, b] of boxes.entries()) b.checked = pairTicks.has(allKeys[i]); sync(); } }, 'Tick the ones not reviewed'),
  );
  const pri = d.priority.filter((x) => r.perDatabase[x] != null);
  const move = (i, dir) => {
    const list = d.priority;
    const a = list.indexOf(pri[i]);
    const b = list.indexOf(pri[i + dir]);
    [list[a], list[b]] = [list[b], list[a]];
    store.changed('merge');
    go('merge');
  };
  sync();
  return h('div', {},
    h('h2', {}, 'Merge and remove duplicates'),
    h('div', { class: 'stats' },
      stat(r.read ?? r.input, 'records read'), stat(r.output, 'unique documents'), stat(r.removed, 'duplicates removed'),
      r.removedByUser ? stat(r.removedByUser, 'removed as not real') : null,
      stat(r.matchedAcrossByDoi, 'matched across databases by DOI'), stat(r.matchedAcrossByTitle, 'matched by title'), stat(pending.length, 'pairs to review'),
    ),
    card('Overlap between databases', table(r.overlap, [{ key: 'combo', label: 'Held by' }, { key: 'count', label: 'Documents', num: true }], { limit: 0, name: 'overlap' })),
    r.tcComparison.length ? card('Citation counts where two databases hold the same paper',
      h('p', { class: 'muted' }, 'Databases count citations differently. Rankings by citations can change with the source; the validation module tests this.'),
      table(r.tcComparison, [{ key: 'comparison', label: 'Comparison' }, { key: 'papers', label: 'Papers', num: true }, { key: 'meanFirst', label: 'Mean, first', num: true }, { key: 'meanSecond', label: 'Mean, second', num: true }, { key: 'meanDifference', label: 'Mean difference', num: true }, { key: 'spearman', label: "Spearman's rho", num: true }], { limit: 0, name: 'citation-comparison' })) : null,
    pri.length > 1 ? card('Which database to trust first',
      h('p', { class: 'muted' }, 'When merged records disagree, fields are taken from the first database in this list. Citation counts are kept for each database.'),
      h('ol', { class: 'prio' }, pri.map((db, i) => h('li', {}, db, ' ', i > 0 ? h('button', { class: 'btn small ghost', onclick: () => move(i, -1) }, '↑') : null, i < pri.length - 1 ? h('button', { class: 'btn small ghost', onclick: () => move(i, 1) }, '↓') : null))),
    ) : null,
    card(`Pairs to review (${m.reviewPairs.length})`,
      m.reviewPairs.length ? h('p', { class: 'muted small' }, 'Tick pairs, or use Select all, then decide them together. The buttons on each pair still decide that pair alone.') : null,
      m.reviewPairs.length ? toolbar : null,
      m.reviewPairs.length ? h('div', { class: 'pairs' }, m.reviewPairs.map((p) => h('div', { class: `pair ${p.decision.replace(' ', '-')}` },
        h('div', {}, h('label', { class: 'checks pair-tick' }, tickBox(p)), h('strong', {}, `${(p.similarity * 100).toFixed(0)}% similar title`), p.sameAuthor ? ' · same first author' : ' · different first author', p.sameYear ? ' · same year' : ' · different year', h('span', { class: 'muted' }, ` · ${p.decision}`)),
        h('div', { class: 'grid2' }, recSummary(p.a), recSummary(p.b)),
        h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => decide(p.key, true) }, 'Same paper: merge'), h('button', { class: 'btn small ghost', onclick: () => decide(p.key, false) }, 'Different papers'),
          h('button', { class: 'btn small ghost', title: 'Take the left record out of the data, for example a copy that does not really exist. You can restore it below.', onclick: () => setRemoved([p.a.uid], true) }, 'Remove left'),
          h('button', { class: 'btn small ghost', title: 'Take the right record out of the data, for example a copy that does not really exist. You can restore it below.', onclick: () => setRemoved([p.b.uid], true) }, 'Remove right')),
      ))) : h('p', { class: 'muted' }, 'No uncertain pairs. Every duplicate was matched by DOI or an almost identical title.'),
    ),
    m.removedRecords.length ? card(`Records you removed (${m.removedRecords.length})`,
      h('p', { class: 'muted' }, 'These records are left out of every analysis, the report and the exports. The report and the PRISMA diagram count them as removed before screening. Restore one to bring it back.'),
      h('p', {}, h('button', { class: 'btn small ghost', onclick: () => setRemoved(m.removedRecords.map((x) => x.uid), false) }, 'Restore all')),
      h('div', { class: 'pairs' }, m.removedRecords.map((x) => h('div', { class: 'pair' }, recSummary(x), h('div', { class: 'row' }, h('button', { class: 'btn small ghost', onclick: () => setRemoved([x.uid], false) }, 'Restore'))))),
    ) : null,
    exportCard(go, 'merge', { withPolicy: false }),
    h('div', { class: 'next' }, h('button', { class: 'btn primary', onclick: () => go('clean') }, 'Next: clean keywords and names')),
  );
}

function recSummary(r) {
  const who = r.authors.length ? `${r.authors.slice(0, 3).join(', ')}${r.authors.length > 3 ? ' et al.' : ''}` : null;
  return h('div', { class: 'rec' }, h('div', {}, r.title), h('div', { class: 'muted small' }, who ? `${who} · ` : h('span', { class: 'warn' }, 'No authors · '), `${r.year ?? 'n.d.'} · ${r.source || 'no source'} · ${r.db}${r.doi ? ` · ${r.doi}` : ' · no DOI'}`));
}

function stat(n, label) {
  return h('div', { class: 'stat' }, h('b', {}, fmt(n)), h('span', {}, label));
}

export function needData(go) {
  return h('div', {}, h('p', { class: 'lede' }, 'Upload an export first, or try the synthetic sample.'), h('button', { class: 'btn primary', onclick: () => go('upload') }, 'Go to Upload'));
}

export function viewClean(go) {
  if (!store.state.files.length) return needData(go);
  const th = store.state.decisions.thesaurus;
  const base = cleaned().beforeCleaning;
  const sugg = suggestMerges(base);
  const authorSugg = suggestAuthorMerges(base);
  const accepted = (g) => g.variants.filter((v) => v.term !== g.target).every((v) => th.keywords[tidyKeyword(v.term)] === g.target || th.keywords[v.term] === g.target);
  const toggle = (g, on) => {
    for (const v of g.variants) if (v.term !== g.target) {
      if (on) th.keywords[v.term] = g.target;
      else delete th.keywords[v.term];
    }
    store.changed('clean');
    go('clean');
  };
  const recs = cleaned().records;
  const types = [...countBy(recs.map((r) => r.docType || 'Not given'))].map(([type, n]) => ({ type, n }));
  const mism = yearMismatches(recs);
  const retr = recs.filter((r) => r.retracted);
  const addRemove = h('input', { type: 'text', placeholder: 'For example: education; study' });
  return h('div', {},
    h('h2', {}, 'Clean'),
    h('p', { class: 'lede' }, 'Spelling variants split one idea into several nodes. Accept the merges that are right; nothing changes until you accept it.'),
    card(`Keyword variants (${sugg.length} groups)`,
      sugg.length ? h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => { sugg.forEach((g) => g.variants.forEach((v) => v.term !== g.target && (th.keywords[v.term] = g.target))); store.changed('clean'); go('clean'); } }, 'Accept all'), h('button', { class: 'btn small ghost', onclick: () => { th.keywords = {}; store.changed('clean'); go('clean'); } }, 'Undo all')) : null,
      table(sugg.map((g) => ({ ...g, variantsText: g.variants.map((v) => `${v.term} (${v.count})`).join(', '), ok: accepted(g) })), [
        { key: 'ok', label: 'Merge', render: (g) => h('input', { type: 'checkbox', checked: g.ok, onchange: (e) => toggle(g, e.target.checked) }), noExport: true },
        { key: 'target', label: 'Becomes' },
        { key: 'variantsText', label: 'Variants (occurrences)' },
        { key: 'reasons', label: 'Why', fmt: (v) => (v || []).join(', ') },
      ], { limit: 30, name: 'keyword-thesaurus' }),
    ),
    card('Remove generic terms',
      h('p', { class: 'muted' }, 'Terms that describe every paper (such as the field name) can dominate the map.'),
      h('div', { class: 'row' }, addRemove, h('button', { class: 'btn small', onclick: () => { th.removeKeywords = [...new Set([...th.removeKeywords, ...addRemove.value.split(';').map((x) => tidyKeyword(x)).filter(Boolean)])]; store.changed('clean'); go('clean'); } }, 'Remove')),
      th.removeKeywords.length ? h('p', {}, 'Removed: ', th.removeKeywords.map((k) => h('span', { class: 'chip' }, k, h('button', { class: 'x', onclick: () => { th.removeKeywords = th.removeKeywords.filter((x) => x !== k); store.changed('clean'); go('clean'); }, 'aria-label': `Keep ${k}` }, '×')))) : null,
    ),
    card(`Author name variants (${authorSugg.length})`,
      h('p', { class: 'muted' }, 'Same surname where one set of initials extends the other. These may be one person or two; check before merging.'),
      authorSugg.length ? h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => { authorSugg.forEach((a) => { th.authors[a.variant] = a.target; }); store.changed('clean'); go('clean'); } }, `Select all (${authorSugg.length})`),
        h('button', { class: 'btn small ghost', onclick: () => { authorSugg.forEach((a) => { delete th.authors[a.variant]; }); store.changed('clean'); go('clean'); } }, 'Clear all'),
        h('span', { class: 'muted small' }, `${authorSugg.filter((a) => th.authors[a.variant] === a.target).length} of ${authorSugg.length} selected. Check each pair, and untick any that are two different people.`),
      ) : null,
      authorSugg.length ? table(authorSugg.map((a) => ({ ...a, ok: store.state.decisions.thesaurus.authors[a.variant] === a.target })), [
        { key: 'ok', label: 'Merge', render: (a) => h('input', { type: 'checkbox', checked: a.ok, onchange: (e) => { if (e.target.checked) th.authors[a.variant] = a.target; else delete th.authors[a.variant]; store.changed('clean'); go('clean'); } }), noExport: true },
        { key: 'variant', label: 'Variant' }, { key: 'target', label: 'Becomes' }, { key: 'counts', label: 'Documents', fmt: (v) => v.join(' / ') },
      ], { limit: 20 }) : h('p', { class: 'muted' }, 'None found.'),
    ),
    card('Document types', table(types, [{ key: 'type', label: 'Type' }, { key: 'n', label: 'Documents', num: true }], { limit: 0 }), h('p', { class: 'muted small' }, 'Database labels are harmonised (for example "Article; Early Access" becomes Article). Filter types in Screening.')),
    card(`Early access year differs from issue year (${mism.length})`, mism.length ? table(mism.map((r) => ({ title: r.title, year: r.year, ea: r.earlyAccessYear })), [{ key: 'title', label: 'Title' }, { key: 'ea', label: 'Online', num: true }, { key: 'year', label: 'Issue', num: true }], { limit: 10 }) : h('p', { class: 'muted' }, 'None.'), h('p', { class: 'muted small' }, 'Analyses use the issue year, as the databases do. Very recent online papers may sit in next year.')),
    card(`Retracted or withdrawn (${retr.length})`, retr.length ? table(retr.map((r) => ({ title: r.title, year: r.year })), [{ key: 'title', label: 'Title' }, { key: 'year', label: 'Year', num: true }]) : h('p', { class: 'muted' }, 'None found in titles or document types.')),
    h('div', { class: 'next' }, h('button', { class: 'btn primary', onclick: () => go('screen') }, 'Next: screening and PRISMA')),
  );
}

export function viewScreen(go) {
  if (!store.state.files.length) return needData(go);
  const d = store.state.decisions;
  const recs = cleaned().records;
  const sc = screened();
  const years = recs.map((r) => r.year).filter(Boolean);
  const types = [...new Set(recs.map((r) => r.docType).filter(Boolean))];
  const langs = [...new Set(recs.map((r) => r.language).filter(Boolean))];
  const get = (type) => d.filters.find((f) => f.type === type);
  const set = (type, patch) => {
    const f = get(type);
    if (f) Object.assign(f, patch);
    else d.filters.push({ type, ...patch });
    store.changed('screen');
    go('screen');
  };
  const del = (type) => {
    d.filters = d.filters.filter((f) => f.type !== type);
    store.changed('screen');
    go('screen');
  };
  const yf = get('years') || {};
  const tf = get('docTypes') || { keep: types };
  const lf = get('languages') || { keep: langs };
  const rf = get('retracted');
  const reason = (type, f) => textInput(f?.reason || '', (v) => set(type, { reason: v }), { placeholder: 'Reason (required, goes in the methods)' });
  const files = store.state.files.map((f) => ({ db: f.db, count: f.records.length }));
  const searchCounts = {};
  for (const f of store.state.files) if (f.searchCount != null) searchCounts[f.db] = (searchCounts[f.db] || 0) + f.searchCount;
  const pc = prismaCounts({ files, merge: merged().report, steps: sc.steps, included: sc.records.length, searchCounts });
  const svg = prismaSvg(pc);
  return h('div', {},
    h('h2', {}, 'Screening and PRISMA'),
    h('p', { class: 'lede' }, 'Each filter needs a reason. A filter without a reason is not applied, so every exclusion in the PRISMA diagram can be explained.'),
    card('Publication years',
      h('div', { class: 'grid3' },
        field('From', numberInput(yf.from ?? '', (v) => set('years', { from: v }), { min: Math.min(...years), max: Math.max(...years) })),
        field('To', numberInput(yf.to ?? '', (v) => set('years', { to: v }), { min: Math.min(...years), max: Math.max(...years) })),
        field('Reason', reason('years', yf)),
      ),
      h('p', { class: 'muted small' }, `Data covers ${Math.min(...years)}–${Math.max(...years)}. The export year (${exportYear()}) is incomplete; you can exclude it here or keep it and let charts mark it.`),
      get('years') ? h('button', { class: 'btn small ghost', onclick: () => del('years') }, 'Remove this filter') : null,
    ),
    card('Document types',
      h('div', { class: 'checks' }, types.map((t) => h('label', {}, h('input', { type: 'checkbox', checked: tf.keep.includes(t), onchange: (e) => set('docTypes', { keep: e.target.checked ? [...tf.keep, t] : tf.keep.filter((x) => x !== t) }) }), ` ${t}`))),
      field('Reason', reason('docTypes', get('docTypes'))),
      get('docTypes') ? h('button', { class: 'btn small ghost', onclick: () => del('docTypes') }, 'Remove this filter') : null,
    ),
    langs.length > 1 ? card('Languages',
      h('div', { class: 'checks' }, langs.map((t) => h('label', {}, h('input', { type: 'checkbox', checked: lf.keep.includes(t), onchange: (e) => set('languages', { keep: e.target.checked ? [...lf.keep, t] : lf.keep.filter((x) => x !== t) }) }), ` ${t}`))),
      field('Reason', reason('languages', get('languages'))),
    ) : null,
    card('Retracted papers', h('label', {}, h('input', { type: 'checkbox', checked: !!rf, onchange: (e) => (e.target.checked ? set('retracted', { reason: 'Retracted publications are not valid evidence' }) : del('retracted')) }), ' Exclude retracted or withdrawn papers')),
    sc.steps.some((s) => !s.applied) ? h('p', { class: 'warn' }, 'Some filters are not applied because they have no reason yet.') : null,
    card(`PRISMA flow: ${sc.records.length} documents included`, h('div', { class: 'prisma' }, svgEl(svg)), exportButtons('prisma.svg', () => svg, 'image/svg+xml')),
    h('div', { class: 'next' }, h('button', { class: 'btn primary', onclick: () => go('performance') }, 'Next: performance analysis')),
  );
}
