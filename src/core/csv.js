// RFC 4180 style CSV parser with quote handling, embedded newlines, BOM removal and
// delimiter detection (comma, tab, semicolon).

/**
 * Guesses the field delimiter of a CSV-like export (comma, semicolon or tab) from its first line, ignoring quoted text.
 * @param {*} text
 */
export function detectDelimiter(text) {
  const firstLine = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : text.length);
  const counts = { ',': 0, '\t': 0, ';': 0 };
  let inQ = false;
  for (const ch of firstLine) {
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch in counts) counts[ch]++;
  }
  let best = ',';
  for (const k of Object.keys(counts)) if (counts[k] > counts[best]) best = k;
  return best;
}

/** Parse CSV text into an array of rows (arrays of strings). */
export function parseCsvRows(text, delimiter) {
  text = String(text).replace(/^\uFEFF/, '');
  const d = delimiter || detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += ch;
    } else if (ch === '"' && field === '') {
      inQ = true;
    } else if (ch === d) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || (r.length === 1 && r[0].trim() !== ''));
}

/** Parse CSV text with a header row into objects. `skip` drops leading lines (Dimensions adds one). */
export function parseCsv(text, { delimiter, skip = 0 } = {}) {
  const rows = parseCsvRows(text, delimiter);
  const body = rows.slice(skip);
  if (!body.length) return { header: [], records: [] };
  const header = body[0].map((h) => h.trim());
  const records = body.slice(1).map((r) => {
    const o = {};
    header.forEach((h, i) => (o[h] = (r[i] ?? '').trim()));
    return o;
  });
  return { header, records };
}

/** Write rows (array of objects) to CSV text. columns: keys, or {key, label, get}. */
export function toCsv(rows, columns) {
  if (!rows.length && !columns) return '';
  const cols = (columns || Object.keys(rows[0])).map((c) => (typeof c === 'string' ? { key: c, label: c } : c));
  const esc = (v) => {
    if (v == null) return '';
    if (typeof v === 'number' && !Number.isInteger(v)) v = +v.toFixed(6);
    const s = Array.isArray(v) ? v.join('; ') : String(v);
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => esc(c.label ?? c.key)).join(','), ...rows.map((r) => cols.map((c) => esc(c.get ? c.get(r) : r[c.key])).join(','))].join('\n');
}
