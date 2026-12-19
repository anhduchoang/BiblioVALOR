// Small shared helpers. No DOM access here, so every core module runs in Node tests too.

/** Remove accents: "Hoàng" -> "Hoang". */
export function stripAccents(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Lower case, no accents, no punctuation, single spaces. Used for title matching. */
export function normalizeText(s) {
  return stripAccents(s)
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Clean a DOI to its bare lower-case form, or '' if it is not a DOI. */
export function normalizeDoi(s) {
  if (!s) return '';
  let d = String(s).trim().toLowerCase();
  d = d.replace(/^https?:\/\/(dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '');
  const m = d.match(/10\.\d{4,9}\/[^\s,;]+/);
  if (!m) return '';
  return m[0].replace(/[.)\]]+$/, '');
}

/** Character trigram set of a normalized string. */
export function trigrams(s) {
  const t = ` ${normalizeText(s)} `;
  const out = new Set();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
}

/** Dice coefficient on trigram sets, 0..1. */
export function diceSimilarity(a, b) {
  const A = a instanceof Set ? a : trigrams(a);
  const B = b instanceof Set ? b : trigrams(b);
  if (!A.size && !B.size) return 1;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return (2 * inter) / (A.size + B.size);
}

export function uniq(arr) {
  return [...new Set(arr)];
}

export function groupBy(arr, keyFn) {
  const m = new Map();
  for (const x of arr) {
    const k = keyFn(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}

export function countBy(arr) {
  const m = new Map();
  for (const x of arr) m.set(x, (m.get(x) || 0) + 1);
  return m;
}

export function sum(arr) {
  let s = 0;
  for (const x of arr) s += x;
  return s;
}

export function mean(arr) {
  return arr.length ? sum(arr) / arr.length : NaN;
}

export function median(arr) {
  if (!arr.length) return NaN;
  const a = [...arr].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export function quantile(arr, q) {
  if (!arr.length) return NaN;
  const a = [...arr].sort((x, y) => x - y);
  const pos = (a.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

/** Deterministic pseudo-random generator (mulberry32). Returns a function giving [0,1). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Round to n decimals, returning a number. */
export function round(x, n = 2) {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

/** Split a field like "a; b; c" into trimmed, non-empty parts. */
export function splitList(s, sep = /;/) {
  if (s == null) return [];
  return String(s)
    .split(sep)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function toInt(s) {
  const n = parseInt(String(s ?? '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}
