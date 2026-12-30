// Author names, affiliations, countries and institutions.
import { stripAccents } from './util.js';

const PARTICLES = new Set(['van', 'von', 'de', 'der', 'den', 'da', 'di', 'del', 'della', 'dos', 'du', 'la', 'le', 'ter', 'ten', 'al', 'el', 'bin', 'ibn']);

function initialsOf(given) {
  const g = stripAccents(given).replace(/\(.*?\)/g, ' ').trim();
  if (!g) return '';
  // "AD" or "A.D." or "A D" already initials
  const compact = g.replace(/[\s.\-]/g, '');
  if (/^[A-Z]{1,4}$/.test(compact) && (g === g.toUpperCase())) return compact;
  return g
    .split(/[\s.\-]+/)
    .filter(Boolean)
    .map((t) => t[0].toUpperCase())
    .join('');
}

/**
 * Normalize an author name to the "SURNAME INITIALS" key used for counting and networks,
 * e.g. "Hoang, Anh Duc" -> "HOANG AD", "Anh Duc Hoang" -> "HOANG AD", "Hoang A.D." -> "HOANG AD".
 */
const GROUP_WORDS = /\b(committee|council|task force|section|group|association|society|organi[sz]ation|institute|consortium|collaborat\w*|investigators|network|academy|board|foundation|department|ministry|agency|services|centers?|centres?|commission|federation|university|working party|panel|team|study|alliance|office)\b/i;
/** True for a group or organisation listed as an author. */
export function isGroupAuthor(s) {
  const t = String(s || '').trim();
  if (!t || t.includes(',')) return false;
  return GROUP_WORDS.test(t) && t.split(/\s+/).length >= 2;
}

