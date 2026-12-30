// Intellectual structure: co-citation network of cited references, bibliographic coupling of citing units,
// and the historiograph
// (the citation links among the most locally cited documents, laid out by year).
import { buildNetwork, components, normalize } from './network/graph.js';
import { leiden, clusterNetwork } from './network/leiden.js';
import { allCentralities } from './network/centrality.js';
import { forceLayout } from './network/layout.js';
import { clusterSummary } from './network/analysis.js';
import { normalizeDoi, stripAccents, normalizeText } from './util.js';

/**
 * Read one cited reference string (WoS, Scopus or a bare DOI/id) into its parts.
 * Returns { surname, initial, year, volume, page, doi, source, label }.
 */
export function parseReference(raw) {
  const ref = String(raw || '').trim();
  let doi = normalizeDoi((ref.match(/(?:doi[:\s]*|doi\.org\/)(10\.\d{4,9}\/[^\s,;]+)/i) || ref.match(/\b(10\.\d{4,9}\/[^\s,;]+)/) || [])[1] || '');
  // arXiv preprints: "arXiv:2110.14168", "10.48550/arXiv.2110.14168" and "...v2" are one work,
  // written as arXiv's own DOI so that spellings with and without a DOI meet
  const arxiv = (doi.startsWith('10.48550/') || !doi) && ref.match(/arxiv[:.\s]*(\d{4}\.\d{4,5})/i);
  if (arxiv) doi = `10.48550/arxiv.${arxiv[1]}`;
  const s = stripAccents(ref).replace(/[\u2010-\u2014]/g, '-');
  let surname = '';
  let initial = '';
  let year = null;
  let volume = '';
  let page = '';
  let source = '';
  const wos = s.match(/^\*?([^,]+?),\s*((?:19|20)\d{2}),\s*([^,]+)(.*)$/);
  if (wos) {
    // WoS: "Shulman LS, 1986, EDUC RESEARCHER, V15, P4, DOI ..."
    const name = wos[1].trim().split(/\s+/);
    if (name.length > 2 && !/^[A-Z]{1,4}$/.test(name[name.length - 1])) {
      // a group author, such as "AMERICAN PSYCHIATRIC ASSOCIATION, 2013, ..."
      surname = name.join(' ');
    } else {
      surname = name[0];
      initial = (name[1] || '').charAt(0);
    }
    year = +wos[2];
    source = wos[3].trim();
    volume = (wos[4].match(/\bV(\d+)/) || [])[1] || '';
    page = (wos[4].match(/\bP(\d+)/) || [])[1] || '';
  } else {
    // Scopus, older exports: "Shulman, L.S., Title (1986) Educational Researcher, 15 (2), pp. 4-14."
    // Scopus, 2025 on: "Shulman L.S., Title, Educational Researcher, 15, 2, pp. 4-14, (1986)"
    const y = s.match(/\(((?:19|20)\d{2})\)/);
    if (y) year = +y[1];
    const first = s.match(/^([A-Za-z'\- ]+?),\s*([A-Z])\./);
    if (first) {
      surname = first[1].trim().split(/\s+/).pop();
      initial = first[2];
    } else {
      // "Chang C-Y., ..." (surname, then initials) or "Ghosal Gaurav Rohit, ..." (surname, then given names)
      const tokens = s.split(',')[0].trim().split(/\s+/);
      if (tokens.length >= 2 && tokens.length <= 6 && tokens.every((t) => /^[A-Za-z'.\-]+$/.test(t))) {
        const last = tokens[tokens.length - 1];
        if (/\./.test(last) || /^[A-Z](?:-?[A-Z])*$/.test(last)) {
          surname = tokens[tokens.length - 2];
          initial = last.charAt(0);
        } else {
          surname = tokens[0];
          initial = tokens[1].charAt(0);
        }
      }
    }
    const tail = y ? s.slice(y.index + y[0].length) : '';
    const m = tail.match(/^\s*([^,]+),\s*(\d+)\s*(?:\([^)]*\))?\s*,\s*(?:pp?\.\s*)?([A-Za-z]?\d+)/);
    if (m) {
      source = m[1].trim();
      volume = m[2];
      page = m[3].replace(/^[A-Za-z]/, '');
    } else if (y && /^[\s.]*$/.test(tail)) {
      // year at the end: source, volume, issue and pages come before it
      const head = s.slice(0, y.index).replace(/[\s,]+$/, '');
      const n = head.match(/,\s*([^,]+?),\s*(\d+)\s*(?:,\s*[^,]{1,12})?(?:,\s*(?:pp?\.\s*)?([A-Za-z]?\d+)(?:\s*-\s*[A-Za-z]?\d+)?)?$/);
      if (n && !/^\d+$/.test(n[1].trim())) {
        source = n[1].trim();
        volume = n[2];
        page = (n[3] || '').replace(/^[A-Za-z]/, '');
      }
    } else if (tail) source = tail.split(',')[0].trim();
  }
  surname = surname.toUpperCase().replace(/[^A-Z'\- ]/g, '').replace(/\s+/g, ' ').trim();
  if (surname.length > 32) surname = surname.slice(0, 31) + '…';
  const label = surname && year ? `${surname} ${initial}${initial ? ' ' : ''}(${year})${source ? `, ${source.length > 28 ? source.slice(0, 27) + '…' : source}` : ''}` : doi ? `doi:${doi}` : ref.slice(0, 60);
  return { surname, initial, year, volume, page, doi, source, label };
}

/** The keys a reference can be matched by: DOI, and author-year-volume-page or author-year. */
function referenceKeys(p, raw) {
  const keys = [];
  if (p.doi) keys.push(`doi:${p.doi}`);
  if (p.surname && p.year && p.volume && p.page) keys.push(`svp:${p.surname}|${p.year}|${p.volume}|${p.page}`);
  if (!keys.length) keys.push(p.surname && p.year ? `sy:${p.surname}|${p.initial}|${p.year}` : `raw:${normalizeText(raw).slice(0, 80)}`);
  return keys;
}

/**
 * Give every cited reference a canonical id, joining spellings that share a DOI or an
 * author-year-volume-page key (so a WoS and a Scopus form of the same work meet).
 */
export function canonicalReferences(records, { names = {}, missing = [] } = {}) {
  const notFound = new Set(missing);
  // OpenAlex lists cited works by id (W123). Write each id as a readable reference when we can:
  // from the work's own record if it is in the dataset, else from names looked up on OpenAlex.
  const byWork = new Map();
  for (const r of records) for (const id of [r.extId, ...(r.extIds || [])]) if (id && /^W\d+$/.test(id)) byWork.set(id, r);
  const readable = (raw) => {
    const w = String(raw || '').trim();
    if (!/^W\d+$/.test(w)) return { raw, openalex: '' };
    const local = byWork.get(w);
    if (local) return { raw: recordReference(local), openalex: w };
    if (names[w]) return { raw: names[w], openalex: w };
    return { raw: w, openalex: w, unresolved: true };
  };
  const parent = new Map();
  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  const add = (x) => (parent.has(x) ? null : parent.set(x, x));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };
  const parsed = records.map((r) =>
    r.references.map((orig) => {
      const { raw, openalex, unresolved } = readable(orig);
      const p = parseReference(raw);
      if (unresolved) p.label = `OpenAlex ${openalex}${notFound.has(openalex) ? ' (not found)' : ''}`;
      const keys = referenceKeys(p, raw);
      if (openalex) keys.push(`oa:${openalex}`);
      keys.forEach(add);
      for (let i = 1; i < keys.length; i++) union(keys[0], keys[i]);
      return { p, keys, raw, openalex, unresolved };
    }),
  );
  const info = new Map();
  const perDoc = parsed.map((list) => {
    const ids = new Set();
    for (const { p, keys, raw, openalex, unresolved } of list) {
      const id = find(keys[0]);
      ids.add(id);
      const cur = info.get(id);
      // Prefer a label that has a short source (WoS style) and a DOI
      if (!cur) info.set(id, { label: p.label, doi: p.doi, year: p.year, surname: p.surname, examples: [raw], openalex, unresolved: !!unresolved });
      else {
        if (!cur.openalex && openalex) cur.openalex = openalex;
        if (cur.unresolved && !unresolved) {
          cur.unresolved = false;
          cur.label = p.label;
        }
        if (!cur.doi && p.doi) cur.doi = p.doi;
        if (!unresolved && p.source && p.source.length < 30 && (!cur.label.includes(',') || cur.label.length > p.label.length)) cur.label = p.label;
        if (cur.examples.length < 3 && !cur.examples.includes(raw)) cur.examples.push(raw);
      }
    }
    return [...ids];
  });
  return { perDoc, info };
}

/** Co-citation network: two references are linked when the same document cites both. */
export function coCitation(records, { minCitations = 3, topN = 60, normalization = 'association', resolution = 1, seed = 1, algorithm = 'leiden', names = {}, missing = [] } = {}) {
  const { perDoc, info } = canonicalReferences(records, { names, missing });
  const g = buildNetwork(perDoc, { minOcc: minCitations, topN, normalization });
  // make labels readable and unique
  const seen = new Map();
  const display = g.labels.map((id) => {
    let l = info.get(id)?.label || id;
    const n = (seen.get(l) || 0) + 1;
    seen.set(l, n);
    if (n > 1) l = `${l} [${n}]`;
    return l;
  });
  const byDoi = new Map(records.filter((r) => r.doi).map((r) => [r.doi, r]));
  const byWork = new Map();
  for (const r of records) for (const w of [r.extId, ...(r.extIds || [])]) if (w) byWork.set(w, r);
  // OpenAlex ids still without a name, most cited first, so the screen can offer to look them up
  const citedCount = new Map();
  perDoc.forEach((ids) => ids.forEach((x) => citedCount.set(x, (citedCount.get(x) || 0) + 1)));
  const unresolvedIds = [...info].filter(([, v]) => v.unresolved).sort((a, b) => (citedCount.get(b[0]) || 0) - (citedCount.get(a[0]) || 0)).map(([, v]) => v.openalex);
  const cl = g.labels.length ? clusterNetwork(g, { algorithm, resolution, seed }) : { membership: [], quality: 0, adj: g.adj };
  const { membership, quality } = cl;
  const cent = allCentralities(g.raw);
  const pos = g.labels.length ? forceLayout(cl.adj, { membership, seed }) : [];
  const nodes = g.labels.map((id, i) => {
    const inf = info.get(id) || {};
    const local = (inf.doi ? byDoi.get(inf.doi) : null) || (inf.openalex ? byWork.get(inf.openalex) : null);
    return {
      id: i,
      key: id,
      label: display[i],
      openalex: inf.openalex || '',
      unresolved: !!inf.unresolved,
      doi: inf.doi || '',
      year: inf.year,
      inDataset: !!local,
      title: local ? local.title : '',
      occurrences: g.size[i],
      citations: g.size[i],
      cluster: membership[i],
      x: pos[i]?.[0] ?? 0,
      y: pos[i]?.[1] ?? 0,
      degree: cent.degree[i],
      betweenness: cent.betweenness[i],
      pagerank: cent.pagerank[i],
    };
  });
  const gl = { ...g, labels: display };
  const comp = components(g.raw);
  return {
    nodes,
    graph: gl,
    membership,
    modularity: quality,
    clusters: clusterSummary(gl, membership),
    components: new Set(comp).size,
    edges: g.raw.reduce((t, m) => t + m.size, 0) / 2,
    distinctReferences: info.size,
    unresolvedIds,
    unresolvedShown: nodes.filter((n) => n.unresolved).length,
    citingDocuments: perDoc.filter((x) => x.length).length,
  };
}

/** A record written as a Web of Science style reference, so a cited work in the dataset gets a readable label. */
export function recordReference(r) {
  // with no author, the start of the title stands in, so the work is still recognisable
  const title = String(r.title || '').replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 5).join(' ').toUpperCase();
  const out = [(r.authors[0] || (title ? `${title}…` : 'ANON')).trim()];
  if (r.year) out.push(String(r.year));
  if (r.source) out.push(String(r.source).toUpperCase());
  if (r.volume) out.push(`V${r.volume}`);
  if (r.pages) out.push(`P${String(r.pages).split(/[-–]/)[0]}`);
  if (r.doi) out.push(`DOI ${r.doi}`);
  return out.join(', ');
}

/** Short label for a record: first author surname and year. */
export function shortLabel(r) {
  const sur = (r.authors[0] || 'ANON').split(' ')[0];
  return `${sur} ${r.year ?? ''}`.trim();
}

/**
 * Historiograph (Garfield, 2004): the most locally cited documents and the citation links among them.
 * Needs records with localRefs and lc (from computeLocalCitations).
 */
export function historiograph(records, { topN = 30 } = {}) {
  const ranked = records.filter((r) => (r.lc || 0) > 0).sort((a, b) => b.lc - a.lc || b.tc - a.tc).slice(0, topN);
  const keep = new Map(ranked.map((r, i) => [r.uid, i]));
  const edges = [];
  ranked.forEach((r, i) => {
    for (const u of r.localRefs || []) if (keep.has(u)) edges.push({ from: i, to: keep.get(u) });
  });
  // cluster the undirected version to colour the groups
  const adj = ranked.map(() => new Map());
  for (const e of edges) {
    adj[e.from].set(e.to, 1);
    adj[e.to].set(e.from, 1);
  }
  const { membership } = ranked.length ? leiden(adj, { seed: 1 }) : { membership: [] };
  const labels = new Map();
  const nodes = ranked.map((r, i) => {
    let l = shortLabel(r);
    const n = (labels.get(l) || 0) + 1;
    labels.set(l, n);
    if (n > 1) l += String.fromCharCode(96 + n);
    return { id: i, uid: r.uid, label: l, title: r.title, year: r.year, lc: r.lc, tc: r.tc, doi: r.doi, cluster: membership[i] ?? 0, citesIn: edges.filter((e) => e.to === i).length, citesOut: edges.filter((e) => e.from === i).length };
  });
  return { nodes, edges, totalWithLocalCitations: records.filter((r) => (r.lc || 0) > 0).length };
}

export const COUPLING_UNITS = [['documents', 'Documents'], ['authors', 'Authors'], ['sources', 'Sources']];

/**
 * Bibliographic coupling (Kessler, 1963): two citing units are linked when they cite the same works.
 * The link counts the shared cited works (for authors and sources, the product of how often each cites them).
 * unit: documents | authors | sources. The most cited units with references are kept (topN).
 * normalization: salton (cosine on the number of references), association, none.
 */
export function bibliographicCoupling(records, { unit = 'documents', topN = 60, minShared = 1, normalization = 'salton', resolution = 1, seed = 1, algorithm = 'leiden' } = {}) {
  const { perDoc } = canonicalReferences(records);
  const units = new Map();
  records.forEach((r, d) => {
    const refs = [...new Set(perDoc[d] || [])];
    if (!refs.length) return;
    const keys = unit === 'documents' ? [r.uid] : unit === 'authors' ? [...new Set(r.authors || [])] : [r.source || ''];
    for (const k of keys) {
      if (!k) continue;
      let u = units.get(k);
      if (!u) {
        u = { key: k, label: unit === 'documents' ? shortLabel(r) : k, refs: new Map(), docs: [], tc: 0, record: unit === 'documents' ? r : null };
        units.set(k, u);
      }
      u.docs.push(d);
      u.tc += r.tc || 0;
      for (const x of refs) u.refs.set(x, (u.refs.get(x) || 0) + 1);
    }
  });
  const pool = [...units.values()].sort((a, b) => b.tc - a.tc || b.refs.size - a.refs.size || (a.key < b.key ? -1 : 1)).slice(0, topN);
  const couple = (list) => {
    const inv = new Map();
    list.forEach((u, i) => {
      for (const [ref, c] of u.refs) {
        if (!inv.has(ref)) inv.set(ref, []);
        inv.get(ref).push([i, c]);
      }
    });
    const raw = list.map(() => new Map());
    for (const arr of inv.values())
      for (let a = 0; a < arr.length; a++)
        for (let b = a + 1; b < arr.length; b++) {
          const [i, ci] = arr[a];
          const [j, cj] = arr[b];
          const w = ci * cj;
          raw[i].set(j, (raw[i].get(j) || 0) + w);
          raw[j].set(i, (raw[j].get(i) || 0) + w);
        }
    for (const m of raw) for (const [j, w] of m) if (w < minShared) m.delete(j);
    return raw;
  };
  let raw = couple(pool);
  const list = pool.filter((_, i) => raw[i].size > 0);
  const isolated = pool.length - list.length;
  raw = couple(list);
  const refCount = list.map((u) => [...u.refs.values()].reduce((t, c) => t + c, 0));
  const adj = normalize(raw, refCount, normalization === 'salton' ? 'cosine' : normalization === 'association' ? 'association' : 'none');
  const seen = new Map();
  const labels = list.map((u) => {
    let l = u.label;
    const n = (seen.get(l) || 0) + 1;
    seen.set(l, n);
    return n > 1 ? `${l} [${n}]` : l;
  });
  const { membership, quality } = list.length ? clusterNetwork({ raw, adj }, { algorithm, resolution, seed }) : { membership: [], quality: 0 };
  const cent = allCentralities(raw);
  const pos = list.length ? forceLayout(adj, { membership, seed }) : [];
  const nodes = list.map((u, i) => ({
    id: i,
    key: u.key,
    label: labels[i],
    title: u.record ? u.record.title : '',
    year: u.record ? u.record.year : null,
    doi: u.record ? u.record.doi : '',
    documents: u.docs.length,
    references: u.refs.size,
    tc: u.tc,
    occurrences: u.tc + 1,
    coupling: [...raw[i].values()].reduce((t, w) => t + w, 0),
    partners: raw[i].size,
    cluster: membership[i],
    x: pos[i]?.[0] ?? 0,
    y: pos[i]?.[1] ?? 0,
    degree: cent.degree[i],
    betweenness: cent.betweenness[i],
    pagerank: cent.pagerank[i],
  }));
  const g = { labels, size: list.map((u) => u.tc + 1), raw, adj };
  const kwOf = (d) => new Set([...(records[d].authorKeywords || []), ...(records[d].indexKeywords || [])].map((x) => String(x).toLowerCase()));
  const allDocs = new Set(list.flatMap((u) => u.docs));
  const overall = new Map();
  for (const d of allDocs) for (const k of kwOf(d)) overall.set(k, (overall.get(k) || 0) + 1);
  const clusters = clusterSummary(g, membership).map((c) => {
    // Name each cluster by the keywords its documents use more often than the rest of the map.
    const docs = new Set();
    nodes.forEach((n, i) => n.cluster === c.cluster && list[i].docs.forEach((d) => docs.add(d)));
    const kw = new Map();
    for (const d of docs) for (const k of kwOf(d)) kw.set(k, (kw.get(k) || 0) + 1);
    const score = (k, n) => n / docs.size - overall.get(k) / allDocs.size;
    const top = [...kw].filter(([, n]) => n >= Math.min(2, docs.size)).sort((a, b) => score(b[0], b[1]) - score(a[0], a[1]) || b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(([k]) => k);
    return { ...c, keywords: top, label: top.slice(0, 3).join(' · ') || c.label, documents: docs.size };
  });
  return {
    unit,
    nodes,
    graph: g,
    membership,
    modularity: quality,
    clusters,
    isolated,
    edges: raw.reduce((t, m) => t + m.size, 0) / 2,
    unitsWithReferences: units.size,
  };
}
