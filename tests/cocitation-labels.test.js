// Co-citation maps of OpenAlex data: cited works are listed by id (W123) and must be shown by author and year.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRecord } from '../src/core/model.js';
import { coCitation } from '../src/core/intellectual.js';
import { normalizeAuthor } from '../src/core/names.js';

const rec = (i, refs, extra = {}) => {
  const r = makeRecord({ title: `Paper ${i}`, authors: extra.authors || ['Jane Doe'], year: extra.year || 2020, source: extra.source || 'Synthetic Journal', references: refs }, 'OpenAlex', 'x');
  r.extId = extra.id || `W9${i}`;
  return r;
};

test('cited OpenAlex ids get names from the dataset, from looked-up names, or say they are only ids', () => {
  const inData = rec(0, [], { id: 'W500', authors: ['Harold Pashler'], year: 2008, source: 'Psychological Science in the Public Interest' });
  const citing = [1, 2, 3].map((i) => rec(i, ['W500', 'W600', 'W700']));
  const names = { W600: 'BADDELEY A, 1992, SCIENCE, V255, P556, DOI 10.1126/science.1736359' };
  const res = coCitation([inData, ...citing], { minCitations: 2, topN: 10, names });
  const by = Object.fromEntries(res.nodes.map((n) => [n.openalex, n]));
  assert.match(by.W500.label, /^PASHLER H \(2008\)/);
  assert.equal(by.W500.inDataset, true);
  assert.match(by.W600.label, /^BADDELEY A \(1992\)/);
  assert.equal(by.W700.label, 'OpenAlex W700');
  assert.equal(by.W700.unresolved, true);
  assert.deepEqual(res.unresolvedIds, ['W700']);
  assert.equal(res.unresolvedShown, 1);
});

test('an OpenAlex id and a reference string with the same DOI are one cited work', () => {
  const a = rec(1, ['W600']);
  const b = rec(2, ['Baddeley A, 1992, SCIENCE, V255, P556, DOI 10.1126/science.1736359']);
  const c = rec(3, ['W600', 'W800']);
  const res = coCitation([a, b, c], { minCitations: 1, topN: 10, names: { W600: 'BADDELEY A, 1992, SCIENCE, V255, P556, DOI 10.1126/science.1736359' } });
  const bad = res.nodes.filter((n) => /BADDELEY/.test(n.label));
  assert.equal(bad.length, 1);
  assert.equal(bad[0].citations, 3);
});

test('group authors are kept whole', () => {
  assert.equal(normalizeAuthor('U.S. Preventive Services Task Force'), 'US PREVENTIVE SERVICES TASK FORCE');
  assert.equal(normalizeAuthor('Committee on Children With Disabilities'), 'COMMITTEE ON CHILDREN WITH DISABILITIES');
  assert.equal(normalizeAuthor('Anh Duc Hoang'), 'HOANG AD');
  assert.equal(normalizeAuthor('Hoang, Anh-Duc'), 'HOANG AD');
});
