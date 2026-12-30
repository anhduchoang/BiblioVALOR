// The old Excel format (.xls, BIFF8), as Web of Science's Excel export writes it. The workbook is built
// here byte by byte with made-up rows: a compound document holding a Workbook stream.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isXls, readXls, xlsToCsv } from '../src/core/xls.js';
import { parseFile } from '../src/core/parsers/index.js';

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
const rec = (type, data) => Buffer.concat([u16(type), u16(data.length), data]);
const narrow = (s) => Buffer.concat([u16(s.length), Buffer.from([0]), Buffer.from(s, 'latin1')]);
const wide = (s) => Buffer.concat([u16(s.length), Buffer.from([1]), Buffer.from(s, 'utf16le')]);
const cell = (row, col) => Buffer.concat([u16(row), u16(col), u16(15)]);
const rk = (n) => (n << 2) | 2; // an integer RK value

const header = ['Publication Type', 'Authors', 'Author Full Names', 'Article Title', 'Source Title', 'Author Keywords', 'Keywords Plus', 'Addresses', 'Cited References', 'Times Cited, WoS Core', 'Times Cited, All Databases', 'Publication Year', 'DOI', 'UT (Unique WOS ID)'];
const rows = [
  ['J', 'Doe, J; Tran, M', 'Doe, Jane; Tran, Minh', 'Play and concepts in the primary school', 'JOURNAL OF SYNTHETIC STUDIES', 'play; concepts', 'CHILDREN', '[Doe, J; Tran, M] Example Univ, Hanoi, Vietnam', 'Smith A, 2001, CHILD DEV, V72, P1; Lee B, 2010, MATH ED, V5, P2', 3, 4, 2021, '10.1234/w1', 'WOS:000000001'],
  ['J', 'Lee, B', 'Lee, Bo', 'Écrire à l’école: une étude', 'REVUE SYNTHÉTIQUE', '', '', '[Lee, B] Univ Exemple, Paris, France', 'Smith A, 2001, CHILD DEV, V72, P1', 0, 0, 2019, '', 'WOS:000000002'],
];

function workbookStream() {
  // shared strings: every text cell, the French title stored as two-byte characters
  const strings = [];
  const si = (s) => { let i = strings.indexOf(s); if (i < 0) { i = strings.length; strings.push(s); } return i; };
  const sheetCells = [];
  header.forEach((h, c) => sheetCells.push(rec(0x00fd, Buffer.concat([cell(0, c), u32(si(h))]))));
  rows.forEach((r, i) => r.forEach((v, c) => {
    if (v === '') return;
    if (c === 9 && i === 0) return; // written below as a MULRK with the next column
    if (c === 10 && i === 0) return;
    if (typeof v === 'number' && c === 11) { const b = Buffer.alloc(8); b.writeDoubleLE(v); sheetCells.push(rec(0x0203, Buffer.concat([cell(i + 1, c), b]))); }
    else if (typeof v === 'number') sheetCells.push(rec(0x027e, Buffer.concat([cell(i + 1, c), u32(rk(v))])));
    else if (c === 0) sheetCells.push(rec(0x0204, Buffer.concat([cell(i + 1, c), narrow(v)]))); // a LABEL record
    else sheetCells.push(rec(0x00fd, Buffer.concat([cell(i + 1, c), u32(si(v))])));
  }));
  sheetCells.push(rec(0x00bd, Buffer.concat([u16(1), u16(9), u16(15), u32(rk(3)), u16(15), u32(rk(4)), u16(10)])));
  // SST, split into a CONTINUE record in the middle of the long references string
  const enc = strings.map((s) => (/[^\x00-\xff]/.test(s) ? wide(s) : narrow(s)));
  const sstBody = Buffer.concat([u32(strings.length), u32(strings.length), ...enc]);
  const refs = strings.indexOf(rows[0][8]);
  const refsStart = 8 + enc.slice(0, refs).reduce((t, b) => t + b.length, 0);
  const cut = refsStart + 3 + 20; // header of the string, then 20 of its characters
  const sst = Buffer.concat([rec(0x00fc, sstBody.subarray(0, cut)), rec(0x003c, Buffer.concat([Buffer.from([0]), sstBody.subarray(cut)]))]);
  const bofGlobals = rec(0x0809, Buffer.concat([u16(0x0600), u16(0x0005), Buffer.alloc(12)]));
  const name = Buffer.concat([Buffer.from([7, 0]), Buffer.from('savedre', 'latin1')]);
  const boundsheetLen = 4 + 4 + 2 + name.length;
  const globalsLen = bofGlobals.length + boundsheetLen + sst.length + 4;
  const boundsheet = rec(0x0085, Buffer.concat([u32(globalsLen), Buffer.from([0, 0]), name]));
  const sheet = Buffer.concat([rec(0x0809, Buffer.concat([u16(0x0600), u16(0x0010), Buffer.alloc(12)])), ...sheetCells, rec(0x000a, Buffer.alloc(0))]);
  return Buffer.concat([bofGlobals, boundsheet, sst, rec(0x000a, Buffer.alloc(0)), sheet]);
}