export function normalizeAuthor(raw) {
  let s = String(raw ?? '')
    .replace(/\(\d+\)/g, '') // Scopus author ids
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || /^\[?anonymous\]?$/i.test(s)) return '';
  // Group authors ("U.S. Preventive Services Task Force", "Committee on ...") are kept whole, not cut into surname and initials.
  if (isGroupAuthor(s)) return stripAccents(s).toUpperCase().replace(/[^A-Z0-9'&\- ]/g, '').replace(/\s+/g, ' ').trim();
  let surname;
  let given;
  if (s.includes(',')) {
    [surname, given] = s.split(/,(.*)/s).map((x) => (x || '').trim());
  } else {
    const toks = s.split(' ');
    const last = toks[toks.length - 1];
    if (toks.length > 1 && /^([A-Z]\.?){1,4}$/.test(last.replace(/-/g, ''))) {
      // "Hoang AD" or "Hoang A.D."
      given = last;
      surname = toks.slice(0, -1).join(' ');
    } else if (toks.length > 1) {
      // "Anh Duc Hoang": surname is last token plus any particles before it
      let i = toks.length - 1;
      while (i > 1 && PARTICLES.has(toks[i - 1].toLowerCase())) i--;
      surname = toks.slice(i).join(' ');
      given = toks.slice(0, i).join(' ');
    } else {
      surname = s;
      given = '';
    }
  }
  const sur = stripAccents(surname).toUpperCase().replace(/[^A-Z' \-]/g, '').replace(/\s+/g, ' ').trim();
  const ini = initialsOf(given);
  return ini ? `${sur} ${ini}` : sur;
}

// Country names and common variants found in WoS, Scopus, PubMed and OpenAlex affiliations.
const COUNTRY_VARIANTS = {
  USA: ['usa', 'united states', 'united states of america', 'u.s.a.', 'u.s.'],
  'United Kingdom': ['united kingdom', 'uk', 'england', 'scotland', 'wales', 'north ireland', 'northern ireland', 'great britain'],
  China: ['china', 'peoples r china', "people's republic of china", 'pr china', 'p.r. china'],
  'Hong Kong': ['hong kong'],
  Taiwan: ['taiwan'],
  'South Korea': ['south korea', 'korea', 'republic of korea', 'korea, republic of'],
  Vietnam: ['vietnam', 'viet nam'],
  Russia: ['russia', 'russian federation'],
  Iran: ['iran', 'islamic republic of iran'],
  Turkey: ['turkey', 'turkiye', 'türkiye'],
  Netherlands: ['netherlands', 'the netherlands'],
  'Czech Republic': ['czech republic', 'czechia'],
  'United Arab Emirates': ['united arab emirates', 'u arab emirates', 'uae'],
  'Saudi Arabia': ['saudi arabia'],
  'South Africa': ['south africa'],
  'New Zealand': ['new zealand'],
};
const SIMPLE = [
  'Afghanistan', 'Albania', 'Algeria', 'Argentina', 'Armenia', 'Australia', 'Austria', 'Azerbaijan', 'Bahrain', 'Bangladesh', 'Belarus', 'Belgium', 'Benin', 'Bhutan', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso', 'Cambodia', 'Cameroon', 'Canada', 'Chile', 'Colombia', 'Costa Rica', 'Croatia', 'Cuba', 'Cyprus', 'Denmark', 'Ecuador', 'Egypt', 'Estonia', 'Ethiopia', 'Fiji', 'Finland', 'France', 'Georgia', 'Germany', 'Ghana', 'Greece', 'Guatemala', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iraq', 'Ireland', 'Israel', 'Italy', 'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Latvia', 'Lebanon', 'Libya', 'Lithuania', 'Luxembourg', 'Macao', 'Madagascar', 'Malawi', 'Malaysia', 'Mali', 'Malta', 'Mexico', 'Moldova', 'Mongolia', 'Montenegro', 'Morocco', 'Mozambique', 'Myanmar', 'Namibia', 'Nepal', 'Nicaragua', 'Niger', 'Nigeria', 'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Palestine', 'Panama', 'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Romania', 'Rwanda', 'Senegal', 'Serbia', 'Singapore', 'Slovakia', 'Slovenia', 'Spain', 'Sri Lanka', 'Sudan', 'Sweden', 'Switzerland', 'Syria', 'Tanzania', 'Thailand', 'Tunisia', 'Uganda', 'Ukraine', 'Uruguay', 'Uzbekistan', 'Venezuela', 'Yemen', 'Zambia', 'Zimbabwe',
];
const COUNTRY_LOOKUP = new Map();
for (const [canon, vars] of Object.entries(COUNTRY_VARIANTS)) for (const v of vars) COUNTRY_LOOKUP.set(v, canon);
for (const c of SIMPLE) COUNTRY_LOOKUP.set(c.toLowerCase(), c);
const US_STATES = /\b(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)( \d{5})?$/;

/** Find the country of one affiliation string, or '' when none is recognised. */
export function countryOf(aff) {
  const parts = String(aff ?? '')
    .replace(/\.$/, '')
    .split(',')
    .map((x) => stripAccents(x).trim());
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i].toLowerCase().replace(/\.$/, '').trim();
    if (COUNTRY_LOOKUP.has(p)) return COUNTRY_LOOKUP.get(p);
    if (US_STATES.test(parts[i].trim()) && i === parts.length - 1) return 'USA';
    // "Peoples R China" style tails or "Hanoi 100000 Vietnam"
    for (const [k, v] of COUNTRY_LOOKUP) {
      if (k.length >= 3 && p.endsWith(' ' + k)) return v;
    }
  }
  return '';
}

const INST_WORDS = /\b(univ|university|universit|institut|institute|college|school|academy|acad|hospital|hosp|center|centre|ctr|polytechnic|ministry|council|foundation|laboratory|lab)\b/i;

/** Pick the institution part of one affiliation string. */
export function institutionOf(aff) {
  const parts = String(aff ?? '')
    .replace(/^\[[^\]]*\]\s*/, '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  if (!parts.length) return '';
  const hit = parts.find((p) => /\b(univ|university|universit)/i.test(p)) || parts.find((p) => INST_WORDS.test(p)) || parts[0];
  return stripAccents(hit).toUpperCase().replace(/\s+/g, ' ').replace(/\.$/, '').trim();
}
