// Read the first worksheet of an old-style Excel workbook (.xls, BIFF8), such as the "Excel" export of
// Web of Science. No library: the file is a compound document holding a "Workbook" stream of records,
// and only the records that hold cell values are read (shared strings, labels and numbers).
import { rowsToCsv } from './xlsx.js';

/** True when the bytes start like a compound document (an .xls file). */
export function isXls(buf) {
  const b = new Uint8Array(buf.slice ? buf.slice(0, 8) : buf);
  return b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0 && b[4] === 0xa1 && b[5] === 0xb1 && b[6] === 0x1a && b[7] === 0xe1;
}

const END = 0xfffffffe;
const FREE = 0xffffffff;

/** The streams of a compound document, by name. */
function readCfb(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (!isXls(buf)) throw new Error('This file is not a readable .xls workbook.');
  const secSize = 1 << dv.getUint16(30, true);
  const miniSize = 1 << dv.getUint16(32, true);
  const nFat = dv.getUint32(44, true);
  const dirStart = dv.getUint32(48, true);
  const miniCutoff = dv.getUint32(56, true);
  const miniFatStart = dv.getUint32(60, true);
  let difatSec = dv.getUint32(68, true);
  const sectorOffset = (s) => (s + 1) * secSize;
  // the sectors that hold the allocation table
  const fatSectors = [];
  for (let i = 0; i < 109 && fatSectors.length < nFat; i++) {
    const s = dv.getUint32(76 + i * 4, true);
    if (s !== FREE) fatSectors.push(s);
  }
  for (let guard = 0; difatSec !== END && difatSec !== FREE && fatSectors.length < nFat && guard < 10000; guard++) {
    const off = sectorOffset(difatSec);
    for (let i = 0; i < secSize / 4 - 1 && fatSectors.length < nFat; i++) fatSectors.push(dv.getUint32(off + i * 4, true));
    difatSec = dv.getUint32(off + secSize - 4, true);
  }
  const fat = new Uint32Array(fatSectors.length * (secSize / 4));
  fatSectors.forEach((s, k) => {
    const off = sectorOffset(s);
    for (let i = 0; i < secSize / 4; i++) fat[k * (secSize / 4) + i] = dv.getUint32(off + i * 4, true);
  });
  const chain = (start, table) => {
    const out = [];
    for (let s = start, guard = 0; s !== END && s !== FREE && s < table.length && guard < 1e6; s = table[s], guard++) out.push(s);
    return out;
  };
  const readChain = (start, size) => {
    const secs = chain(start, fat);
    const out = new Uint8Array(secs.length * secSize);
    secs.forEach((s, i) => out.set(u8.subarray(sectorOffset(s), sectorOffset(s) + secSize), i * secSize));
    return size == null ? out : out.subarray(0, size);
  };
  // directory entries
  const dir = readChain(dirStart);
  const ddv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
  const entries = [];
  for (let off = 0; off + 128 <= dir.length; off += 128) {
    const nameLen = ddv.getUint16(off + 64, true);
    const type = dir[off + 66];
    if (!type) continue;
    let name = '';
    for (let i = 0; i < Math.max(0, nameLen / 2 - 1); i++) name += String.fromCharCode(ddv.getUint16(off + i * 2, true));
    entries.push({ name, type, start: ddv.getUint32(off + 116, true), size: ddv.getUint32(off + 120, true) });
  }
  const root = entries.find((e) => e.type === 5);
  const get = (name) => {
    const e = entries.find((x) => x.type === 2 && x.name.toLowerCase() === name.toLowerCase());
    if (!e) return null;
    if (e.size >= miniCutoff || !root) return readChain(e.start, e.size);
    // a small stream lives in the mini stream
    const miniFat = (() => {
      const raw = readChain(miniFatStart);
      const t = new Uint32Array(raw.length / 4);
      const rdv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      for (let i = 0; i < t.length; i++) t[i] = rdv.getUint32(i * 4, true);
      return t;
    })();
    const ministream = readChain(root.start, root.size);
    const secs = chain(e.start, miniFat);
    const out = new Uint8Array(secs.length * miniSize);
    secs.forEach((s, i) => out.set(ministream.subarray(s * miniSize, (s + 1) * miniSize), i * miniSize));
    return out.subarray(0, e.size);
  };
  return { get };
}

const latin1 = new TextDecoder('latin1');
const utf16 = new TextDecoder('utf-16le');

/** A number stored in the compact RK form. */
function rkValue(rk) {
  let v;
  if (rk & 2) v = rk >> 2;
  else {
    const b = new DataView(new ArrayBuffer(8));
    b.setUint32(4, rk & 0xfffffffc, true);
    v = b.getFloat64(0, true);
  }
  return rk & 1 ? v / 100 : v;
}

function numText(v) {
  return Number.isInteger(v) ? String(v) : String(+v.toPrecision(15));
}

/** The records of a BIFF8 stream: [{ type, data, offset }]. */
function records(stream) {
  const dv = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  const out = [];
  for (let p = 0; p + 4 <= stream.length; ) {
    const type = dv.getUint16(p, true);
    const len = dv.getUint16(p + 2, true);
    out.push({ type, offset: p, data: stream.subarray(p + 4, p + 4 + len) });
    p += 4 + len;
  }
  return out;
}

