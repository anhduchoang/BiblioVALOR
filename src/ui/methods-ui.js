// The methods section card on the Report screen: notes to fill in, the text written from the analysis,
// a check against Hoang (2025), Word and text exports, and optional AI wording.
import { h, card, download, exportButtons } from './dom.js';
import { store, records } from './state.js';
import { buildMethods, methodsParagraphs, guideChecklist } from '../core/methods.js';
import { docxSections } from '../core/office.js';
import { aiConfig } from './connections.js';
import { callAI, METHODS_SYSTEM, methodsPrompt } from '../core/ai.js';

const NOTES = [
  ['searchReason', 'Why these search terms', 'For example: the terms combine the two concepts of the review, and were tested against a set of known key papers.'],
  ['wildcards', 'Spelling variants and truncation', 'For example: truncation (behavio*) covered British and American spellings.'],
  ['searchDates', 'Search dates and periods', 'For example: all databases were searched on 3 March 2026, covering 2000–2025.'],
  ['earlyAccess', 'Early access papers', 'For example: early access papers were counted by their online year.'],
  ['limits', 'Limits of the dataset', 'For example: only English-language journal articles indexed in WoS and Scopus were included, which under-represents work from Vietnam.'],
  ['thresholdReason', 'Why this keyword threshold', 'For example: a minimum of 5 occurrences kept the 80 most frequent keywords; clusters held at 4 and 6.'],
  ['clusterLabelling', 'How clusters were labelled', 'For example: two authors read the five most cited papers of each cluster and agreed on its label.'],
  ['timeSlices', 'Why these time slices', 'For example: the periods follow the 2008 and 2016 curriculum reforms.'],
  ['toolsUsed', 'Other tools and versions', 'For example: maps were redrawn in VOSviewer 1.6.20.'],
  ['dataAvailability', 'Data availability', 'For example: the records and the BiblioVALOR project file are available at OSF (link).'],
];

const STATUS = { done: ['Covered', 'holds'], todo: ['Needs your note', 'check'], discuss: ['For the results', 'neutral'], na: ['Not used', 'neutral'] };

/** Everything the methods text needs, from the current state. base: reportContext() result. */
export function methodsContext(base) {
  const s = store.state;
  const peek = (key) => store.cache.analysis?.[key];
  const recs = records();
  return {
    ...base,
    notes: s.methods || {},
    visited: s.views?.visited || [],
    settings: s.settings,
    results: {
      coword: base.network,
      cocitation: peek('cocitation:' + JSON.stringify(s.settings.cocitation)),
      coupling: peek('coupling:' + JSON.stringify(s.settings.coupling)),
    },
    coverage: recs.length ? recs.filter((r) => r.references.length).length / recs.length : null,
  };
}

export function methodsCard(baseCtx) {
  const notes = (store.state.methods ||= {});
  const body = h('div', {});
  const out = h('div', {});
  function draw() {
    const ctx = methodsContext(baseCtx);
    const m = buildMethods(ctx);
    const items = guideChecklist(ctx);
    const paras = methodsParagraphs(m);
    const text = () => [...m.sections.flatMap((s) => [s.title, ...s.paragraphs, '']), ...(m.references.length ? ['References', ...m.references] : [])].join('\n');
    const counts = { done: 0, todo: 0, discuss: 0 };
    for (const i of items) if (counts[i.status] != null) counts[i.status]++;
    const groups = [...new Set(items.map((i) => i.group))];
    const ai = aiConfig();
    const aiOut = h('div', {});
    const aiStatus = h('p', { class: 'muted small', role: 'status' });
    const drawAi = () => {
      aiOut.replaceChildren?.();
      if (!notes.aiText) return;
      aiOut.append(
        h('p', { class: 'warn small' }, 'Wording suggested by an AI model. Check every number, setting and citation against the text above before you use it.'),
        h('textarea', { rows: 14, class: 'aitext', 'aria-label': 'AI-polished methods text', onchange: (e) => { notes.aiText = e.target.value; store.save(); } }, notes.aiText),
        h('div', { class: 'row' }, exportButtons('methods-ai-polished.txt', () => notes.aiText), h('button', { class: 'btn small ghost', onclick: () => { notes.aiText = ''; store.save(); drawAi(); } }, 'Discard')));
    };
    const els = [
      h('div', { class: 'checkhead' }, h('h4', {}, 'The text'), h('span', { class: 'muted small' }, 'Written from what you did in BiblioVALOR, offline. Your notes below are added where they belong.')),
      ...m.sections.flatMap((s) => [h('h5', { class: 'mhead' }, s.title), ...s.paragraphs.map((p) => h('p', {}, p))]),
      m.references.length ? h('details', {}, h('summary', {}, `References cited (${m.references.length})`), ...m.references.map((r) => h('p', { class: 'ref small' }, r))) : null,
      h('div', { class: 'row' },
        exportButtons('methods.txt', text),
        h('button', { class: 'btn small ghost', onclick: () => download('methods.docx', docxSections(m.sections, { title: 'Method', references: m.references }), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') }, 'Word')),
      h('h4', {}, 'Checked against Hoang (2025)'),
      h('p', { class: 'muted small' }, `The reviewer questions in Tables 2 to 6 of "Evaluating bibliometrics reviews" (Evaluation Review, 2025). ${counts.done} covered, ${counts.todo} need a note or a step, ${counts.discuss} belong in the results or discussion.`),
      ...groups.map((g) => h('div', { class: 'guidegroup' }, h('h5', {}, g), h('ul', { class: 'guidelist' }, items.filter((i) => i.group === g).map((i) => h('li', {},
        h('span', { class: `flag ${STATUS[i.status][1]}` }, STATUS[i.status][0]), ' ', h('span', {}, i.question), i.fix && i.status !== 'done' ? h('span', { class: 'muted small' }, ` ${i.fix}`) : null))))),
      h('h4', {}, 'Polish the wording (optional)'),
      ai
        ? h('div', {}, h('p', { class: 'muted small' }, `Sends only the text above (${paras.join(' ').length.toLocaleString()} characters, no records) to ${ai.provider === 'anthropic' ? `Anthropic (${ai.model})` : `${ai.model} at ${ai.endpoint}`}.`),
          h('button', { class: 'btn small', onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            aiStatus.textContent = 'Waiting for the model…';
            try {
              notes.aiText = await callAI(ai, { system: METHODS_SYSTEM, prompt: methodsPrompt(paras), maxTokens: 6000 });
              store.save();
              aiStatus.textContent = '';
              drawAi();
            } catch (err) {
              aiStatus.textContent = err.message;
            } finally {
              btn.disabled = false;
            }
          } }, 'Polish with AI'), aiStatus, aiOut)
        : h('p', { class: 'muted small' }, 'To have an AI model polish this text, set one up under Settings: Claude with your own API key, or a model on this computer. The text above needs no connection.'),
    ];
    if (out.replaceChildren) out.replaceChildren(...els.filter(Boolean));
    else { out.children = []; out.append(...els.filter(Boolean)); }
    drawAi();
  }
  const form = h('details', { class: 'methodnotes', open: true },
    h('summary', {}, 'Notes only you can give (each one fills a reviewer question)'),
    h('div', { class: 'grid2' }, NOTES.map(([k, label, ph]) => h('label', { class: 'field' }, h('span', { class: 'lab' }, label),
      h('textarea', { rows: 2, placeholder: ph, onchange: (e) => { notes[k] = e.target.value; store.save(); draw(); } }, notes[k] || '')))));
  body.append(form, out);
  draw();
  return card('Methods section', body);
}
