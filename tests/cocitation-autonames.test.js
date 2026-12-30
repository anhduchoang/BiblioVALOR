import test from 'node:test';
import assert from 'node:assert/strict';
import { coCitation, recordReference } from '../src/core/intellectual.js';
import { lookupWorkNames, referenceString } from '../src/core/openalex.js';

const rec = (id, refs) => ({ uid: id, db: 'openalex', extId: id, title: 'Citing paper ' + id, authors: ['SMITH J'], year: 2020, references: refs, refIds: refs });

test('ids the lookup did not find are marked "not found", found ones get author and year', () => {
  const refs = ['W1', 'W2'];
  const recs = [rec('W10', refs), rec('W11', refs), rec('W12', refs)];
  const res = coCitation(recs, { minCitations: 1, names: { W1: 'GRANTHAM-MCGREGOR S, 2007, THE LANCET' }, missing: ['W2'] });
  const labels = res.nodes.map((n) => n.label).join(' | ');
  assert.match(labels, /GRANTHAM-MCGREGOR S \(2007\)/);
  assert.match(labels, /OpenAlex W2 \(not found\)/);
});

test('a work with no author is named by the start of its title', () => {
  assert.match(referenceString({ id: 'https://openalex.org/W5', display_name: 'The Denver II: a major revision', publication_year: 1992, authorships: [] }), /^THE DENVER II: A MAJOR…, 1992/);
  assert.match(recordReference({ authors: [], title: 'Developmental surveillance and screening', year: 2001, source: 'Pediatrics' }), /^DEVELOPMENTAL SURVEILLANCE AND SCREENING…, 2001/);
});

test('lookupWorkNames asks only for the ids, in batches of 50, without a key', async () => {
  const urls = [];
  const ids = Array.from({ length: 120 }, (_, i) => 'W' + (i + 1));
  const fetchFn = async (u) => {
    urls.push(u);
    const want = decodeURIComponent(u).match(/openalex:([^&]+)/)[1].split('|');
    return { ok: true, json: async () => ({ results: want.map((w) => ({ id: 'https://openalex.org/' + w, publication_year: 2000, authorships: [{ author: { display_name: 'Ann Lee' } }] })) }) };
  };
  const got = await lookupWorkNames(ids, {}, fetchFn);
  assert.equal(urls.length, 3);
  assert.equal(Object.keys(got).length, 120);
  assert.ok(urls.every((u) => u.startsWith('https://api.openalex.org/works?') && !/api_key|mailto/.test(u)));
});
