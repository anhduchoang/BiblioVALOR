// OpenAlex search and import, AI requests, the methods text and its guide checklist, office files.
import './dom-shim.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFilter, worksUrl, fetchWorks, countWorks, resolveReferences, worksToText, referenceString, describeSearch } from '../src/core/openalex.js';
import { parseFile } from '../src/core/parsers/index.js';
import { aiRequest, aiText, callAI } from '../src/core/ai.js';
import { buildMethods, guideChecklist, methodsParagraphs } from '../src/core/methods.js';
import { zip, xlsxTable, docxTable, docxSections, encodeTiff, pngWithDpi, crc32 } from '../src/core/office.js';

const work = (i, refs = []) => ({
  id: `https://openalex.org/W10${i}`,
  doi: `https://doi.org/10.1000/test.${i}`,
  display_name: `Teacher noticing study ${i}`,
  publication_year: 2015 + (i % 8),
  type: 'article',
  language: 'en',
  cited_by_count: 10 * i,
  authorships: [
    { author: { display_name: `Lan Nguyen${i}`, orcid: null }, institutions: [{ display_name: 'Hanoi National University of Education', country_code: 'VN' }], countries: ['VN'] },
    { author: { display_name: 'Maria Lopez' }, institutions: [{ display_name: 'University of Granada', country_code: 'ES' }], countries: ['ES'] },
  ],
  primary_location: { source: { display_name: 'Journal of Mathematics Teacher Education' } },
  keywords: [{ display_name: 'teacher noticing' }, { display_name: 'mathematics education' }],
  topics: [{ display_name: 'Teacher Professional Development' }],
  referenced_works: refs,
  abstract_inverted_index: { Teachers: [0], notice: [1], students: [2] },
  biblio: { volume: '12', issue: '3', first_page: '45' },
});

function fakeFetch(pages, log = []) {
  return async (url) => {
    log.push(url);
    const u = new URL(url);
    const filter = u.searchParams.get('filter') || '';
    if (filter.startsWith('openalex:')) {
      const ids = filter.slice(9).split('|');
      return { ok: true, status: 200, json: async () => ({ meta: { count: ids.length }, results: ids.map((id) => ({ id: `https://openalex.org/${id}`, doi: `https://doi.org/10.9/${id}`, publication_year: 2001, authorships: [{ author: { display_name: 'Jane Q Smith' } }], primary_location: { source: { display_name: 'Cognition' } }, biblio: { volume: '7', first_page: '100' } })) }) };
    }
    if (u.searchParams.get('per-page') === '1') return { ok: true, status: 200, json: async () => ({ meta: { count: 3 }, results: [] }) };
    const cursor = u.searchParams.get('cursor');
    const k = cursor === '*' ? 0 : Number(cursor);
    return { ok: true, status: 200, json: async () => ({ meta: { count: 3, next_cursor: k + 1 < pages.length ? String(k + 1) : null }, results: pages[k] }) };
  };
}

test('OpenAlex: filters and URLs are built from the form', () => {
  const q = { query: '"teacher noticing", video', field: 'title_and_abstract', yearFrom: '2010', yearTo: '2024', types: ['article', 'review'], language: 'en' };
  assert.equal(buildFilter(q), 'title_and_abstract.search:"teacher noticing"  video,publication_year:2010-2024,type:article|review,language:en');
  const url = new URL(worksUrl(q, { email: 'a@b.org', apiKey: 'k1' }));
  assert.equal(url.searchParams.get('mailto'), 'a@b.org');
  assert.equal(url.searchParams.get('api_key'), 'k1');
  assert.equal(url.searchParams.get('cursor'), '*');
  assert.equal(url.searchParams.get('search'), null);
  const plain = new URL(worksUrl({ query: 'noticing', field: 'default' }));
  assert.equal(plain.searchParams.get('search'), 'noticing');
  assert.match(describeSearch(q), /teacher noticing/);
});

