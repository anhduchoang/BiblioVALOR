// Statistics used across the app: ranks, Spearman, Kendall tau-b, ARI, NMI, regression.

/** Average ranks (1 = smallest), ties get the mean rank. */
export function ranks(arr) {
  const idx = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(arr.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}

/**
 * Pearson correlation of two equally long numeric arrays (NaN when undefined).
 * @param {*} x
 * @param {*} y
 */
export function pearson(x, y) {
  const n = x.length;
  if (n < 2) return NaN;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN;
}

/**
 * Spearman rank correlation of two equally long numeric arrays, with ties given average ranks.
 * @param {*} x
 * @param {*} y
 */
export function spearman(x, y) {
  return pearson(ranks(x), ranks(y));
}

/** Kendall tau-b, O(n^2); fine for ranking tables of a few hundred items. */
export function kendallTauB(x, y) {
  const n = x.length;
  let c = 0;
  let d = 0;
  let tx = 0;
  let ty = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = Math.sign(x[i] - x[j]);
      const b = Math.sign(y[i] - y[j]);
      if (a === 0 && b === 0) continue;
      if (a === 0) tx++;
      else if (b === 0) ty++;
      else if (a === b) c++;
      else d++;
    }
  const denom = Math.sqrt((c + d + tx) * (c + d + ty));
  return denom ? (c - d) / denom : NaN;
}

function comb2(k) {
  return (k * (k - 1)) / 2;
}

/** Adjusted Rand index between two labelings of the same items. */
export function adjustedRand(a, b) {
  const n = a.length;
  if (n < 2) return 1;
  const table = new Map();
  const ca = new Map();
  const cb = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${a[i]}\u0000${b[i]}`;
    table.set(k, (table.get(k) || 0) + 1);
    ca.set(a[i], (ca.get(a[i]) || 0) + 1);
    cb.set(b[i], (cb.get(b[i]) || 0) + 1);
  }
  let sumIJ = 0;
  for (const v of table.values()) sumIJ += comb2(v);
  let sumA = 0;
  for (const v of ca.values()) sumA += comb2(v);
  let sumB = 0;
  for (const v of cb.values()) sumB += comb2(v);
  const expected = (sumA * sumB) / comb2(n);
  const max = (sumA + sumB) / 2;
  if (max === expected) return 1;
  return (sumIJ - expected) / (max - expected);
}

/** Normalized mutual information (arithmetic mean normalization). */
export function nmi(a, b) {
  const n = a.length;
  if (!n) return 1;
  const ia = toIndex(a);
  const ib = toIndex(b);
  const ka = Math.max(...ia) + 1;
  const kb = Math.max(...ib) + 1;
  const ca = new Array(ka).fill(0);
  const cb = new Array(kb).fill(0);
  const cab = new Map();
  for (let i = 0; i < n; i++) {
    ca[ia[i]]++;
    cb[ib[i]]++;
    const k = ia[i] * kb + ib[i];
    cab.set(k, (cab.get(k) || 0) + 1);
  }
  const H = (arr) => arr.reduce((h, v) => (v ? h - (v / n) * Math.log(v / n) : h), 0);
  let mi = 0;
  for (const [k, v] of cab) {
    const x = Math.floor(k / kb);
    const y = k % kb;
    mi += (v / n) * Math.log((v * n) / (ca[x] * cb[y]));
  }
  const ha = H(ca);
  const hb = H(cb);
  if (ha + hb === 0) return 1;
  return (2 * mi) / (ha + hb);
}

function toIndex(arr) {
  const m = new Map();
  return arr.map((v) => {
    if (!m.has(v)) m.set(v, m.size);
    return m.get(v);
  });
}

/** Ordinary least squares y = a + b x. */
export function linearFit(x, y) {
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  const b = sxx ? sxy / sxx : 0;
  const a = my - b * mx;
  const r2 = sxx && syy ? (sxy * sxy) / (sxx * syy) : 0;
  return { a, b, r2 };
}
