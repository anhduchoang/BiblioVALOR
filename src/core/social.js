// Social structure: countries' collaboration for the world map, and affiliation sectors
// (used by the weighted impact analysis).

// Names used by countryOf() that differ from the map's names.
const MAP_NAME = {
  USA: 'United States of America',
  'Czech Republic': 'Czechia',
  'Bosnia and Herzegovina': 'Bosnia and Herz.',
  'North Macedonia': 'Macedonia',
  'Dominican Republic': 'Dominican Rep.',
  'Central African Republic': 'Central African Rep.',
  'Democratic Republic of the Congo': 'Dem. Rep. Congo',
  "Cote d'Ivoire": "Côte d'Ivoire",
  'Ivory Coast': "Côte d'Ivoire",
  Eswatini: 'eSwatini',
  Swaziland: 'eSwatini',
  'South Sudan': 'S. Sudan',
};
/**
 * Country name as used by the world map, for names that differ between databases and the map data.
 * @param {*} country
 */
export const mapName = (country) => MAP_NAME[country] || country;

/**
 * Countries' collaboration: documents per country (any author) and documents shared by each pair.
 * opts.minPair drops weak links.
 */
export function countryCollaboration(records, { minPair = 1 } = {}) {
  const docs = new Map();
  const pairs = new Map();
  let multi = 0;
  for (const r of records) {
    const cs = [...new Set(r.countries || [])].sort();
    for (const c of cs) docs.set(c, (docs.get(c) || 0) + 1);
    if (cs.length > 1) multi++;
    for (let i = 0; i < cs.length; i++)
      for (let j = i + 1; j < cs.length; j++) {
        const k = `${cs[i]}|${cs[j]}`;
        pairs.set(k, (pairs.get(k) || 0) + 1);
      }
  }
  const countries = [...docs].map(([country, documents]) => {
    const partners = [...pairs].filter(([k]) => k.split('|').includes(country));
    return { country, mapName: mapName(country), documents, partners: partners.length, collaborations: partners.reduce((s, [, v]) => s + v, 0) };
  }).sort((a, b) => b.documents - a.documents);
  const links = [...pairs].filter(([, v]) => v >= minPair).map(([k, v]) => {
    const [a, b] = k.split('|');
    return { a, b, documents: v };
  }).sort((x, y) => y.documents - x.documents);
  return { countries, links, multiCountryDocuments: multi, withCountry: records.filter((r) => (r.countries || []).length).length };
}

// Sector of an affiliation, by rules on its words. A first, editable guess, not a classification.
const SECTOR_RULES = [
  ['international organisation', /\b(unesco|unicef|oecd|world bank|united nations|world health organi[sz]ation|european commission|asian development bank|international monetary fund|international labour|undp|unhcr|seameo|asean secretariat)\b/i],
  ['government', /\b(minist(ry|ere|erio)?|govt|government|parliament|national assembly)\b/i],
  ['academic', /\b(univ|universit\w*|college|polytech\w*|grad sch|faculty)\b/i],
  ['government', /\b(agency|bureau|municipal\w*|provincial|prefecture|commission|department of education|office of|state council|city council)\b/i],
  ['non-governmental organisation', /\b(foundation|fdn|ngo|trust|charity|association|assoc|alliance)\b/i],
  ['industry', /\b(ltd|inc|corp|corporation|company|gmbh|plc|llc|pvt|consulting|consultancy)\b/i],
  ['academic', /\b(school|sch|academy|acad)\b/i],
];

/**
 * Classifies an affiliation into a sector (academic, research institute, government, international organisation, non-governmental organisation, industry or other) by keyword rules.
 * @param {*} aff
 */
export function sectorOf(aff) {
  const s = String(aff || '');
  for (const [sector, re] of SECTOR_RULES) if (re.test(s)) return sector;
  return /\b(inst|institute|centre|center|ctr|lab)\b/i.test(s) ? 'research institute' : 'other';
}

export const SECTORS = ['academic', 'research institute', 'government', 'international organisation', 'non-governmental organisation', 'industry', 'other'];
