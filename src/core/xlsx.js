// Read the first worksheet of an Excel workbook (.xlsx), so an export opened and saved in Excel or
// Numbers can be uploaded as it is. No library: an .xlsx file is a zip of XML files, unzipped here with
// the browser's own DecompressionStream (also in Node 18 and later).

const td = new TextDecoder('utf-8');

/** The files inside a zip archive, as a map from name to a function that returns the bytes. */
function readZip(buf) {
  const bytes = new Uint8Array(buf);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('This file is not a readable .xlsx workbook.');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const files = new Map();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = td.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return data;
      if (method !== 8) throw new Error(`Unsupported compression in ${name}.`);
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
/** All the text runs of a shared or inline string, joined (rich text has several <t> parts). */
const textOf = (xml) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join('');

function colIndex(ref) {
  const letters = (ref.match(/^[A-Z]+/) || ['A'])[0];
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Rows of one worksheet as arrays of strings. */
function sheetRows(xml, shared) {
  const rows = [];
  for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1];
      const inner = cm[2] || '';
      const ref = (attrs.match(/\br="([A-Z]+\d+)"/) || [])[1];
      const type = (attrs.match(/\bt="(\w+)"/) || [])[1] || 'n';
      const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      let val = '';
      if (type === 's') val = shared[+v] ?? '';
      else if (type === 'inlineStr') val = textOf(inner);
      else if (type === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else if (v != null) val = decode(v);
      const i = ref ? colIndex(ref) : row.length;
      row[i] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows;
}

/** The rows of the first worksheet of an .xlsx workbook. */
export async function readXlsx(buf) {
  const files = readZip(buf);
  const get = async (name) => (files.has(name) ? td.decode(await files.get(name)()) : '');
  const shared = [...(await get('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  // the first sheet in the workbook's own order
  let target = 'xl/worksheets/sheet1.xml';
  const wb = await get('xl/workbook.xml');
  const rels = await get('xl/_rels/workbook.xml.rels');
  const rid = (wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/) || [])[1];
  if (rid) {
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${rid}"`));
    const t = rel && (rel.match(/Target="([^"]+)"/) || [])[1];
    if (t) target = t.startsWith('/') ? t.slice(1) : `xl/${t.replace(/^\.\//, '')}`;
  }
  if (!files.has(target)) target = [...files.keys()].find((k) => /^xl\/worksheets\/[^/]+\.xml$/.test(k)) || target;
  return sheetRows(await get(target), shared);
}

const csvCell = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * An .xlsx workbook as CSV text, starting at its header row: rows above it that hold a title or are
 * nearly empty (Numbers puts the sheet name in the first row) are left out.
 */
export async function xlsxToCsv(buf) {
  return rowsToCsv(await readXlsx(buf));
}

/** Rows as CSV text, from the header row on (the first of the top rows with at least three filled cells). */
export function rowsToCsv(rows) {
  const filled = (r) => r.filter((x) => String(x).trim()).length;
  let start = rows.findIndex((r, i) => i < 20 && filled(r) >= 3);
  if (start < 0) start = 0;
  return rows.slice(start).map((r) => r.map((x) => csvCell(String(x))).join(',')).join('\n');
}

/** True when the bytes start like a zip archive (an .xlsx file). */
export function isZip(buf) {
  const b = new Uint8Array(buf.slice ? buf.slice(0, 4) : buf);
  return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}