function compoundDocument(stream) {
  const SEC = 512;
  const padded = Buffer.concat([stream, Buffer.alloc(Math.max(4096, Math.ceil(stream.length / SEC) * SEC) - stream.length)]);
  const nStream = padded.length / SEC;
  const head = Buffer.alloc(512, 0);
  Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(head, 0);
  head.writeUInt16LE(0x3e, 24); head.writeUInt16LE(3, 26); head.writeUInt16LE(0xfffe, 28); head.writeUInt16LE(9, 30); head.writeUInt16LE(6, 32);
  head.writeUInt32LE(1, 44); head.writeUInt32LE(1, 48); head.writeUInt32LE(4096, 56); head.writeUInt32LE(0xfffffffe, 60); head.writeUInt32LE(0xfffffffe, 68);
  for (let i = 0; i < 109; i++) head.writeUInt32LE(i === 0 ? 0 : 0xffffffff, 76 + i * 4);
  const fat = Buffer.alloc(SEC, 0xff);
  fat.writeUInt32LE(0xfffffffd, 0); fat.writeUInt32LE(0xfffffffe, 4);
  for (let s = 0; s < nStream; s++) fat.writeUInt32LE(s === nStream - 1 ? 0xfffffffe : 3 + s, (2 + s) * 4);
  const entry = (name, type, start, size, child) => {
    const e = Buffer.alloc(128, 0);
    e.write(name, 0, 'utf16le'); e.writeUInt16LE((name.length + 1) * 2, 64); e[66] = type; e[67] = 1;
    e.writeUInt32LE(0xffffffff, 68); e.writeUInt32LE(0xffffffff, 72); e.writeUInt32LE(child, 76);
    e.writeUInt32LE(start, 116); e.writeUInt32LE(size, 120);
    return e;
  };
  const dir = Buffer.concat([entry('Root Entry', 5, 0xfffffffe, 0, 1), entry('Workbook', 2, 2, padded.length, 0xffffffff), Buffer.alloc(256)]);
  const all = Buffer.concat([head, fat, dir, padded]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength);
}

test('an .xls workbook is read: shared strings across CONTINUE, labels, numbers, RK and MULRK', () => {
  const buf = compoundDocument(workbookStream());
  assert.ok(isXls(buf));
  const r = readXls(buf);
  assert.deepEqual(r[0], header);
  assert.equal(r[1][0], 'J');
  assert.equal(r[1][8], rows[0][8], 'a string split across SST and CONTINUE comes back whole');
  assert.equal(r[2][3], 'Écrire à l’école: une étude');
  assert.equal(r[1][9], '3');
  assert.equal(r[1][10], '4');
  assert.equal(r[1][11], '2021');
});

test('the Web of Science Excel export reads as Web of Science, and merges with the same records from plain text', () => {
  const res = parseFile(xlsToCsv(compoundDocument(workbookStream())), 'savedrecs.xls');
  assert.equal(res.records.length, 2);
  assert.match(res.label, /Web of Science/);
  const [a, b] = res.records;
  assert.equal(a.db, 'WoS');
  assert.deepEqual(a.authors, ['DOE J', 'TRAN M']);
  assert.equal(a.year, 2021);
  assert.equal(a.tc, 3);
  assert.equal(a.references.length, 2);
  assert.deepEqual(a.countries, ['Vietnam']);
  assert.equal(a.extId, 'WOS:000000001');
  assert.equal(b.title, 'Écrire à l’école: une étude');
});

test('records with the same Web of Science id merge even without a DOI', async () => {
  const { mergeRecords } = await import('../src/core/merge.js');
  const xls = parseFile(xlsToCsv(compoundDocument(workbookStream())), 'savedrecs.xls').records;
  const txt = parseFile(['FN Clarivate Analytics Web of Science', 'VR 1.0', 'PT J', 'AU Lee, B', 'AF Lee, Bo', 'TI Ecrire a l\'ecole: une etude', 'SO REVUE SYNTHETIQUE', 'PY 2019', 'UT WOS:000000002', 'ER', '', 'EF', ''].join('\n'), 'savedrecs.txt').records;
  const m = mergeRecords([...xls, ...txt]);
  assert.equal(m.records.length, 2);
});
