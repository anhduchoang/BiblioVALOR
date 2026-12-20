// Optional AI wording, through a model the user configures: Claude with their own Anthropic API key,
// or any OpenAI-compatible endpoint (OpenAI, or a model running on their own computer such as
// Ollama or LM Studio). Plain fetch, because the app has no build step or dependencies.
// Only the text the caller passes is sent; the records never leave the computer.

const FALLBACK_MODELS = /^claude-(fable|mythos|opus|sonnet)-5/;

/** The HTTP request for a provider. cfg: {provider, endpoint, model, apiKey} */
export function aiRequest(cfg, { system = '', prompt, maxTokens = 4000 }) {
  if (cfg.provider === 'anthropic') {
    const body = { model: cfg.model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }] };
    if (system) body.system = system;
    const headers = {
      'content-type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2026-10-21',
      // the request goes straight from this page to Anthropic with the user's own key
      'anthropic-dangerous-direct-browser-access': 'true',
    };
    // On models that support it, a declined request is retried on a suitable fallback model.
    if (FALLBACK_MODELS.test(cfg.model)) {
      headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
      body.fallbacks = 'default';
    }
    return { url: cfg.endpoint, init: { method: 'POST', headers, body: JSON.stringify(body) } };
  }
  const base = String(cfg.endpoint || '').replace(/\/+$/, '');
  const url = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
  const headers = { 'content-type': 'application/json' };
  if (cfg.apiKey) headers.authorization = `Bearer ${cfg.apiKey}`;
  const messages = [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }];
  return { url, init: { method: 'POST', headers, body: JSON.stringify({ model: cfg.model, messages, max_tokens: maxTokens }) } };
}

/** The text of a response, or an Error with a readable reason. */
export function aiText(cfg, json) {
  if (cfg.provider === 'anthropic') {
    if (json?.type === 'error') throw new Error(json.error?.message || 'The Anthropic API returned an error.');
    if (json?.stop_reason === 'refusal') throw new Error('The model declined this request.');
    const text = (json?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    if (!text) throw new Error('The model returned no text.');
    return text;
  }
  if (json?.error) throw new Error(json.error.message || String(json.error));
  const text = json?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('The model returned no text.');
  return text;
}

/**
 * Sends one prompt to the language model the user configured (OpenAI-compatible server or Anthropic) and returns its text. Used only when the user turns on AI help in Settings; nothing is sent otherwise.
 * @param {*} cfg
 * @param {*} msg
 * @param {*} [fetchFn=globalThis.fetch]
 * @param {Object} [options] Options: `signal`.
 */
export async function callAI(cfg, msg, fetchFn = globalThis.fetch, { signal } = {}) {
  const { url, init } = aiRequest(cfg, msg);
  let res;
  try {
    res = await fetchFn(url, { ...init, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error(cfg.provider === 'anthropic' ? 'The Anthropic API could not be reached. Check the internet connection.' : `No answer from ${url}. Is the model server running, and does it allow requests from this page (CORS)?`);
  }
  let json = null;
  try {
    json = await res.json();
  } catch {}
  if (!res.ok) {
    const detail = json?.error?.message || (typeof json?.error === 'string' ? json.error : '') || res.statusText;
    if (res.status === 401 || res.status === 403) throw new Error(`The key was not accepted (${res.status}). Check it in Settings.`);
    throw new Error(`The model service answered with an error (${res.status})${detail ? `: ${detail}` : ''}.`);
  }
  return aiText(cfg, json);
}

export const METHODS_SYSTEM = 'You edit the methods sections of bibliometric review papers. Improve the flow and academic tone of the text you are given. Keep every number, name, date, setting, software name and citation exactly as given. Do not add facts, analyses, results or citations that are not in the text. Write in past tense and in the passive or first-person plural, as the text does. Return only the edited text, as paragraphs separated by blank lines.';

/** The request text for polishing a methods section. Only the template paragraphs are sent. */
export function methodsPrompt(paragraphs, { style = 'APA 7' } = {}) {
  return `Edit this methods text for a bibliometric review (${style} style). Keep all facts exactly.\n\n${paragraphs.join('\n\n')}`;
}