/** Shared strings, read across the SST record and the CONTINUE records after it. */
function sharedStrings(chunks) {
  const strings = [];
  if (!chunks.length) return strings;
  let ci = 0;
  let pos = 8;
  const dvOf = (c) => new DataView(c.buffer, c.byteOffset, c.byteLength);
  const unique = dvOf(chunks[0]).getUint32(4, true);
  const next = () => {
    ci++;
    pos = 0;
  };
  const skip = (n) => {
    while (n > 0 && ci < chunks.length) {
      const avail = chunks[ci].length - pos;
      if (n < avail) {
        pos += n;
        return;
      }
      n -= avail;
      next();
    }
  };
  while (strings.length < unique && ci < chunks.length) {
    if (pos >= chunks[ci].length) {
      next();
      continue;
    }
    let c = chunks[ci];
    let dv = dvOf(c);
    const cch = dv.getUint16(pos, true);
    let flags = c[pos + 2];
    pos += 3;
    let runs = 0;
    let ext = 0;
    if (flags & 8) {
      runs = dv.getUint16(pos, true);
      pos += 2;
    }
    if (flags & 4) {
      ext = dv.getUint32(pos, true);
      pos += 4;
    }
    let text = '';
    let left = cch;
    while (left > 0 && ci < chunks.length) {
      if (pos >= chunks[ci].length) {
        next();
        if (ci >= chunks.length) break;
        flags = chunks[ci][pos++]; // a string that runs on into a CONTINUE record repeats its flags
      }
      c = chunks[ci];
      const wide = flags & 1;
      const avail = wide ? (c.length - pos) >> 1 : c.length - pos;
      const n = Math.min(left, avail);
      const bytes = c.subarray(pos, pos + n * (wide ? 2 : 1));
      text += wide ? utf16.decode(bytes) : latin1.decode(bytes);
      pos += bytes.length;
      left -= n;
    }
    skip(runs * 4 + ext);
    strings.push(text);
  }
  return strings;
}

/** A string written inside a record (LABEL, sheet names). Returns [text, bytesRead]. */
function unicodeString(data, p, lenBytes = 2) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const cch = lenBytes === 2 ? dv.getUint16(p, true) : data[p];
  const flags = data[p + lenBytes];
  let q = p + lenBytes + 1;
  if (flags & 8) q += 2;
  if (flags & 4) q += 4;
  const wide = flags & 1;
  const bytes = data.subarray(q, q + cch * (wide ? 2 : 1));
  return [wide ? utf16.decode(bytes) : latin1.decode(bytes), q + bytes.length - p];
}

/** The rows of the first worksheet of an .xls workbook, as arrays of strings. */
export function readXls(buf) {
  const cfb = readCfb(buf);
  const stream = cfb.get('Workbook') || cfb.get('Book');
  if (!stream) throw new Error('This .xls file has no workbook inside.');
  const recs = records(stream);
  // shared strings
  const sstAt = recs.findIndex((r) => r.type === 0x00fc);
  const chunks = [];
  if (sstAt >= 0) {
    chunks.push(recs[sstAt].data);
    for (let i = sstAt + 1; i < recs.length && recs[i].type === 0x003c; i++) chunks.push(recs[i].data);
  }
  const sst = sharedStrings(chunks);
  // the first worksheet, from the sheet list
  let sheetOffset = null;
  for (const r of recs) {
    if (r.type !== 0x0085) continue;
    const dv = new DataView(r.data.buffer, r.data.byteOffset, r.data.byteLength);
    if (r.data[5] === 0) {
      sheetOffset = dv.getUint32(0, true);
      break;
    }
  }
  let i = sheetOffset == null ? recs.findIndex((r, k) => k > 0 && r.type === 0x0809) : recs.findIndex((r) => r.offset === sheetOffset);
  if (i < 0) throw new Error('No worksheet was found in this .xls file.');
  const rows = [];
  const put = (r, c, v) => {
    (rows[r] ||= [])[c] = v;
  };
  let pendingFormula = null;
  for (i += 1; i < recs.length && recs[i].type !== 0x000a; i++) {
    const { type, data } = recs[i];
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const row = data.length >= 4 ? dv.getUint16(0, true) : 0;
    const col = data.length >= 4 ? dv.getUint16(2, true) : 0;
    if (type === 0x00fd) put(row, col, sst[dv.getUint32(6, true)] ?? ''); // LABELSST
    else if (type === 0x0203) put(row, col, numText(dv.getFloat64(6, true))); // NUMBER
    else if (type === 0x027e) put(row, col, numText(rkValue(dv.getUint32(6, true)))); // RK
    else if (type === 0x00bd) {
      // MULRK: several RK numbers in one row
      const last = dv.getUint16(data.length - 2, true);
      for (let c = col, p = 4; c <= last; c++, p += 6) put(row, c, numText(rkValue(dv.getUint32(p + 2, true))));
    } else if (type === 0x0204) put(row, col, unicodeString(data, 6)[0]); // LABEL
    else if (type === 0x0006) {
      // FORMULA: a cached number, or a string in the STRING record that follows
      if (dv.getUint16(12, true) === 0xffff) {
        if (data[6] === 0) pendingFormula = [row, col];
      } else put(row, col, numText(dv.getFloat64(6, true)));
    } else if (type === 0x0207 && pendingFormula) {
      put(pendingFormula[0], pendingFormula[1], unicodeString(data, 0)[0]);
      pendingFormula = null;
    }
  }
  return Array.from(rows, (r) => Array.from(r || [], (x) => x ?? ''));
}

/** An .xls workbook as CSV text, starting at its header row. */
export function xlsToCsv(buf) {
  return rowsToCsv(readXls(buf));
}
