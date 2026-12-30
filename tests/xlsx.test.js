// An export opened and saved in Excel or Numbers (.xlsx) is read from its first sheet, starting at the header row.
// The workbook here is built in the test with made-up rows, laid out like a Scopus CSV saved from Numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { xlsxToCsv, isZip, readXlsx } from '../src/core/xlsx.js';
import { parseFile } from '../src/core/parsers/index.js';

// A minimal zip writer: one deflated entry and the rest stored, like real workbooks mix
function crc32(b) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < b.length; n++) {
    c = (crc ^ b[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(entries) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, text, deflate] of entries) {
    const raw = enc.encode(text);
    const data = deflate ? new Uint8Array(deflateRawSync(raw)) : raw;
    const nm = enc.encode(name);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(deflate ? 8 : 0, 8);
    head.writeUInt32LE(crc32(raw), 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(nm.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(deflate ? 8 : 0, 10);
    cen.writeUInt32LE(crc32(raw), 16); cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(raw.length, 24); cen.writeUInt16LE(nm.length, 28); cen.writeUInt32LE(offset, 42);
    parts.push(head, nm, data);
    central.push(cen, nm);
    offset += 30 + nm.length + data.length;
  }
  const cdSize = central.reduce((t, b) => t + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(offset, 16);
  const all = Buffer.concat([...parts, ...central, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength);
}

const header = ['Authors', 'Author full names', 'Title', 'Year', 'Source title', 'Cited by', 'DOI', 'Affiliations', 'Abstract', 'Author Keywords', 'Index Keywords', 'References', 'Document Type', 'Source', 'EID'];
const rows = [
  ['Doe J.; Tran M.', 'Doe, Jane (111); Tran, Minh (222)', 'Play & counting: a study', 2024, 'Journal of Synthetic Studies', 3, '10.1234/x1', 'Example University, Hanoi, Viet Nam', 'An abstract, with a comma.', 'play; counting', 'Child', 'Smith, A., Play (2001) Child Dev, 72, pp. 1-10', 'Article', 'Scopus', '2-s2.0-1'],
  ['Lee B.', 'Lee, Bo (333)', 'Fractions <in> grade four', 2023, 'Synthetic Review', 0, '', 'Sample Institute, Seoul, South Korea', '[No abstract available]', '', '', 'Lee, B., Counting (2010) Math Ed, 5, pp. 2-3', 'Review', 'Scopus', '2-s2.0-2'],
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const col = (i) => String.fromCharCode(65 + (i % 26)).padStart(i >= 26 ? 2 : 1, 'A');
function workbook() {
  const strings = [];
  const si = (s) => { let i = strings.indexOf(s); if (i < 0) { i = strings.length; strings.push(s); } return i; };
  const cell = (v, r, c) => typeof v === 'number' ? `<c r="${col(c)}${r}"><v>${v}</v></c>` : c === 2 && r === 4 ? `<c r="${col(c)}${r}" t="inlineStr"><is><t>${esc(v)}</t></is></c>` : `<c r="${col(c)}${r}" t="s"><v>${si(v)}</v></c>`;
  // row 1 holds the sheet's name, as Numbers writes it; the header is row 2
  const xmlRows = [`<row r="1"><c r="A1" t="s"><v>${si('1152')}</v></c></row>`, `<row r="2">${header.map((h, c) => cell(h, 2, c)).join('')}</row>`, ...rows.map((r, i) => `<row r="${i + 3}">${r.map((v, c) => (v === '' ? '' : cell(v, i + 3, c))).join('')}</row>`)];
  const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlRows.join('')}</sheetData></worksheet>`;
  const sst = `<?xml version="1.0"?><sst>${strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')}</sst>`;
  return zip([
    ['[Content_Types].xml', '<Types/>', false],
    ['xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="Sheet 1 - 1152" sheetId="1" r:id="rId1"/></sheets></workbook>', false],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>', false],
    ['xl/sharedStrings.xml', sst, true],
    ['xl/worksheets/sheet1.xml', sheet, true],
  ]);
}

test('an .xlsx workbook is recognised and its cells are read, shared and inline strings and numbers', async () => {
  const buf = workbook();
  assert.ok(isZip(buf));
  const r = await readXlsx(buf);
  assert.equal(r[0][0], '1152');
  assert.equal(r[1][2], 'Title');
  assert.equal(r[2][2], 'Play & counting: a study');
  assert.equal(r[3][2], 'Fractions <in> grade four');
  assert.equal(r[2][3], '2024');
});

test('a Scopus export saved as .xlsx from Numbers reads as Scopus, from the header row', async () => {
  const res = parseFile(await xlsxToCsv(workbook()), '1152.xlsx');
  assert.equal(res.format, 'scopus-csv');
  assert.equal(res.records.length, 2);
  const [a, b] = res.records;
  assert.equal(a.title, 'Play & counting: a study');
  assert.equal(a.year, 2024);
  assert.equal(a.authors.length, 2);
  assert.equal(a.tc, 3);
  assert.equal(a.doi, '10.1234/x1');
  assert.deepEqual(a.authorKeywords, ['play', 'counting']);
  assert.equal(a.references.length, 1);
  assert.equal(a.abstract, 'An abstract, with a comma.');
  assert.ok(a.countries.includes('Vietnam'));
  assert.equal(b.abstract, '');
  assert.equal(b.extId, '2-s2.0-2');
});
