// File writers with no dependencies: CRC-32, a dpi stamp for PNG, uncompressed-or-PackBits TIFF,
// a stored (uncompressed) ZIP, and minimal Excel (.xlsx) and Word (.docx) tables built on it.

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/**
 * CRC-32 checksum of a byte range, as needed for the ZIP container of Word and Excel files.
 * @param {*} bytes
 * @param {*} [start=0]
 * @param {*} [end=bytes.length]
 */
export function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const enc = new TextEncoder();

/**
 * ---------- PNG: write the resolution (pHYs chunk) so journals see 300 or 600 dpi ----------
 * @param {*} png
 * @param {*} dpi
 */
export function pngWithDpi(png, dpi) {
  const bytes = png instanceof Uint8Array ? png : new Uint8Array(png);
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set(enc.encode('pHYs'), 4);
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  dv.setUint32(17, crc32(chunk, 4, 17));
  // drop an existing pHYs, then insert after IHDR (8-byte signature + 25-byte IHDR chunk)
  const parts = [bytes.subarray(0, 33), chunk];
  let p = 33;
  while (p < bytes.length) {
    const len = new DataView(bytes.buffer, bytes.byteOffset + p).getUint32(0);
    const type = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    const end = p + 12 + len;
    if (type !== 'pHYs') parts.push(bytes.subarray(p, end));
    p = end;
  }
  return concat(parts);
}

function concat(parts) {
  const n = parts.reduce((t, a) => t + a.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const a of parts) {
    out.set(a, o);
    o += a.length;
  }
  return out;
}

// ---------- TIFF: RGB, PackBits per row, resolution in dots per inch ----------
function packBits(row) {
  const out = [];
  let i = 0;
  while (i < row.length) {
    let run = 1;
    while (i + run < row.length && run < 128 && row[i + run] === row[i]) run++;
    if (run > 1) {
      out.push(257 - run, row[i]);
      i += run;
      continue;
    }
    let lit = 1;
    while (i + lit < row.length && lit < 128 && !(i + lit + 1 < row.length && row[i + lit] === row[i + lit + 1])) lit++;
    out.push(lit - 1);
    for (let k = 0; k < lit; k++) out.push(row[i + k]);
    i += lit;
  }
  return out;
}

/** rgba: Uint8ClampedArray/Uint8Array of width*height*4 (from canvas getImageData). Alpha is dropped. */
export function encodeTiff(rgba, width, height, dpi = 300) {
  const rowsPerStrip = 16;
  const strips = [];
  const row = new Uint8Array(width * 3);
  for (let y0 = 0; y0 < height; y0 += rowsPerStrip) {
    const bytes = [];
    for (let y = y0; y < Math.min(height, y0 + rowsPerStrip); y++) {
      for (let x = 0; x < width; x++) {
        const s = (y * width + x) * 4;
        row[x * 3] = rgba[s];
        row[x * 3 + 1] = rgba[s + 1];
        row[x * 3 + 2] = rgba[s + 2];
      }
      const pb = packBits(row);
      for (const b of pb) bytes.push(b);
    }
    strips.push(Uint8Array.from(bytes));
  }
  const nStrips = strips.length;
  const tags = 13;
  const ifdSize = 2 + tags * 12 + 4;
  const header = 8;
  const extraStart = header + ifdSize;
  // extra data: BitsPerSample (6), XRes (8), YRes (8), StripOffsets (4n), StripByteCounts (4n)
  const bpsOff = extraStart;
  const xresOff = bpsOff + 6;
  const yresOff = xresOff + 8;
  const offsOff = yresOff + 8;
  const cntOff = offsOff + 4 * nStrips;
  let dataOff = cntOff + 4 * nStrips;
  const total = dataOff + strips.reduce((t, s) => t + s.length, 0);
  const buf = new Uint8Array(total);
  const dv = new DataView(buf.buffer);
  buf.set([0x49, 0x49, 42, 0]);
  dv.setUint32(4, header, true);
  dv.setUint16(header, tags, true);
  let t = header + 2;
  const tag = (id, type, count, value) => {
    dv.setUint16(t, id, true);
    dv.setUint16(t + 2, type, true);
    dv.setUint32(t + 4, count, true);
    if (type === 3 && count === 1) dv.setUint16(t + 8, value, true);
    else dv.setUint32(t + 8, value, true);
    t += 12;
  };
  const SHORT = 3, LONG = 4, RATIONAL = 5;
  tag(256, LONG, 1, width);
  tag(257, LONG, 1, height);
  tag(258, SHORT, 3, bpsOff);
  tag(259, SHORT, 1, 32773); // PackBits
  tag(262, SHORT, 1, 2); // RGB
  tag(273, LONG, nStrips, nStrips === 1 ? dataOff : offsOff);
  tag(277, SHORT, 1, 3);
  tag(278, LONG, 1, rowsPerStrip);
  tag(279, LONG, nStrips, nStrips === 1 ? strips[0].length : cntOff);
  tag(282, RATIONAL, 1, xresOff);
  tag(283, RATIONAL, 1, yresOff);
  tag(284, SHORT, 1, 1);
  tag(296, SHORT, 1, 2); // inch
  dv.setUint32(t, 0, true);
  for (let k = 0; k < 3; k++) dv.setUint16(bpsOff + 2 * k, 8, true);
  dv.setUint32(xresOff, dpi, true);
  dv.setUint32(xresOff + 4, 1, true);
  dv.setUint32(yresOff, dpi, true);
  dv.setUint32(yresOff + 4, 1, true);
  strips.forEach((s, k) => {
    dv.setUint32(offsOff + 4 * k, dataOff, true);
    dv.setUint32(cntOff + 4 * k, s.length, true);
    buf.set(s, dataOff);
    dataOff += s.length;
  });
  return buf;
}

