// Search OpenAlex (https://openalex.org, a free open index of scholarly works) and turn the results
// into a file the usual OpenAlex JSON parser reads. DOM-free: the caller passes fetch.
// Nothing here runs unless the user has turned OpenAlex on in Settings and pressed a button.

export const OPENALEX_BASE = 'https://api.openalex.org';
const SELECT = 'id,doi,display_name,publication_year,type,language,cited_by_count,authorships,primary_location,keywords,topics,referenced_works,abstract_inverted_index,biblio';

export const SEARCH_FIELDS = [
  ['title_and_abstract', 'Title and abstract'],
  ['title', 'Title only'],
  ['fulltext', 'Full text, where OpenAlex has it'],
  ['default', 'Everything OpenAlex searches (title, abstract, full text)'],
];

export const WORK_TYPES = [
  ['article', 'Articles'],
  ['review', 'Reviews'],
  ['book-chapter', 'Book chapters'],
  ['book', 'Books'],
  ['proceedings-article', 'Conference papers'],
  ['preprint', 'Preprints'],
  ['dissertation', 'Dissertations'],
];

const clean = (s) => String(s ?? '').replace(/[,|]/g, ' ').trim();

/** The filter string for a search. q: {query, field, yearFrom, yearTo, types, language, extraFilter} */
export function buildFilter(q) {
  const parts = [];
  const text = String(q.query || '').trim();
  if (text && q.field && q.field !== 'default') parts.push(`${q.field}.search:${text.replace(/,/g, ' ')}`);
  const y0 = parseInt(q.yearFrom, 10);
  const y1 = parseInt(q.yearTo, 10);
  if (Number.isFinite(y0) && Number.isFinite(y1)) parts.push(`publication_year:${Math.min(y0, y1)}-${Math.max(y0, y1)}`);
  else if (Number.isFinite(y0)) parts.push(`publication_year:>${y0 - 1}`);
  else if (Number.isFinite(y1)) parts.push(`publication_year:<${y1 + 1}`);
  const types = (q.types || []).map(clean).filter(Boolean);
  if (types.length) parts.push(`type:${types.join('|')}`);
  if (q.language) parts.push(`language:${clean(q.language)}`);
  if (q.extraFilter) parts.push(String(q.extraFilter).trim());
  return parts.join(',');
}

/** URL for one page of results. conn: {email, apiKey} */
export function worksUrl(q, conn = {}, { perPage = 200, cursor = '*', select = SELECT, base = OPENALEX_BASE } = {}) {
  const p = new URLSearchParams();
  const filter = buildFilter(q);
  if (filter) p.set('filter', filter);
  if ((!q.field || q.field === 'default') && String(q.query || '').trim()) p.set('search', String(q.query).trim());
  p.set('per-page', String(perPage));
  if (cursor) p.set('cursor', cursor);
  if (select) p.set('select', select);
  if (conn.email) p.set('mailto', conn.email);
  if (conn.apiKey) p.set('api_key', conn.apiKey);
  return `${base}/works?${p.toString()}`;
}

/** A plain-language description of the search, for the methods text and the file's search string. */
export function describeSearch(q) {
  const bits = [];
  const field = SEARCH_FIELDS.find((f) => f[0] === (q.field || 'default'))?.[1] || '';
  if (q.query) bits.push(`"${String(q.query).trim()}" in ${field.toLowerCase()}`);
  if (q.yearFrom || q.yearTo) bits.push(`published ${q.yearFrom || '…'}–${q.yearTo || '…'}`);
  if (q.types?.length) bits.push(`types: ${q.types.join(', ')}`);
  if (q.language) bits.push(`language: ${q.language}`);
  if (q.extraFilter) bits.push(`filter: ${q.extraFilter}`);
  return bits.join('; ');
}

async function getJson(url, fetchFn, signal) {
  let res;
  try {
    res = await fetchFn(url, { signal, headers: { Accept: 'application/json' } });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error('OpenAlex could not be reached. Check the internet connection, or whether this page is allowed to contact api.openalex.org.');
  }
  if (res.status === 429) throw new Error('OpenAlex asked us to slow down (too many requests). Wait a minute and try again, or add an API key in Settings.');
  if (!res.ok) {
    let detail = '';
    try {
      const j = await res.json();
      detail = j.message || j.error || '';
    } catch {}
    throw new Error(`OpenAlex answered with an error (${res.status})${detail ? `: ${detail}` : ''}.`);
  }
  return res.json();
}

