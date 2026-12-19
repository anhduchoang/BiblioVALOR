// Save the whole session as one project file and open it again later, on this or another computer.
import { h, download } from './dom.js';
import { store, loadState } from './state.js';
import { toProject, fromProject } from '../core/export.js';

export function projectFileName() {
  const t = (store.state.project.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  const d = new Date().toISOString().slice(0, 10);
  return `${t || 'bibliovalor-project'}-${d}.bibliovalor.json`;
}

export function saveProject() {
  download(projectFileName(), toProject(store.state), 'application/json');
}

/** Replace the current work with a saved project. Throws with a readable message if the file is not one. */
export function openProjectText(text) {
  let data;
  try {
    data = fromProject(text);
  } catch (err) {
    throw new Error(err instanceof SyntaxError ? 'This file is not a BiblioVALOR project (it is not valid JSON).' : err.message);
  }
  // eslint-disable-next-line no-unused-vars
  const { app, version, savedAt, ...rest } = data;
  store.state = loadState(rest);
  store.changed('files');
  return { savedAt, files: store.state.files.length, records: store.state.files.reduce((t, f) => t + f.records.length, 0) };
}

/** Save and Open buttons. onOpened(info) runs after a project was opened. */
export function projectButtons(onOpened, { compact = false } = {}) {
  const msg = h('span', { class: compact ? 'topmsg' : 'muted small', role: 'status' });
  const input = h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', 'aria-label': 'Choose a project file', onchange: async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const info = openProjectText(await f.text());
      msg.textContent = `Opened: ${info.records} records${info.savedAt ? `, saved ${info.savedAt.slice(0, 10)}` : ''}.`;
      onOpened?.(info);
    } catch (err) {
      msg.textContent = err.message;
    }
  } });
  const cls = compact ? 'btn small topbtn' : 'btn small';
  return h('span', { class: compact ? 'topactions' : 'row' },
    h('button', { class: cls, title: 'Save data, settings, notes and map edits as one file', onclick: () => {
      saveProject();
      msg.textContent = 'Project file saved to your downloads.';
      setTimeout(() => (msg.textContent = ''), 4000);
    } }, 'Save project'),
    h('button', { class: `${cls}${compact ? '' : ' ghost'}`, onclick: () => input.click() }, 'Open project'),
    input, msg);
}
