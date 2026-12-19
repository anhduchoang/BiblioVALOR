// Shared loaders for tests: the synthetic sample, parsed, merged and cleaned.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseFile } from '../src/core/parsers/index.js';
import { mergeRecords } from '../src/core/merge.js';
import { computeLocalCitations } from '../src/core/citations.js';
import { suggestMerges, applyCleaning } from '../src/core/clean.js';

const here = dirname(fileURLToPath(import.meta.url));
export const sample = (name) => readFileSync(join(here, '..', 'samples', name), 'utf8');
export const answerKey = () => JSON.parse(sample('synthetic-answer-key.json'));

export function loadSample() {
  const wos = parseFile(sample('synthetic-wos.txt'), 'synthetic-wos.txt');
  const scopus = parseFile(sample('synthetic-scopus.csv'), 'synthetic-scopus.csv');
  const merged = mergeRecords([...wos.records, ...scopus.records]);
  const lc = computeLocalCitations(merged.records);
  const thesaurus = {};
  for (const g of suggestMerges(lc.records)) for (const v of g.variants) if (v.term !== g.target) thesaurus[v.term] = g.target;
  const records = applyCleaning(lc.records, { keywords: thesaurus });
  return { wos, scopus, merged, lc, records, thesaurus };
}
