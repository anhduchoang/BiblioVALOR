// Builds the synthetic sample files in samples/. All records, people and journals are invented.
// The data have a planted structure so the app's results can be checked against a known answer:
//  - three research communities with their own keywords and authors
//  - one bridge author (TRAN MINH) who writes with all three communities
//  - one rising author (LE HANH) who starts in 2023 and collaborates widely
//  - one highly cited author who writes alone (OKAFOR CHIDI)
//  - one well-connected author whose papers are rarely cited (BERGSTROM KARIN)
//  - one paper with very many citations that no paper in the set cites
//  - overlapping WoS and Scopus files, some overlaps without DOI and with changed titles
// Run: node scripts/make-samples.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rng } from '../src/core/util.js';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'samples');
const rand = rng(20261218);
const pick = (a) => a[Math.floor(rand() * a.length)];
const pickN = (a, n) => {
  const c = [...a];
  const r = [];
  while (r.length < n && c.length) r.push(c.splice(Math.floor(rand() * c.length), 1)[0]);
  return r;
};

const communities = [
  {
    id: 'A',
    keywords: ['teacher noticing', 'professional vision', 'video clubs', 'preservice teachers', 'classroom observation', 'mathematics teacher education', 'teachers noticing', 'behaviour'],
    journals: [['JOURNAL OF TEACHER VISION STUDIES', 'J TEACH VIS STUD'], ['INTERNATIONAL REVIEW OF MATHEMATICS TEACHING', 'INT REV MATH TEACH']],
    affs: ['Univ Northfield, Sch Educ, Boston, MA 02115 USA', 'Lakeside Univ, Inst Teacher Educ, Utrecht, Netherlands'],
    authors: [['Hansen', 'Emma'], ['Ortiz', 'Daniel'], ['Visser', 'Lotte'], ['Price', 'Jordan'], ['Moreau', 'Claire'], ['Becker', 'Lukas'], ['Silva', 'Ana'], ['Novak', 'Petra'], ['Reyes', 'Miguel'], ['Larsen', 'Ida']],
    titles: ['Developing %s through %s', 'How %s shapes %s in practice', 'A study of %s and %s', 'Supporting %s with %s'],
  },
  {
    id: 'B',
    keywords: ['mathematics anxiety', 'working memory', 'achievement', 'self-efficacy', 'primary school', 'attitudes', 'math anxiety', 'behavior'],
    journals: [['JOURNAL OF NUMERICAL COGNITION AND LEARNING', 'J NUMER COGN LEARN'], ['EDUCATIONAL MIND REVIEW', 'EDUC MIND REV']],
    affs: ['Univ Westbridge, Dept Psychol, Leeds, England', 'Rhine Valley Univ, Inst Educ Sci, Bonn, Germany', 'East Lake Normal Univ, Sch Educ, Wuhan, Peoples R China'],
    authors: [['Walker', 'Hannah'], ['Schmidt', 'Jonas'], ['Chen', 'Wei'], ['Murphy', 'Sean'], ['Wang', 'Li'], ['Fischer', 'Mia'], ['Patel', 'Ravi'], ['Zhou', 'Yan'], ['Kelly', 'Aoife'], ['Braun', 'Felix']],
    titles: ['The role of %s in %s', '%s and %s: a longitudinal study', 'Effects of %s on %s', 'Exploring %s and %s among pupils'],
  },
  {
    id: 'C',
    keywords: ['lesson study', 'professional development', 'teacher collaboration', 'curriculum', 'knowledge for teaching', 'lesson study (LS)', 'professional-development', 'Japan'],
    journals: [['JOURNAL OF COLLABORATIVE TEACHER LEARNING', 'J COLLAB TEACH LEARN'], ['ASIAN PACIFIC MATHEMATICS EDUCATION', 'ASIAN PAC MATH EDUC']],
    affs: ['Kanto Univ Educ, Grad Sch Educ, Tokyo, Japan', 'Central Vietnam Univ, Fac Math Educ, Da Nang, Vietnam', 'Univ Greenhill, Coll Educ, Austin, TX 78712 USA'],
    authors: [['Tanaka', 'Yuki'], ['Sato', 'Haruto'], ['Nguyen', 'Thi Lan'], ['Pham', 'Van Duc'], ['Miller', 'Grace'], ['Yamada', 'Aoi'], ['Vo', 'Thanh Binh'], ['Kobayashi', 'Ren'], ['Davis', 'Owen'], ['Hoang', 'Mai']],
    titles: ['%s as a route to %s', 'Building %s through %s', '%s in schools: lessons for %s', 'Teachers learning %s via %s'],
  },
];
const shared = ['mathematics education', 'teachers', 'qualitative research'];
const bridge = { name: ['Tran', 'Minh'], aff: 'Central Vietnam Univ, Fac Math Educ, Da Nang, Vietnam' };
const rising = { name: ['Le', 'Hanh'], aff: 'Lakeside Univ, Inst Teacher Educ, Utrecht, Netherlands' };
const star = { name: ['Okafor', 'Chidi'], aff: 'Univ Westbridge, Dept Psychol, Leeds, England' };
const connector = { name: ['Bergstrom', 'Karin'], aff: 'Nordic Inst Teaching, Uppsala, Sweden' };

