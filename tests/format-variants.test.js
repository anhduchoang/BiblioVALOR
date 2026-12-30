// Every supported format, in its older and newer layouts and as a copy saved from a spreadsheet, must give
// titles, authors and years. Rows are made up; the column names copy each database's documented export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFile } from '../src/core/parsers/index.js';

const q = (v) => (/[",;\t\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const table = (header, rows, sep = ',', bom = true) => (bom ? '\uFEFF' : '') + [header, ...rows].map((r) => r.map(q).join(sep)).join('\r\n') + '\r\n';
const share = (res, f) => res.records.filter(f).length / res.records.length;
function check(res, { format, n = 2, refs = true, label }) {
  assert.equal(res.format, format, `${label}: format`);
  assert.equal(res.records.length, n, `${label}: records`);
  assert.equal(share(res, (r) => r.title), 1, `${label}: titles`);
  assert.equal(share(res, (r) => r.authors.length), 1, `${label}: authors`);
  assert.equal(share(res, (r) => r.year), 1, `${label}: years`);
  if (refs) assert.equal(share(res, (r) => r.references.length), 1, `${label}: references`);
}

// Scopus CSV: an older layout (2019) and the current one (with "Author full names")
const SCOPUS_OLD = ['Authors', 'Author(s) ID', 'Title', 'Year', 'Source title', 'Volume', 'Issue', 'Art. No.', 'Page start', 'Page end', 'Cited by', 'DOI', 'Link', 'Affiliations', 'Authors with affiliations', 'Abstract', 'Author Keywords', 'Index Keywords', 'References', 'Language of Original Document', 'Document Type', 'Source', 'EID'];
const SCOPUS_NEW = ['Authors', 'Author full names', 'Author(s) ID', 'Title', 'Year', 'Source title', 'Volume', 'Issue', 'Art. No.', 'Page start', 'Page end', 'Cited by', 'DOI', 'Link', 'Affiliations', 'Authors with affiliations', 'Abstract', 'Author Keywords', 'Index Keywords', 'References', 'Language of Original Document', 'Document Type', 'Publication Stage', 'Open Access', 'Source', 'EID'];
const scopusRow = (i, full) => {
  const base = { Authors: 'Doe J.; Tran M.', 'Author full names': 'Doe, Jane (111); Tran, Minh (222)', 'Author(s) ID': '111;222', Title: `Counting games study ${i}`, Year: '2022', 'Source title': 'Journal of Synthetic Studies', Volume: '3', Issue: '1', 'Art. No.': '', 'Page start': '1', 'Page end': '9', 'Cited by': '4', DOI: `10.1234/s${i}`, Link: '', Affiliations: 'Example University, Hanoi, Viet Nam', 'Authors with affiliations': 'Doe J., Example University, Hanoi, Viet Nam', Abstract: 'An abstract.', 'Author Keywords': 'counting; play', 'Index Keywords': 'mathematics', References: 'Smith, A., Play and number (2001) Child Dev, 72, pp. 1-10; Lee, B., Counting (2010) Math Ed, 5, pp. 2-3', 'Language of Original Document': 'English', 'Document Type': 'Article', 'Publication Stage': 'Final', 'Open Access': '', Source: 'Scopus', EID: `2-s2.0-${i}` };
  return (full ? SCOPUS_NEW : SCOPUS_OLD).map((h) => base[h]);
};

test('Scopus CSV: older and newer layouts, commas or semicolons, with or without a BOM', () => {
  for (const [label, header, full] of [['old', SCOPUS_OLD, false], ['new', SCOPUS_NEW, true]])
    for (const sep of [',', ';']) for (const bom of [true, false])
      check(parseFile(table(header, [scopusRow(1, full), scopusRow(2, full)], sep, bom), 's.csv'), { format: 'scopus-csv', label: `Scopus ${label} ${sep} bom=${bom}` });
});

test('a known export with a renamed column is read by matching names, and says so', () => {
  const header = SCOPUS_NEW.map((h) => (h === 'Title' ? 'Article Title' : h === 'Year' ? 'Publication Year' : h));
  const res = parseFile(table(header, [scopusRow(1, true), scopusRow(2, true)]), 's.csv');
  check(res, { format: 'table', label: 'Scopus renamed' });
  assert.ok(res.warnings.some((w) => /columns were matched by name/.test(w) && /title from "Article Title"/.test(w)));
});

// Web of Science tab-delimited, and the same records saved from Excel with full column names
const WOS_TAGS = ['PT', 'AU', 'AF', 'TI', 'SO', 'LA', 'DT', 'DE', 'ID', 'AB', 'C1', 'CR', 'TC', 'Z9', 'PY', 'VL', 'BP', 'DI', 'UT'];
const wosRow = (i) => ['J', 'Doe, J; Tran, M', 'Doe, Jane; Tran, Minh', `Lesson study and noticing ${i}`, 'JOURNAL OF SYNTHETIC STUDIES', 'English', 'Article', 'noticing; lesson study', 'TEACHERS', 'An abstract.', '[Doe, J] Example Univ, Hanoi, Vietnam.', 'Smith A, 2001, CHILD DEV, V72, P1; Lee B, 2010, MATH ED, V5, P2', '3', '4', '2021', '7', '11', `10.1234/w${i}`, `WOS:00000${i}`];
test('Web of Science tab-delimited, and a copy saved as CSV with full column names', () => {
  check(parseFile(table(WOS_TAGS, [wosRow(1), wosRow(2)], '\t', false), 'savedrecs.txt'), { format: 'wos-tab', label: 'WoS tab' });
  const full = ['Publication Type', 'Authors', 'Author Full Names', 'Article Title', 'Source Title', 'Language', 'Document Type', 'Author Keywords', 'Keywords Plus', 'Abstract', 'Addresses', 'Cited References', 'Times Cited, WoS Core', 'Times Cited, All Databases', 'Publication Year', 'Volume', 'Start Page', 'DOI', 'UT (Unique WOS ID)'];
  const res = parseFile(table(full, [wosRow(1), wosRow(2)]), 'savedrecs.csv');
  check(res, { format: 'table', label: 'WoS as CSV' });
  assert.equal(res.records[0].tc, 3); // WoS Core, as TC in the plain-text export
  assert.equal(res.records[0].extId, 'WOS:000001');
});

test('Lens.org CSV, with commas or semicolons', () => {
  const header = ['Lens ID', 'Title', 'Date Published', 'Publication Year', 'Publication Type', 'Source Title', 'ISSNs', 'Publisher', 'Source Country', 'Author/s', 'Abstract', 'Volume', 'Issue Number', 'Start Page', 'End Page', 'Fields of Study', 'Keywords', 'MeSH Terms', 'Funding', 'Source URLs', 'External URL', 'PMID', 'DOI', 'Microsoft Academic ID', 'PMCID', 'Citing Patents Count', 'References', 'Citing Works Count', 'Is Open Access'];
  const row = (i) => header.map((h) => ({ 'Lens ID': `000-111-${i}`, Title: `Number talk ${i}`, 'Date Published': '2020-05-01', 'Publication Year': '2020', 'Publication Type': 'journal article', 'Source Title': 'Synthetic Review', 'Author/s': 'Jane Doe; Minh Tran', Abstract: 'An abstract.', Keywords: 'number talk; discourse', References: '10.1234/a; 10.1234/b', 'Citing Works Count': '2', DOI: `10.1234/l${i}` })[h] ?? '');
  for (const sep of [',', ';']) check(parseFile(table(header, [row(1), row(2)], sep), 'lens.csv'), { format: 'lens-csv', label: `Lens ${sep}` });
});

test('Dimensions CSV, with its note line first, with commas or semicolons', () => {
  const header = ['Rank', 'Publication ID', 'DOI', 'PMID', 'PMCID', 'Title', 'Abstract', 'Source title', 'Anthology title', 'MeSH terms', 'PubYear', 'Volume', 'Issue', 'Pagination', 'Open Access', 'Publication Type', 'Authors', 'Authors (Raw Affiliation)', 'Corresponding Authors', 'Times cited', 'Cited references'];
  const row = (i) => header.map((h) => ({ Rank: String(i), 'Publication ID': `pub.${i}`, DOI: `10.1234/d${i}`, Title: `Fractions in grade four ${i}`, Abstract: 'An abstract.', 'Source title': 'Synthetic Journal', PubYear: '2019', 'Publication Type': 'Article', Authors: 'Doe, Jane; Tran, Minh', 'Authors (Raw Affiliation)': 'Example University', 'Times cited': '5', 'Cited references': '[Smith A] 2001 Child Dev 72 1; [Lee B] 2010 Math Ed 5 2' })[h] ?? '');
  for (const sep of [',', ';']) {
    const text = `"About the data: Exported on Dec 01, 2026. Criteria: made up."\r\n` + table(header, [row(1), row(2)], sep, false);
    check(parseFile(text, 'dimensions.csv'), { format: 'dimensions-csv', label: `Dimensions ${sep}` });
  }
});

test('OpenAlex CSV in the older API-style columns', () => {
  const header = ['id', 'doi', 'display_name', 'publication_year', 'type', 'authorships.author.display_name', 'primary_location.source.display_name', 'cited_by_count', 'referenced_works', 'keywords.display_name', 'topics.display_name', 'authorships.countries'];
  const row = (i) => [`https://openalex.org/W10${i}`, `https://doi.org/10.1234/o${i}`, `Working memory and maths ${i}`, '2018', 'article', 'Jane Doe|Minh Tran', 'Synthetic Journal', '7', 'https://openalex.org/W1|https://openalex.org/W2', 'working memory|mathematics', 'Cognition', 'US|VN'];
  const res = parseFile(table(header, [row(1), row(2)]), 'works.csv');
  check(res, { format: 'openalex-csv', label: 'OpenAlex API CSV' });
  assert.deepEqual(res.records[0].references, ['W1', 'W2']);
  assert.equal(res.records[0].extId, 'W101');
});

test('a reference manager CSV (Zotero) is read by matching column names', () => {
  const header = ['Key', 'Item Type', 'Publication Year', 'Author', 'Title', 'Publication Title', 'ISBN', 'ISSN', 'DOI', 'Url', 'Abstract Note', 'Date', 'Volume', 'Issue', 'Pages', 'Manual Tags', 'Automatic Tags'];
  const row = (i) => [`KEY${i}`, 'journalArticle', '2017', 'Doe, Jane; Tran, Minh', `Spatial skills ${i}`, 'Synthetic Journal', '', '', `10.1234/z${i}`, '', 'An abstract.', '2017-01-01', '2', '1', '1-9', 'spatial; geometry', ''];
  const res = parseFile(table(header, [row(1), row(2)]), 'zotero.csv');
  check(res, { format: 'table', refs: false, label: 'Zotero' });
  assert.deepEqual(res.records[0].authorKeywords, ['spatial', 'geometry']);
  assert.ok(res.warnings.some((w) => /Not found in this file: .*references/.test(w)));
});

test('PubMed MEDLINE and BibTeX from Scopus, Web of Science and biblatex', () => {
  const med = ['PMID- 1', 'TI  - Early numeracy screening.', 'AU  - Doe J', 'AU  - Tran M', 'DP  - 2015 Mar', 'JT  - Synthetic Pediatrics', 'AB  - An abstract.', 'MH  - Child', 'AID - 10.1234/p1 [doi]', '', 'PMID- 2', 'TI  - Second record.', 'AU  - Lee B', 'DP  - 2016', 'JT  - Synthetic Pediatrics', ''].join('\n');
  check(parseFile(med, 'pubmed.txt'), { format: 'pubmed', refs: false, label: 'PubMed' });
  const scopusBib = '@ARTICLE{Doe2022,\n author={Doe, J. and Tran, M.},\n title={Counting games},\n journal={Journal of Synthetic Studies},\n year={2022},\n doi={10.1234/b1},\n references={Smith, A., Play (2001) Child Dev, 72, pp. 1-10; Lee, B., Counting (2010) Math Ed, 5, pp. 2-3},\n note={Cited by: 3},\n source={Scopus}\n}\n';
  check(parseFile(scopusBib, 's.bib'), { format: 'scopus-bib', n: 1, label: 'Scopus BibTeX' });
  const wosBib = '@article{ WOS:0001,\nAuthor = {Doe, Jane and Tran, Minh},\nTitle = {Lesson study},\nJournal = {JOURNAL OF SYNTHETIC STUDIES},\nYear = {2021},\nCited-References = {Smith A, 2001, CHILD DEV, V72, P1\n   Lee B, 2010, MATH ED, V5, P2},\nTimes-Cited = {4},\nDOI = {10.1234/b2},\n}\n';
  const w = parseFile(wosBib, 'w.bib');
  check(w, { format: 'bibtex', n: 1, label: 'WoS BibTeX' });
  assert.equal(w.records[0].tc, 4);
  const biblatex = '@article{doe2020,\n author = {Doe, Jane},\n title = {Fractions},\n journaltitle = {Synthetic Journal},\n date = {2020-03},\n}\n';
  const b = parseFile(biblatex, 'b.bib');
  check(b, { format: 'bibtex', n: 1, refs: false, label: 'biblatex' });
  assert.equal(b.records[0].source.toUpperCase(), 'SYNTHETIC JOURNAL');
});

test('a file that is not a table of records still says why it was not added', () => {
  const res = parseFile('name,colour\napple,red\n', 'fruit.csv');
  assert.equal(res.records.length, 0);
  assert.ok(res.warnings[0].includes('Could not recognise'));
});