test('OpenAlex: pages are fetched with the cursor, references looked up, and the file parses', async () => {
  const pages = [[work(1, ['https://openalex.org/W900', 'https://openalex.org/W901']), work(2, ['https://openalex.org/W900'])], [work(3, ['https://openalex.org/W902'])]];
  const log = [];
  const f = fakeFetch(pages, log);
  assert.equal(await countWorks({ query: 'x' }, {}, f), 3);
  const { works, total } = await fetchWorks({ query: 'teacher noticing' }, {}, f, { max: 10, pause: 0 });
  assert.equal(works.length, 3);
  assert.equal(total, 3);
  const refs = await resolveReferences(works, {}, f);
  assert.match(refs.W900, /^SMITH JQ, 2001, COGNITION, V7, P100, DOI 10\.9\/W900$/);
  const res = parseFile(worksToText(works, refs), 'openalex.json');
  assert.equal(res.records.length, 3);
  const r = res.records[0];
  assert.equal(r.db, 'OpenAlex');
  assert.ok(r.references[0].startsWith('SMITH JQ, 2001'));
  assert.deepEqual(r.countries.sort(), ['Spain', 'Vietnam']);
  assert.ok(r.authorAffiliations.length >= 2);
  assert.equal(r.abstract, 'Teachers notice students');
  assert.ok(r.authorKeywords.includes('teacher noticing'));
  assert.ok(log.some((u) => u.includes('cursor=1')));
});

test('OpenAlex: a refused request gives a readable error', async () => {
  const f = async () => ({ ok: false, status: 429, json: async () => ({}) });
  await assert.rejects(() => countWorks({ query: 'x' }, {}, f), /slow down/);
  assert.equal(referenceString({ authorships: [], publication_year: 2020 }), 'ANON, 2020');
});