const docs = [];
let doiN = 1000;
function addDoc(c, year, authors, extra = {}) {
  const kws = pickN(c.keywords.slice(0, 6), 3 + Math.floor(rand() * 2));
  if (rand() < 0.35) kws.push(pick(c.keywords.slice(6)));
  if (rand() < 0.4) kws.push(pick(shared));
  const tmpl = pick(c.titles);
  const title = tmpl.replace('%s', kws[0]).replace('%s', kws[1]);
  const j = pick(c.journals);
  const age = 2026 - year;
  const tc = extra.tc ?? Math.max(0, Math.round((rand() * 8 + 1) * age * (0.6 + rand())));
  docs.push({
    i: docs.length,
    c,
    year,
    authors,
    title: title.charAt(0).toUpperCase() + title.slice(1),
    keywords: [...new Set(kws)],
    journal: j,
    vol: year - 2000,
    issue: 1 + Math.floor(rand() * 4),
    page: 1 + Math.floor(rand() * 300),
    tc,
    doi: `10.99999/synth.${doiN++}`,
    refs: [],
    ...extra,
  });
}

for (let year = 2013; year <= 2026; year++) {
  const perYear = year === 2026 ? 3 : 6 + Math.floor((year - 2013) * 0.6);
  for (let k = 0; k < perYear; k++) {
    const c = communities[k % 3];
    const n = 2 + Math.floor(rand() * 3);
    const auths = pickN(c.authors, n).map((a) => ({ name: a, aff: pick(c.affs) }));
    if (rand() < 0.12) auths.push({ name: bridge.name, aff: bridge.aff });
    if (c.id !== 'B' && rand() < 0.16) auths.push({ name: connector.name, aff: connector.aff });
    if (year >= 2023 && c.id === 'A' && rand() < 0.7) auths.push({ name: rising.name, aff: rising.aff });
    addDoc(c, year, auths);
  }
}
// The isolated star: single-author, highly cited papers in community B
for (const [y, tc] of [[2014, 420], [2016, 310], [2019, 180]]) addDoc(communities[1], y, [{ name: star.name, aff: star.aff }], { tc });
// The paper with very many citations that nobody in the set cites (community B, 2013)
addDoc(communities[1], 2013, [{ name: ['Fischer', 'Mia'], aff: communities[1].affs[1] }, { name: ['Murphy', 'Sean'], aff: communities[1].affs[0] }], { tc: 950, uncited: true });
// The connector's papers get few citations
for (const d of docs) if (d.authors.some((a) => a.name[0] === 'Bergstrom')) d.tc = Math.round(d.tc * 0.15);
// The bridge appears in each community at least twice
for (const c of communities) for (const y of [2017, 2021]) addDoc(c, y, [...pickN(c.authors, 2).map((a) => ({ name: a, aff: pick(c.affs) })), { name: bridge.name, aff: bridge.aff }]);

docs.sort((a, b) => a.year - b.year || a.i - b.i);
docs.forEach((d, i) => (d.i = i));

