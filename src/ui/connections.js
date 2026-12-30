// Settings for optional outside services (OpenAlex, an AI model). Off until the user turns them on.
// Kept only in this browser, apart from the saved work, and never written into project files.
const KEY = 'bibliovalor-connections-v1';

const DEFAULTS = {
  openalex: { enabled: false, email: '', apiKey: '' },
  // Names of cited works listed only by OpenAlex id: looked up by default, since only public ids are sent
  citedNames: { enabled: true },
  ai: { enabled: false, provider: 'anthropic', endpoint: '', model: '', apiKey: '', remember: true },
};

let memoryOnly = null; // keys the user chose not to store on disk

export function getConnections() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {}
  const c = { openalex: { ...DEFAULTS.openalex, ...(saved.openalex || {}) }, citedNames: { ...DEFAULTS.citedNames, ...(saved.citedNames || {}) }, ai: { ...DEFAULTS.ai, ...(saved.ai || {}) } };
  if (memoryOnly && !c.ai.remember) c.ai.apiKey = memoryOnly;
  return c;
}

export function setConnections(c) {
  const copy = JSON.parse(JSON.stringify(c));
  if (!copy.ai.remember) {
    memoryOnly = copy.ai.apiKey;
    copy.ai.apiKey = '';
  } else memoryOnly = null;
  try {
    localStorage.setItem(KEY, JSON.stringify(copy));
  } catch {}
}

export function forgetConnections() {
  memoryOnly = null;
  try {
    // "turn off" includes the name lookup, which is otherwise on by default
    localStorage.setItem(KEY, JSON.stringify({ citedNames: { enabled: false } }));
  } catch {}
}

/** Settings for looking up names of cited OpenAlex works, or null when the user turned it off. */
export function citedNamesConfig() {
  const c = getConnections();
  if (!c.citedNames.enabled) return null;
  return { email: c.openalex.email, apiKey: c.openalex.apiKey };
}

export const AI_PROVIDERS = [
  ['anthropic', 'Claude (Anthropic API, your own key)'],
  ['openai', 'OpenAI-compatible: OpenAI, or a model on this computer (Ollama, LM Studio)'],
];

export const AI_DEFAULTS = {
  anthropic: { endpoint: 'https://api.anthropic.com/v1/messages', model: 'claude-opus-5-5' },
  openai: { endpoint: 'http://localhost:11434/v1', model: 'llama3.1' },
};

/** The AI settings with defaults filled in, or null when AI is off or incomplete. */
export function aiConfig() {
  const { ai } = getConnections();
  if (!ai.enabled) return null;
  const d = AI_DEFAULTS[ai.provider] || AI_DEFAULTS.anthropic;
  const cfg = { provider: ai.provider, endpoint: ai.endpoint || d.endpoint, model: ai.model || d.model, apiKey: ai.apiKey };
  if (cfg.provider === 'anthropic' && !cfg.apiKey) return null;
  return cfg;
}

export function openAlexConfig() {
  const { openalex } = getConnections();
  return openalex.enabled ? openalex : null;
}
