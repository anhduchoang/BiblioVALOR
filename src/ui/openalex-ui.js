// The "Search OpenAlex" card on the Upload screen. Off until OpenAlex is turned on in Settings.
import { h, card, field } from './dom.js';
import { store, addFile } from './state.js';
import { openAlexConfig } from './connections.js';
import { SEARCH_FIELDS, WORK_TYPES, countWorks, fetchWorks, resolveReferences, worksToText, describeSearch } from '../core/openalex.js';

export function openAlexCard(go) {
  const conn = openAlexConfig();
  if (!conn)
    return card('Search OpenAlex',
      h('p', { class: 'muted' }, 'You can also search OpenAlex, a free open index of scholarly works, and import the results here. It needs an internet connection, so it is off until you turn it on.'),
      h('button', { class: 'btn small ghost', onclick: () => go('settings') }, 'Set it up in Settings'));
  const q = (store.state.settings.openalexQuery ||= { query: '', field: 'title_and_abstract', yearFrom: '', yearTo: '', types: ['article', 'review'], language: '', extraFilter: '', max: 500, resolveRefs: true });
  const save = () => store.save();
  const status = h('p', { class: 'muted small', role: 'status' });
  let controller = null;
  const txt = (key, attrs = {}) => h('input', { value: q[key] ?? '', ...attrs, onchange: (e) => { q[key] = e.target.value.trim(); save(); } });
  const types = h('div', { class: 'checks' }, WORK_TYPES.map(([v, t]) => h('label', {}, h('input', { type: 'checkbox', checked: q.types.includes(v), onchange: (e) => { q.types = e.target.checked ? [...new Set([...q.types, v])] : q.types.filter((x) => x !== v); save(); } }), t)));
  const fetchFn = (u, i) => fetch(u, i);
  const countBtn = h('button', { class: 'btn small', onclick: async () => {
    if (!q.query && !q.extraFilter) return (status.textContent = 'Type search terms first.');
    status.textContent = 'Counting…';
    try {
      const n = await countWorks(q, conn, fetchFn);
      status.textContent = `${n.toLocaleString()} works match. ${n > q.max ? `The import will take the first ${q.max} (raise the limit, or narrow the search).` : ''}`;
    } catch (err) {
      status.textContent = err.message;
    }
  } }, 'Count');
  const importBtn = h('button', { class: 'btn small primary', onclick: async () => {
    if (!q.query && !q.extraFilter) return (status.textContent = 'Type search terms first.');
    controller = new AbortController();
    importBtn.disabled = true;
    cancelBtn.hidden = false;
    try {
      const { works, total } = await fetchWorks(q, conn, fetchFn, { max: Math.max(1, Math.min(10000, +q.max || 500)), signal: controller.signal, onProgress: (a, b) => (status.textContent = `Downloading ${a} of ${b} works…`) });
      let refs = {};
      if (q.resolveRefs && works.length) {
        status.textContent = 'Looking up the most cited references…';
        refs = await resolveReferences(works, conn, fetchFn, { signal: controller.signal, onProgress: (a, b) => (status.textContent = `Looking up cited references ${a} of ${b}…`) });
      }
      const today = new Date().toISOString().slice(0, 10);
      const f = addFile(`OpenAlex search ${today}.json`, worksToText(works, refs));
      f.searchString = `OpenAlex: ${describeSearch(q)}`;
      f.exportDate = today;
      f.searchCount = total;
      save();
      go('upload');
    } catch (err) {
      status.textContent = err?.name === 'AbortError' ? 'Import cancelled.' : err.message;
    } finally {
      importBtn.disabled = false;
      cancelBtn.hidden = true;
    }
  } }, 'Import');
  const cancelBtn = h('button', { class: 'btn small ghost', hidden: true, onclick: () => controller?.abort() }, 'Cancel');
  return card('Search OpenAlex',
    h('p', { class: 'muted' }, 'Search terms and filters go to api.openalex.org when you press Count or Import. Records arrive as one more file below and are merged with your other exports.'),
    h('div', { class: 'grid2' },
      field('Search terms', txt('query', { placeholder: '"teacher noticing" OR "professional vision"' }), 'Use quotes for phrases, and AND, OR, NOT in capitals.'),
      field('Search in', h('select', { onchange: (e) => { q.field = e.target.value; save(); } }, SEARCH_FIELDS.map(([v, t]) => h('option', { value: v, selected: q.field === v }, t)))),
      field('From year', txt('yearFrom', { type: 'number', min: 1900, max: 2100, placeholder: 'any' })),
      field('To year', txt('yearTo', { type: 'number', min: 1900, max: 2100, placeholder: 'any' })),
      field('Language code', txt('language', { placeholder: 'en, vi … (empty for all)' })),
      field('Most records to import', txt('max', { type: 'number', min: 1, max: 10000 }), 'Large imports take a minute; OpenAlex limits how fast pages can be fetched.'),
    ),
    field('Document types (none ticked: all)', types),
    h('details', {}, h('summary', {}, 'Advanced'),
      field('Extra OpenAlex filter', txt('extraFilter', { placeholder: 'e.g. primary_topic.field.id:33' }), 'Added as written to the filter, for options this form does not have.'),
      h('label', { class: 'checks' }, h('input', { type: 'checkbox', checked: !!q.resolveRefs, onchange: (e) => { q.resolveRefs = e.target.checked; save(); } }), 'Look up the 300 most cited references, so co-citation maps show author and year instead of OpenAlex ids')),
    h('div', { class: 'row' }, countBtn, importBtn, cancelBtn),
    status,
    h('p', { class: 'muted small' }, 'OpenAlex has no author keywords; its keywords are assigned by machine. Say so in the methods if you use them in a keyword map.'),
  );
}
