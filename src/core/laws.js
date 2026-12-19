// Bibliometric laws: Lotka (author productivity) and Bradford (core sources).
import { countBy } from './util.js';
import { linearFit } from './stats.js';

/**
 * Lotka's law: the number of authors with n papers is about C / n^beta.
 * Fitted by least squares on log-log values (Pao, 1985), with a Kolmogorov-Smirnov check
 * against the critical value 1.63 / sqrt(N) at the 0.01 level.
 */
export function lotka(records) {
  const perAuthor = countBy(records.flatMap((r) => r.authors));
  const dist = countBy([...perAuthor.values()]);
  const rows = [...dist].map(([n, authors]) => ({ n, authors })).sort((a, b) => a.n - b.n);
  const total = rows.reduce((s, r) => s + r.authors, 0);
  if (rows.length < 2) return { rows, beta: NaN, C: NaN, r2: NaN, ks: NaN, critical: NaN, fits: false, totalAuthors: total };
  const fit = linearFit(rows.map((r) => Math.log10(r.n)), rows.map((r) => Math.log10(r.authors)));
  const beta = -fit.b;
  // C so that the expected shares sum to 1 over n = 1..max
  const maxN = rows[rows.length - 1].n;
  let zsum = 0;
  for (let n = 1; n <= Math.max(maxN, 50); n++) zsum += 1 / n ** beta;
  const C = 1 / zsum;
  let cumObs = 0;
  let cumExp = 0;
  let ks = 0;
  for (let n = 1; n <= maxN; n++) {
    cumObs += (dist.get(n) || 0) / total;
    cumExp += C / n ** beta;
    ks = Math.max(ks, Math.abs(cumObs - cumExp));
  }
  const critical = 1.63 / Math.sqrt(total);
  rows.forEach((r) => {
    r.observedShare = r.authors / total;
    r.expectedShare = C / r.n ** beta;
  });
  return { rows, beta, C, r2: fit.r2, ks, critical, fits: ks <= critical, totalAuthors: total };
}

/** Bradford zones: sources sorted by output, split into three zones with about equal papers. */
export function bradford(records) {
  const counts = countBy(records.map((r) => r.source).filter(Boolean));
  const rows = [...counts].map(([source, documents]) => ({ source, documents })).sort((a, b) => b.documents - a.documents);
  const total = rows.reduce((s, r) => s + r.documents, 0);
  let cum = 0;
  rows.forEach((r, i) => {
    cum += r.documents;
    r.rank = i + 1;
    r.cumulative = cum;
    r.zone = cum <= total / 3 || i === 0 ? 1 : cum <= (2 * total) / 3 ? 2 : 3;
  });
  const zones = [1, 2, 3].map((z) => ({ zone: z, sources: rows.filter((r) => r.zone === z).length, documents: rows.filter((r) => r.zone === z).reduce((s, r) => s + r.documents, 0) }));
  return { rows, zones };
}
