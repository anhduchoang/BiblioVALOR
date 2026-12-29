// The openalex.org website export (Export > CSV) labels its columns instead of using API field names.
// Synthetic rows only: the layout copies a real export, the values are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectFormat, parseFile } from '../src/core/parsers/index.js';

const HEADER = ['Title', 'Author', 'Year', 'Citation count', 'Open access', 'Concept', 'Keyword', 'Topic', 'Author IDs', 'Source', 'Source IDs', 'Institution', 'Country', 'Language', 'Cites', 'Reference count', 'Date', 'DOI', 'Work ID', 'Abstract', 'Type', 'Export file'];
const ROWS = [
  ['Play and early number sense', 'Jane Q. Doe|Minh T. Tran', '2021', '12', 'Open Access', 'Psychology|Mathematics education', 'number sense|play', 'Early Childhood Education and Development', 'A1|A2', 'Journal of Synthetic Studies', 'S1', 'Example University|Sample Institute', 'US|VN', 'en', 'W200|W300', '2', '2021-03-01', 'https://doi.org/10.1234/syn.1', 'W100', 'First line of the abstract,\nsecond line with "quotes".', 'article', 'works-1.csv'],
  ['Counting with blocks', 'Minh T. Tran', '2023', '0', 'NOT Open Access', '', 'counting', '', 'A2', 'Synthetic Review', 'S2', '', '', 'vi', 'W100', '1', '2023-05-01', '', 'W200', '', 'review', 'works-2.csv'],
];
const q = (v) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = (sep) => '\uFEFF' + [HEADER, ...ROWS].map((r) => r.map(q).join(sep)).join('\r\n') + '\r\n';

test('the openalex.org website CSV is recognised, with a BOM, commas or semicolons', () => {
  assert.equal(detectFormat(csv(','), 'works.csv'), 'openalex-csv');
  assert.equal(detectFormat(csv(';'), 'works.csv'), 'openalex-csv');
});

test('the website CSV is read into records: authors, year, source, references, countries, id', () => {
  for (const sep of [',', ';']) {
    const res = parseFile(csv(sep), 'works.csv');
    assert.equal(res.format, 'openalex-csv');
    assert.equal(res.records.length, 2);
    const [a, b] = res.records;
    assert.equal(a.title, 'Play and early number sense');
    assert.equal(a.authors.length, 2);
    assert.equal(a.year, 2021);
    assert.match(a.source, /JOURNAL OF SYNTHETIC STUDIES/i);
    assert.equal(a.doi, '10.1234/syn.1');
    assert.deepEqual(a.references, ['W200', 'W300']);
    assert.equal(a.tc, 12);
    assert.deepEqual(a.countries, ['USA', 'Vietnam']);
    assert.deepEqual(a.authorKeywords, ['number sense', 'play']);
    assert.equal(a.extId, 'W100');
    assert.match(a.abstract, /second line with "quotes"/);
    assert.equal(b.extId, 'W200');
    assert.deepEqual(b.references, ['W100']);
    assert.equal(b.docType, 'review');
  }
});

test('a Scopus CSV is still read as Scopus', () => {
  const scopus = 'Authors,Title,Year,Source title,Cited by,DOI,EID\nDoe J.,A title,2020,A journal,3,10.1/x,2-s2.0-1\n';
  assert.equal(detectFormat(scopus, 'scopus.csv'), 'scopus-csv');
});