// Policy actors for the weighted impact analysis. Chosen by position, not by the random stream,
// so the rest of the sample (and its answer key) stays the same.
const POLICY_AFFS = {
  A: 'Minist Educ Culture & Sci, Dept Teacher Policy, The Hague, Netherlands',
  B: 'OECD, Directorate Educ & Skills, Paris, France',
  C: 'Minist Educ & Training, Dept Teacher Management, Hanoi, Vietnam',
};
const PLANTED = new Set(['Tran', 'Le', 'Okafor', 'Bergstrom']);
for (const d of docs) {
  const every = { A: 6, B: 7, C: 4 }[d.c.id];
  if (d.i % every !== 0 || d.authors.length < 2) continue;
  const k = d.authors.map((a) => a.name[0]).findIndex((n) => !PLANTED.has(n));
  if (k >= 0) d.authors[k] = { ...d.authors[k], aff: POLICY_AFFS[d.c.id] };
}
// The hidden connector co-writes with the Vietnamese ministry: rarely cited, but used in policy.
for (const d of docs) if (d.authors.some((a) => a.name[0] === 'Bergstrom') && d.c.id === 'C') {
  const k = d.authors.findIndex((a) => !PLANTED.has(a.name[0]));
  if (k >= 0) d.authors[k] = { ...d.authors[k], aff: POLICY_AFFS.C };
}

// Citations: each paper cites 3-7 earlier papers, mostly in its own community; star papers are cited often
for (const d of docs) {
  const earlier = docs.filter((e) => e.year < d.year && !e.uncited);
  if (!earlier.length) continue;
  const same = earlier.filter((e) => e.c === d.c);
  const n = 3 + Math.floor(rand() * 5);
  const chosen = new Set();
  for (let k = 0; k < n; k++) {
    const pool = rand() < 0.75 && same.length ? same : earlier;
    chosen.add(pick(pool));
  }
  const stars = earlier.filter((e) => e.authors.length === 1 && e.authors[0].name[0] === 'Okafor');
  if (d.c.id === 'B' && stars.length && rand() < 0.5) chosen.add(pick(stars));
  d.refs = [...chosen];
}
const classics = [
  { wos: 'Shulman LS, 1986, EDUC RESEARCHER, V15, P4, DOI 10.3102/0013189X015002004', scopus: 'Shulman, L.S., Those who understand: Knowledge growth in teaching (1986) Educational Researcher, 15 (2), pp. 4-14.' },
  { wos: 'Ball DL, 2008, J TEACH EDUC, V59, P389, DOI 10.1177/0022487108324554', scopus: 'Ball, D.L., Thames, M.H., Phelps, G., Content knowledge for teaching: What makes it special? (2008) Journal of Teacher Education, 59 (5), pp. 389-407.' },
  { wos: 'Ashcraft MH, 2002, CURR DIR PSYCHOL SCI, V11, P181, DOI 10.1111/1467-8721.00196', scopus: 'Ashcraft, M.H., Math anxiety: Personal, educational, and cognitive consequences (2002) Current Directions in Psychological Science, 11 (5), pp. 181-185.' },
];

const initials = (g) => g.split(/[\s-]+/).map((x) => x[0]).join('');
const wosAu = (a) => `${a.name[0]}, ${initials(a.name[1])}`;
const wosAf = (a) => `${a.name[0]}, ${a.name[1]}`;

function wosRef(e) {
  return `${e.authors[0].name[0]} ${initials(e.authors[0].name[1])}, ${e.year}, ${e.journal[1]}, V${e.vol}, P${e.page}, DOI ${e.doi}`;
}
function scopusRef(e, withDoi) {
  const au = e.authors.map((a) => `${a.name[0]}, ${initials(a.name[1]).split('').join('.')}.`).join(', ');
  const tail = withDoi ? ` DOI: ${e.doi}` : '';
  return `${au}, ${e.title} (${e.year}) ${e.journal[0].replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase())}, ${e.vol} (${e.issue}), pp. ${e.page}-${e.page + 14}.${tail}`;
}

// WoS file: first 125 papers. Scopus file: papers 40 onwards.
const wosDocs = docs.slice(0, 125);
const scopusDocs = docs.slice(40);