// ---------- ZIP (stored, no compression) ----------
/** files: [{name, data: string|Uint8Array}] -> Uint8Array */
export function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new Uint8Array(30 + name.length);
    const l = new DataView(lh.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x0800, true); // UTF-8 names
    l.setUint16(8, 0, true);
    l.setUint16(10, 0, true);
    l.setUint16(12, 0x21, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, data.length, true);
    l.setUint32(22, data.length, true);
    l.setUint16(26, name.length, true);
    lh.set(name, 30);
    locals.push(lh, data);
    const ch = new Uint8Array(46 + name.length);
    const c = new DataView(ch.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(12, 0, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true);
    c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    ch.set(name, 46);
    centrals.push(ch);
    offset += lh.length + data.length;
  }
  const cdSize = centrals.reduce((t, a) => t + a.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cdSize, true);
  e.setUint32(16, offset, true);
  return concat([...locals, ...centrals, end]);
}

const xml = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

function cellValue(r, c) {
  const v = c.get ? c.get(r) : r[c.key];
  return Array.isArray(v) ? v.join('; ') : v;
}

function colName(i) {
  let s = '';
  i++;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
}

/** Excel workbook with one sheet. columns: [{key, label, get?}] */
export function xlsxTable(rows, columns, { sheet = 'Table', note = '' } = {}) {
  const name = xml(String(sheet).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Table');
  const cell = (ref, v, style = 0) => {
    if (v == null || v === '') return '';
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${+v.toPrecision(12)}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  };
  const lines = [];
  let r = 1;
  if (note) lines.push(`<row r="${r}">${cell(`A${r++}`, note)}</row>`);
  lines.push(`<row r="${r}">${columns.map((c, i) => cell(`${colName(i)}${r}`, c.label ?? c.key, 1)).join('')}</row>`);
  r++;
  for (const row of rows) {
    lines.push(`<row r="${r}">${columns.map((c, i) => cell(`${colName(i)}${r}`, cellValue(row, c))).join('')}</row>`);
    r++;
  }
  const headRow = note ? 2 : 1;
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${lines.join('')}</sheetData></worksheet>`;
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheetXml },
  ]);
}

/** Word document with an optional title, a table in APA style (rules above and below the header and at the end) and a note. */
export function docxTable(rows, columns, { title = '', note = '', format = (v) => v } = {}) {
  const run = (text, bold = false, size = 20) => `<w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
  const para = (inner, { align = '', spacing = true } = {}) => `<w:p><w:pPr>${spacing ? '' : '<w:spacing w:before="0" w:after="0"/>'}${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr>${inner}</w:p>`;
  const border = (side) => `<w:${side} w:val="single" w:sz="6" w:space="0" w:color="000000"/>`;
  const tc = (text, { bold = false, top = false, bottom = false, num = false } = {}) =>
    `<w:tc><w:tcPr><w:tcBorders>${top ? border('top') : ''}${bottom ? border('bottom') : ''}</w:tcBorders></w:tcPr>${para(run(text, bold), { align: num ? 'right' : '', spacing: false })}</w:tc>`;
  const isNum = columns.map((c) => rows.some((r) => typeof cellValue(r, c) === 'number'));
  const head = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${columns.map((c, i) => tc(c.label ?? c.key, { bold: true, top: true, bottom: true, num: isNum[i] })).join('')}</w:tr>`;
  const body = rows.map((r, k) => `<w:tr>${columns.map((c, i) => {
    const v = cellValue(r, c);
    return tc(v == null ? '' : String(format(v, c)), { bottom: k === rows.length - 1, num: isNum[i] });
  }).join('')}</w:tr>`).join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${title ? para(run(title, true, 22)) : ''}<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblLayout w:type="autofit"/></w:tblPr>${head}${body}</w:tbl>${note ? para(`${run('Note. ', false, 18).replace('<w:rPr>', '<w:rPr><w:i/>')}${run(note, false, 18)}`) : ''}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: 'word/document.xml', data: doc },
  ]);
}

/** Word document of headed sections (for the methods text). sections: [{title, paragraphs}], references: [string] */
export function docxSections(sections, { title = '', references = [] } = {}) {
  const run = (text, { bold = false, size = 22, italic = false } = {}) => `<w:r><w:rPr>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
  const para = (inner, { indent = false, hanging = false } = {}) => `<w:p><w:pPr><w:spacing w:line="480" w:lineRule="auto"/>${indent ? '<w:ind w:firstLine="720"/>' : ''}${hanging ? '<w:ind w:left="720" w:hanging="720"/>' : ''}</w:pPr>${inner}</w:p>`;
  let body = title ? para(run(title, { bold: true, size: 24 })) : '';
  for (const s of sections) {
    body += para(run(s.title, { bold: true }));
    for (const p of s.paragraphs) body += para(run(p), { indent: true });
  }
  if (references.length) {
    body += para(run('References', { bold: true }));
    for (const r of references) body += para(run(r), { hanging: true });
  }
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: 'word/document.xml', data: doc },
  ]);
}
