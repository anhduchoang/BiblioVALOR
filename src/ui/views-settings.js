// Settings: the project file, chart colours, and optional connections to outside services.
// BiblioVALOR works fully without any connection; each one stays off until it is set up here.
import { h, card, field } from './dom.js';
import { store } from './state.js';
import { PALETTES, setPalette } from './charts.js';
import { projectButtons } from './project-io.js';
import { getConnections, setConnections, forgetConnections, AI_PROVIDERS, AI_DEFAULTS } from './connections.js';
import { countWorks } from '../core/openalex.js';
import { callAI } from '../core/ai.js';

export function viewSettings(go) {
  const conn = getConnections();
  const save = () => setConnections(conn);
  const disp = (store.state.settings.display ||= {});
  const input = (value, onchange, attrs = {}) => h('input', { value: value ?? '', onchange: (e) => onchange(e.target.value.trim()), ...attrs });
  const tick = (label, checked, onchange) => h('label', { class: 'netctl tick' }, h('input', { type: 'checkbox', checked: !!checked, onchange: (e) => onchange(e.target.checked) }), h('span', {}, label));

  // palette swatches
  const swatches = (colors) => h('span', { class: 'swatches' }, colors.map((c) => h('i', { style: { background: c } })));
  const paletteCard = card('Chart colours',
    h('p', { class: 'muted' }, 'Cluster colours in every chart and map. The colour-blind safe sets keep clusters apart for readers with red–green colour blindness; viridis keeps its order in greyscale print.'),
    h('div', { class: 'palettes' }, Object.entries(PALETTES).map(([k, p]) => h('label', { class: `palette${(disp.palette || 'bibliovalor') === k ? ' on' : ''}` },
      h('input', { type: 'radio', name: 'palette', value: k, checked: (disp.palette || 'bibliovalor') === k, onchange: () => { disp.palette = k; setPalette(k); store.save(); go('settings'); } }),
      h('span', {}, p.label), swatches(p.colors)))),
  );

  // OpenAlex
  const oa = conn.openalex;
  const oaStatus = h('p', { class: 'muted small', role: 'status' });
  const oaCard = card('OpenAlex (search and import records)',
    h('p', {}, 'OpenAlex is a free, open index of scholarly works. When this is on, the Upload screen can search it and import the results, so a review can start without a Scopus or Web of Science export. Searches go from this computer to api.openalex.org only when you press Count or Import.'),
    tick('Use OpenAlex', oa.enabled, (v) => { oa.enabled = v; save(); go('settings'); }),
    oa.enabled ? h('div', { class: 'grid2' },
      field('Your email (optional)', input(oa.email, (v) => { oa.email = v; save(); }, { type: 'email', placeholder: 'name@university.edu', autocomplete: 'email' }), 'OpenAlex asks for an email so it can contact heavy users; it gives faster, more reliable service.'),
      field('OpenAlex API key (optional)', input(oa.apiKey, (v) => { oa.apiKey = v; save(); }, { type: 'password', autocomplete: 'off', placeholder: 'Only if you have one' }), 'For higher daily limits. Kept on this computer only.'),
    ) : null,
    oa.enabled ? h('p', { class: 'row' }, h('button', { class: 'btn small', onclick: async (e) => {
      e.currentTarget.disabled = true;
      oaStatus.textContent = 'Checking…';
      try {
        const n = await countWorks({ query: 'bibliometric analysis', field: 'title_and_abstract' }, oa, (u, i) => fetch(u, i));
        oaStatus.textContent = `Connected: OpenAlex found ${n.toLocaleString()} works for a test search.`;
      } catch (err) {
        oaStatus.textContent = err.message;
      } finally {
        e.currentTarget && (e.currentTarget.disabled = false);
      }
    } }, 'Test the connection'), h('button', { class: 'btn small ghost', onclick: () => go('upload') }, 'Go to Upload')) : null,
    oaStatus,
  );

  // Names of cited works
  const names = conn.citedNames;
  const namesCard = card('Names of cited works (OpenAlex)',
    h('p', {}, 'OpenAlex lists the works a paper cites by id (such as W2115375295), not by author and year. When this is on, the co-citation screen looks up the authors and years of the cited works it shows, so the map is labelled by name. Only those ids go to api.openalex.org, never your records. The names are kept with your project, so each id is looked up once.'),
    tick('Look up names of cited works automatically', names.enabled, (v) => { names.enabled = v; save(); go('settings'); }),
  );

  // AI
  const ai = conn.ai;
  const d = AI_DEFAULTS[ai.provider] || AI_DEFAULTS.anthropic;
  const aiStatus = h('p', { class: 'muted small', role: 'status' });
  const aiCard = card('AI writing assistant (optional)',
    h('p', {}, 'The Report screen always writes the methods text itself, offline. If you set up a model here, it can also polish that text. Only the methods text is sent, never your records. You can use Claude with your own Anthropic API key, or a model that runs on this computer (Ollama, LM Studio) or another OpenAI-compatible service.'),
    tick('Use an AI model', ai.enabled, (v) => { ai.enabled = v; save(); go('settings'); }),
    ai.enabled ? h('div', { class: 'grid2' },
      field('Service', h('select', { onchange: (e) => { ai.provider = e.target.value; ai.endpoint = ''; ai.model = ''; save(); go('settings'); } }, AI_PROVIDERS.map(([v, t]) => h('option', { value: v, selected: ai.provider === v }, t)))),
      field('Model', input(ai.model, (v) => { ai.model = v; save(); }, { placeholder: d.model }), ai.provider === 'anthropic' ? 'Leave empty for Claude Opus 5.5 (claude-opus-5-5).' : 'The model name your server uses, for example llama3.1 or qwen2.5.'),
      field('Address', input(ai.endpoint, (v) => { ai.endpoint = v; save(); }, { placeholder: d.endpoint }), ai.provider === 'anthropic' ? 'Leave empty unless your organisation uses a proxy.' : 'For Ollama: http://localhost:11434/v1. For LM Studio: http://localhost:1234/v1. Your server must allow requests from this page (CORS).'),
      field(ai.provider === 'anthropic' ? 'Anthropic API key' : 'API key (if the service needs one)', input(ai.apiKey, (v) => { ai.apiKey = v; save(); }, { type: 'password', autocomplete: 'off', placeholder: ai.provider === 'anthropic' ? 'sk-ant-…' : 'Not needed for a local model' }), ai.provider === 'anthropic' ? 'Create one at console.anthropic.com. Use is billed to your Anthropic account.' : null),
      tick('Remember the key on this computer', ai.remember, (v) => { ai.remember = v; save(); }),
    ) : null,
    ai.enabled ? h('p', { class: 'row' }, h('button', { class: 'btn small', onclick: async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      aiStatus.textContent = 'Asking the model…';
      try {
        const cfg = { provider: ai.provider, endpoint: ai.endpoint || d.endpoint, model: ai.model || d.model, apiKey: ai.apiKey };
        const text = await callAI(cfg, { prompt: 'Reply with the single word: ready', maxTokens: 50 });
        aiStatus.textContent = `Connected to ${cfg.model}: "${text.slice(0, 60)}"`;
      } catch (err) {
        aiStatus.textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    } }, 'Test the connection')) : null,
    aiStatus,
  );

  return h('div', {},
    h('h2', {}, 'Settings and connections'),
    h('p', { class: 'lede' }, 'BiblioVALOR runs on your computer and works fully offline. Outside services are optional and stay off until you turn them on here.'),
    card('Project file',
      h('p', { class: 'muted' }, 'Save everything (records, settings, notes, weights, and the edits made to maps and labels) as one file, and open it later on this or another computer. The project file never contains the keys below.'),
      projectButtons(() => go('upload'))),
    paletteCard,
    oaCard,
    namesCard,
    aiCard,
    card('What leaves this computer',
      h('ul', {},
        h('li', {}, 'Your files and records stay in this browser. Work is saved in the browser\'s storage and in project files you save.'),
        h('li', {}, oa.enabled ? 'OpenAlex is on: your search terms and filters go to api.openalex.org when you press Count or Import.' : 'OpenAlex search is off.'),
        h('li', {}, names.enabled ? 'Names of cited works: the OpenAlex ids of cited works shown on the co-citation map go to api.openalex.org, to get their authors and years.' : 'Looking up names of cited works is off.'),
        h('li', {}, ai.enabled ? `The AI assistant is on: the methods text (not the records) goes to ${ai.provider === 'anthropic' ? 'Anthropic' : ai.endpoint || d.endpoint} when you press Polish.` : 'The AI assistant is off.'),
        h('li', {}, 'Keys are kept only in this browser, outside the saved work and project files.'),
      ),
      h('p', {}, h('button', { class: 'btn small ghost', onclick: () => { forgetConnections(); go('settings'); } }, 'Turn off and forget all connections'))),
  );
}