function wosRecord(d) {
  const L = [];
  const multi = (tag, arr) => arr.forEach((v, k) => L.push(`${k ? '  ' : tag} ${v}`));
  L.push('PT J');
  multi('AU', d.authors.map(wosAu));
  multi('AF', d.authors.map(wosAf));
  L.push(`TI ${d.title}`);
  L.push(`SO ${d.journal[0]}`);
  L.push('LA English');
  L.push(`DT ${d.i % 17 === 0 ? 'Review' : 'Article'}`);
  L.push(`DE ${d.keywords.join('; ')}`);
  L.push(`AB This synthetic abstract describes a study on ${d.keywords.join(', ')}.`);
  const byAff = new Map();
  for (const a of d.authors) {
    if (!byAff.has(a.aff)) byAff.set(a.aff, []);
    byAff.get(a.aff).push(wosAf(a));
  }
  multi('C1', [...byAff].map(([aff, names]) => `[${names.join('; ')}] ${aff}.`));
  const refs = [...d.refs.map(wosRef), ...(d.i % 3 === 0 ? [classics[d.c.id === 'B' ? 2 : d.i % 2].wos] : [])];
  if (refs.length) multi('CR', refs);
  L.push(`NR ${refs.length}`);
  L.push(`TC ${d.tc}`);
  L.push(`Z9 ${d.tc + 2}`);
  L.push(`PY ${d.year}`);
  if (d.year === 2026) L.push('EA MAR 2026');
  L.push(`VL ${d.vol}`);
  L.push(`IS ${d.issue}`);
  L.push(`BP ${d.page}`);
  L.push(`EP ${d.page + 14}`);
  L.push(`DI ${d.doi}`);
  L.push(`UT WOS:SYNTH${String(d.i).padStart(6, '0')}`);
  L.push('ER');
  return L.join('\n');
}
const wosText = ['FN Synthetic sample in Clarivate Web of Science plain text layout', 'VR 1.0', ...wosDocs.map(wosRecord), 'EF', ''].join('\n');
writeFileSync(join(out, 'synthetic-wos.txt'), wosText);

const scopusCols = ['Authors', 'Author full names', 'Title', 'Year', 'Source title', 'Volume', 'Issue', 'Page start', 'Page end', 'Cited by', 'DOI', 'Affiliations', 'Authors with affiliations', 'Abstract', 'Author Keywords', 'Index Keywords', 'References', 'Language of Original Document', 'Document Type', 'Source', 'EID'];
const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
const scopusRows = scopusDocs.map((d) => {
  const overlap = d.i < 125;
  const noDoi = overlap && d.i % 7 === 0; // overlapping record without DOI
  const changedTitle = overlap && d.i % 11 === 0;
  const yearShift = overlap && d.i % 23 === 0 ? 1 : 0;
  let title = d.title;
  if (changedTitle) title = title.toUpperCase().replace(/ and /gi, ' & ') + '.';
  const refs = [...d.refs.map((e) => scopusRef(e, e.i % 2 === 0)), ...(d.i % 3 === 0 ? [classics[d.c.id === 'B' ? 2 : d.i % 2].scopus] : [])];
  return [
    d.authors.map((a) => `${a.name[0]} ${initials(a.name[1]).split('').join('.')}.`).join('; '),
    d.authors.map((a, k) => `${a.name[0]}, ${a.name[1]} (5700${d.i}${k})`).join('; '),
    title,
    d.year + yearShift,
    d.journal[0].replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()),
    d.vol,
    d.issue,
    d.page,
    d.page + 14,
    Math.round(d.tc * 1.15) + 1,
    noDoi ? '' : d.doi,
    [...new Set(d.authors.map((a) => a.aff))].join('; ').replace(/Peoples R China/g, 'China').replace(/England/g, 'United Kingdom').replace(/MA 02115 USA|TX 78712 USA/g, 'United States'),
    d.authors.map((a) => `${a.name[0]} ${initials(a.name[1]).split('').join('.')}., ${((t) => t.replace(/Peoples R China/g, 'China').replace(/England/g, 'United Kingdom').replace(/MA 02115 USA|TX 78712 USA/g, 'United States'))(a.aff)}`).join('; '),
    `This synthetic abstract describes a study on ${d.keywords.join(', ')}.`,
    d.keywords.join('; '),
    shared.slice(0, 1 + (d.i % 2)).join('; '),
    refs.join('; '),
    'English',
    d.i % 17 === 0 ? 'Review' : 'Article',
    'Scopus',
    `2-s2.0-SYNTH${d.i}`,
  ].map(esc).join(',');
});
writeFileSync(join(out, 'synthetic-scopus.csv'), '\uFEFF' + [scopusCols.map(esc).join(','), ...scopusRows].join('\n') + '\n');