/** How many works match, without downloading them. */
export async function countWorks(q, conn, fetchFn, { signal } = {}) {
  const data = await getJson(worksUrl(q, conn, { perPage: 1, cursor: '', select: 'id' }), fetchFn, signal);
  return data.meta?.count ?? 0;
}

/** Download up to max works, page by page. onProgress(downloaded, total). */
export async function fetchWorks(q, conn, fetchFn, { max = 500, signal, onProgress, pause = 120 } = {}) {
  const works = [];
  let cursor = '*';
  let total = null;
  while (cursor && works.length < max) {
    const perPage = Math.min(200, max - works.length);
    const data = await getJson(worksUrl(q, conn, { perPage, cursor }), fetchFn, signal);
    total = data.meta?.count ?? total;
    const batch = data.results || [];
    works.push(...batch);
    onProgress?.(works.length, Math.min(max, total ?? works.length));
    cursor = batch.length ? data.meta?.next_cursor : null;
    if (cursor && pause) await new Promise((r) => setTimeout(r, pause));
  }
  return { works: works.slice(0, max), total: total ?? works.length };
}

const shortId = (s) => (String(s || '').match(/W\d+/) || [''])[0];

/** A Web of Science style reference string, so cited works get readable labels: "SURNAME I, 2019, SOURCE, V12, P34, DOI 10.x". */
export function referenceString(w) {
  const a = w.authorships?.[0]?.author?.display_name || w.authorships?.[0]?.raw_author_name || '';
  const parts = a.trim().split(/\s+/).filter(Boolean);
  // with no author, the start of the title stands in, so the work is still recognisable
  const title = String(w.display_name || w.title || '').replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 5).join(' ').toUpperCase();
  const surname = parts.length ? parts[parts.length - 1].toUpperCase() : title ? `${title}…` : 'ANON';
  const initials = parts.length ? parts.slice(0, -1).map((p) => p[0]?.toUpperCase() || '').join('') : '';
  const out = [`${surname}${initials ? ' ' + initials : ''}`];
  if (w.publication_year) out.push(String(w.publication_year));
  const src = w.primary_location?.source?.display_name;
  if (src) out.push(src.toUpperCase());
  if (w.biblio?.volume) out.push(`V${w.biblio.volume}`);
  if (w.biblio?.first_page) out.push(`P${w.biblio.first_page}`);
  const doi = String(w.doi || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  if (doi) out.push(`DOI ${doi}`);
  return out.join(', ');
}

/**
 * Look up the most cited references so co-citation maps show names, not bare OpenAlex ids.
 * Returns a map from short id (W123) to a reference string.
 */
export async function resolveReferences(works, conn, fetchFn, { top = 300, signal, onProgress } = {}) {
  const counts = new Map();
  for (const w of works) for (const r of w.referenced_works || []) {
    const id = shortId(r);
    if (id) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const want = [...counts].sort((a, b) => b[1] - a[1]).slice(0, top).map(([id]) => id);
  return lookupWorkNames(want, conn, fetchFn, { signal, onProgress });
}

/**
 * Look up OpenAlex works by id (W123) and write each as a reference string with author, year and source.
 * Ids OpenAlex does not return are left out of the map.
 */
export async function lookupWorkNames(ids, conn, fetchFn, { signal, onProgress } = {}) {
  const want = [...new Set(ids.map(shortId).filter(Boolean))];
  const map = {};
  for (let i = 0; i < want.length; i += 50) {
    const part = want.slice(i, i + 50);
    const url = worksUrl({ extraFilter: `openalex:${part.join('|')}` }, conn, { perPage: 50, cursor: '', select: 'id,doi,display_name,publication_year,authorships,primary_location,biblio' });
    const data = await getJson(url, fetchFn, signal);
    for (const w of data.results || []) map[shortId(w.id)] = referenceString(w);
    onProgress?.(Math.min(i + 50, want.length), want.length);
  }
  return map;
}

/** The works as text the OpenAlex JSON parser reads, with resolved references written in. */
export function worksToText(works, refMap = {}) {
  const out = works.map((w) => ({ ...w, referenced_works: (w.referenced_works || []).map((r) => refMap[shortId(r)] || shortId(r)) }));
  return JSON.stringify({ results: out });
}
