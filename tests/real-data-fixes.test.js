// Fixes found when BiblioVALOR was tested on real Scopus and Web of Science exports
// against bibliometrix (December 2026). All records below are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitScopusReferences, parseScopusCsv } from '../src/core/parsers/scopus.js';
import { parseReference, canonicalReferences } from '../src/core/intellectual.js';
import { computeLocalCitations } from '../src/core/citations.js';
import { mergeRecords } from '../src/core/merge.js';
import { makeRecord } from '../src/core/model.js';
import { toCsv } from '../src/core/csv.js';

const NEW_STYLE =
  'Tran A.; Le B.-C.; Pham D., Number sense with robots, Journal of Pretend Studies, 12, 3, pp. 45-60, (2021); ' +
  'Nguyen Thi Hoa, Vo Minh, Fractions and chatbots, Proceedings of an Imaginary Conference, (2023); ' +
  'Brown T., Imaginary models are few-shot learners, (2020)';

test('new-style Scopus references are not cut into author fragments', () => {
  const refs = splitScopusReferences(NEW_STYLE);
  assert.equal(refs.length, 3);
  assert.match(refs[0], /^Tran A\., Le B\.-C\., Pham D\., Number sense/);
  assert.match(refs[1], /^Nguyen Thi Hoa, Vo Minh, Fractions/);
});

test('old-style Scopus references are split as before', () => {
  const old = 'Tran, A., Le, B., Number sense (2021) Journal of Pretend Studies, 12 (3), pp. 45-60.; Brown, T., Models (2020) Imaginary Review, 4, pp. 1-9.';
  assert.deepEqual(splitScopusReferences(old), old.split(';').map((x) => x.trim()));
});

test('a new-style Scopus reference is read and meets its WoS spelling', () => {
  const p = parseReference('Tran A., Le B.-C., Number sense with robots, Journal of Pretend Studies, 12, 3, pp. 45-60, (2021)');
  assert.deepEqual([p.surname, p.initial, p.year, p.volume, p.page], ['TRAN', 'A', 2021, '12', '45']);
  const q = parseReference('Nguyen Thi Hoa, Vo Minh, Fractions and chatbots, Proceedings, (2023)');
  assert.deepEqual([q.surname, q.initial, q.year], ['NGUYEN', 'T', 2023]);
  const recs = [
    { references: ['Tran A., Le B.-C., Number sense with robots, Journal of Pretend Studies, 12, 3, pp. 45-60, (2021)'] },
    { references: ['Tran A, 2021, J PRETEND STUD, V12, P45'] },
  ];
  const { perDoc } = canonicalReferences(recs);
  assert.equal(perDoc[0][0], perDoc[1][0]);
});

test('local citations are found through new-style Scopus references', () => {
  const csv = toCsv(
    [
      { Authors: 'Tran A.; Le B.-C.; Pham D.', 'Author full names': 'Tran, An; Le, Binh-Chau; Pham, Dung', Title: 'Number sense with robots', Year: '2021', 'Source title': 'Journal of Pretend Studies', Volume: '12', 'Page start': '45', 'Page end': '60', 'Cited by': '3', References: '', EID: 'x1' },
      { Authors: 'Vo M.', 'Author full names': 'Vo, Minh', Title: 'Later work', Year: '2024', 'Source title': 'Imaginary Review', 'Cited by': '0', References: NEW_STYLE, EID: 'x2' },
    ],
    ['Authors', 'Author full names', 'Title', 'Year', 'Source title', 'Volume', 'Page start', 'Page end', 'Cited by', 'References', 'EID'],
  );
  const recs = parseScopusCsv(csv, 'made-up.csv');
  assert.equal(recs[1].references.length, 3);
  const lc = computeLocalCitations(recs);
  assert.equal(lc.records[0].lc, 1);
});

test('a record without DOI does not join two different DOIs on its own', () => {
  const base = { authors: ['Kim, H.'], year: 2010, source: 'Made-up Journal', volume: '3', pages: '21-27' };
  const title = 'Geometry tutoring with a pretend drawing interface';
  const a = makeRecord({ ...base, title, doi: '10.9999/old.1' }, 'Scopus', 'a');
  const b = makeRecord({ ...base, title, doi: '10.9999/new.1' }, 'Scopus', 'a');
  const c = makeRecord({ ...base, title }, 'WoS', 'b');
  const m = mergeRecords([a, b, c]);
  assert.equal(m.records.length, 2);
  const pending = m.reviewPairs.filter((p) => p.decision === 'not reviewed');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].doiConflict, true);
  const accepted = mergeRecords([a, b, c], { acceptedPairs: new Set([pending[0].key]) });
  assert.equal(accepted.records.length, 1);
});

test('arXiv spellings of one preprint meet, and two preprints stay apart', () => {
  const recs = [
    { references: ['Tran A, 2021, Arxiv, DOI arXiv:2101.00001'] },
    { references: ['Tran A, 2021, ARXIV, DOI [arXiv:2101.00001, 10.48550/arXiv.2101.00001]'] },
    { references: ['Tran A, 2021, Arxiv, DOI arXiv:2109.99999'] },
  ];
  const { perDoc } = canonicalReferences(recs);
  assert.equal(perDoc[0][0], perDoc[1][0]);
  assert.notEqual(perDoc[0][0], perDoc[2][0]);
});