const overlap = docs.filter((d) => d.i >= 40 && d.i < 125).length;
const truth = {
  note: 'Answer key for the synthetic sample. Every name, journal and DOI is invented.',
  totalUniquePapers: docs.length,
  wosRecords: wosDocs.length,
  scopusRecords: scopusDocs.length,
  overlapping: overlap,
  overlappingWithoutDoiInScopus: docs.filter((d) => d.i >= 40 && d.i < 125 && d.i % 7 === 0).length,
  communities: communities.map((c) => ({ id: c.id, keywords: c.keywords, authors: c.authors.map((a) => `${a[0].toUpperCase()} ${initials(a[1])}`) })),
  bridgeAuthor: 'TRAN M',
  risingAuthor: 'LE H',
  isolatedStar: 'OKAFOR C',
  hiddenConnector: 'BERGSTROM K',
  highlyCitedButLocallyUncited: docs.find((d) => d.uncited).title,
  policyBroker: 'BERGSTROM K (few citations, many policy mentions, ties to a ministry)',
};
// Synthetic policy uptake (mentions in policy documents), with its own random stream.
const prand = rng(4242);
const policyRows = docs.map((d) => {
  const govt = d.authors.some((a) => Object.values(POLICY_AFFS).includes(a.aff));
  const connector = d.authors.some((a) => a.name[0] === 'Bergstrom');
  let m = prand() < 0.5 ? 0 : Math.floor(prand() * 3);
  if (d.c.id === 'C') m += Math.floor(prand() * 3);
  if (govt) m += 3 + Math.floor(prand() * 4);
  if (connector) m += 6;
  return [d.doi, m];
});
writeFileSync(join(out, 'synthetic-policy-mentions.csv'), ['doi,policy_mentions', ...policyRows.map(([doi, m]) => `${doi},${m}`)].join('\n') + '\n');

// Synthetic researcher-coded keywords (K2K stage 5): educational level and study country,
// coded by coder A for every document and by coder B for every third one.
const crand = rng(777);
const LEVELS = { A: 'higher education', B: 'general education', C: 'general education' };
const OTHER = ['higher education', 'general education', 'lifelong learning', 'all levels'];
const codedRows = [];
for (const d of docs) {
  let level = LEVELS[d.c.id];
  if (d.c.id === 'C' && d.i % 5 === 0) level = 'lifelong learning';
  if (d.c.id === 'B' && d.i % 9 === 0) level = 'all levels';
  const aff = d.authors[d.authors.length - 1].aff;
  const country = aff.split(',').pop().replace(/[\d.]/g, '').replace(/\b(MA|TX)\b/, '').trim().replace(/^USA$/, 'United States').replace(/^England$/, 'United Kingdom').replace(/^Peoples R China$/, 'China');
  codedRows.push([d.doi, 'A', level, country]);
  if (d.i % 3 === 0) {
    const disagree = crand() < 0.15;
    codedRows.push([d.doi, 'B', disagree ? OTHER.find((o) => o !== level) : level, country]);
  }
}
writeFileSync(join(out, 'synthetic-coded-keywords.csv'), ['doi,coder,educational level,study country', ...codedRows.map((r) => r.map((v) => (/,/.test(v) ? `"${v}"` : v)).join(','))].join('\n') + '\n');

writeFileSync(join(out, 'synthetic-answer-key.json'), JSON.stringify(truth, null, 2));
console.log(truth);