test('AI: requests for Claude and for OpenAI-compatible servers, and their answers', async () => {
  const c = { provider: 'anthropic', endpoint: 'https://api.anthropic.com/v1/messages', model: 'claude-opus-5-5', apiKey: 'sk-ant-test' };
  const r = aiRequest(c, { system: 'S', prompt: 'P' });
  const body = JSON.parse(r.init.body);
  assert.equal(r.init.headers['x-api-key'], 'sk-ant-test');
  assert.equal(r.init.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(body.fallbacks, 'default');
  assert.equal(body.system, 'S');
  assert.equal(aiText(c, { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Hello' }], stop_reason: 'end_turn' }), 'Hello');
  assert.throws(() => aiText(c, { content: [], stop_reason: 'refusal' }), /declined/);
  const haiku = JSON.parse(aiRequest({ ...c, model: 'claude-haiku-5-5' }, { prompt: 'P' }).init.body);
  assert.equal(haiku.fallbacks, undefined);
  const o = { provider: 'openai', endpoint: 'http://localhost:11434/v1/', model: 'llama3.1', apiKey: '' };
  const ro = aiRequest(o, { system: 'S', prompt: 'P' });
  assert.equal(ro.url, 'http://localhost:11434/v1/chat/completions');
  assert.equal(ro.init.headers.authorization, undefined);
  assert.equal(JSON.parse(ro.init.body).messages[0].role, 'system');
  assert.equal(aiText(o, { choices: [{ message: { content: ' Done ' } }] }), 'Done');
  await assert.rejects(() => callAI(c, { prompt: 'x' }, async () => ({ ok: false, status: 401, statusText: 'no', json: async () => ({ type: 'error', error: { message: 'invalid x-api-key' } }) })), /not accepted/);
  await assert.rejects(() => callAI(o, { prompt: 'x' }, async () => { throw new TypeError('Failed to fetch'); }), /CORS/);
});

test('methods text follows what was done, and the guide checklist reacts to notes', () => {
  const base = {
    files: [{ db: 'WoS', count: 125, exportDate: '2026-03-03', searchString: 'TS=("teacher noticing")', searchCount: 130 }, { db: 'Scopus', count: 93, exportDate: '2026-03-03', searchString: '', searchCount: null }],
    merge: { input: 218, output: 160, removed: 58, matchedAcrossByDoi: 50, matchedAcrossByTitle: 8, priority: ['WoS', 'Scopus'], tcComparison: { spearman: 0.91 } },
    cleaning: { mergedTerms: 12, removed: 2, authorMerges: 3 },
    filters: [{ applied: true, type: 'docTypes', label: 'Document types: Article', reason: 'peer-reviewed work only', removed: 5 }],
    prisma: { identified: 218, duplicatesRemoved: 58, screened: 160, excluded: [{ n: 5 }], included: 155 },
    notes: {},
    visited: ['coword', 'coupling', 'impact'],
    settings: { coword: { field: 'authorKeywords', minOcc: 3, topN: 80, counting: 'full', normalization: 'association', algorithm: 'leiden', resolution: 1, seed: 1 }, coupling: { unit: 'documents', topN: 60, minShared: 1, normalization: 'salton', resolution: 1, seed: 1 }, impact: { level: 'both', link: true, linkShare: 0.3, normalisation: 'rank', aggregation: 'arithmetic', weights: { policyUptake: 3, citations: 2 } } },
    results: { coword: { clusters: [1, 2, 3], modularity: 0.412 } },
    validation: {},
  };
  const m = buildMethods(base);
  const text = methodsParagraphs(m).join(' ');
  assert.match(text, /WoS on 2026-03-03 with the search string TS=\("teacher noticing"\) \(130 records were found and 125 exported\)/);
  assert.match(text, /218 records became 160 unique documents/);
  assert.match(text, /document types: article \(peer-reviewed work only; 5 removed\)/);
  assert.match(text, /Bibliographic coupling \(Kessler, 1963\)/);
  assert.match(text, /3 clusters with modularity 0\.412/);
  assert.match(text, /BiblioVALOR version 0\.2\.1 \(Hoang, 2027\)/);
  assert.match(text, /VALOR framework .*\(Hoang, 2025\)/);
  assert.ok(m.references.some((r) => r.startsWith('Kessler')));
  assert.ok(!/Callon/.test(text), 'thematic map not opened, so not described');
  const before = guideChecklist(base);
  const q = (items, re) => items.find((i) => re.test(i.question));
  assert.equal(q(before, /search string/).status, 'todo');
  assert.equal(q(before, /threshold/).status, 'todo');
  const after = guideChecklist({ ...base, files: base.files.map((f) => ({ ...f, searchString: f.searchString || 'TITLE-ABS-KEY("teacher noticing")' })), notes: { searchReason: 'Terms tested on 12 known papers', thresholdReason: 'Clusters held at 2 to 5' } });
  assert.equal(q(after, /search string/).status, 'done');
  assert.equal(q(after, /threshold/).status, 'done');
  assert.match(methodsParagraphs(buildMethods({ ...base, notes: { thresholdReason: 'Clusters held at 2 to 5' } })).join(' '), /Clusters held at 2 to 5\./);
});

test('office files: zip, Excel, Word, TIFF and PNG resolution', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const z = zip([{ name: 'a.txt', data: 'hello' }, { name: 'b/c.txt', data: 'world' }]);
  const dv = new DataView(z.buffer);
  const eocd = z.length - 22;
  assert.equal(dv.getUint32(eocd, true), 0x06054b50);
  assert.equal(dv.getUint16(eocd + 10, true), 2);
  for (const file of [xlsxTable([{ a: 1 }], [{ key: 'a', label: 'A' }]), docxTable([{ a: 'x' }], [{ key: 'a', label: 'A' }]), docxSections([{ title: 'Method', paragraphs: ['Text'] }], { references: ['Ref'] })]) assert.equal(new DataView(file.buffer).getUint32(0, true), 0x04034b50);
  const tif = encodeTiff(new Uint8Array(4 * 4 * 4).fill(255), 4, 4, 600);
  assert.deepEqual([...tif.slice(0, 4)], [0x49, 0x49, 42, 0]);
  // minimal valid PNG: signature + IHDR + IEND
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0, 0x90, 0x77, 0x53, 0xde, 0, 0, 0, 0, 73, 69, 78, 68, 0xae, 0x42, 0x60, 0x82]);
  const out = pngWithDpi(png, 300);
  assert.equal(String.fromCharCode(...out.slice(37, 41)), 'pHYs');
  assert.equal(new DataView(out.buffer).getUint32(41), Math.round(300 / 0.0254));
});
