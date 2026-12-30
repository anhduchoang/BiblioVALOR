/**
 * BiblioVALOR analysis core: the entry point of the npm package.
 *
 * Each module of the core is exported as a namespace, so that functions with
 * the same purpose in different modules keep their own names. The core has no
 * dependencies and runs unchanged in Node.js 20 or later and in the browser.
 *
 * @example
 * import { readFileSync } from 'node:fs';
 * import { parsers, merge, performance, network, validation } from 'bibliovalor';
 *
 * const wos = parsers.parseFile(readFileSync('savedrecs.txt', 'utf8'), 'savedrecs.txt');
 * const scopus = parsers.parseFile(readFileSync('scopus.csv', 'utf8'), 'scopus.csv');
 * const { records } = merge.mergeRecords([...wos.records, ...scopus.records]);
 * console.log(performance.descriptives(records));
 * const map = network.analyseNetwork(records, { field: 'authorKeywords', minOcc: 3 });
 * const stability = validation.stability.clusteringStability(records, { field: 'authorKeywords' });
 * console.log(stability.flag, stability.summary);
 *
 * @module bibliovalor
 */
export * as parsers from './parsers/index.js';
export * as xlsx from './xlsx.js';
export * as xls from './xls.js';
export * as model from './model.js';
export * as merge from './merge.js';
export * as clean from './clean.js';
export * as names from './names.js';
export * as screen from './screen.js';
export * as citations from './citations.js';
export * as performance from './performance.js';
export * as laws from './laws.js';
export * as conceptual from './conceptual.js';
export * as intellectual from './intellectual.js';
export * as social from './social.js';
export * as impact from './impact.js';
export * as policy from './policy.js';
export * as k2k from './k2k.js';
export * as methods from './methods.js';
export * as report from './report.js';
export * as stats from './stats.js';
export * as util from './util.js';
export * as csv from './csv.js';
export * as exporter from './export.js';
export * as office from './office.js';

import * as graph from './network/graph.js';
import * as leiden from './network/leiden.js';
import * as centrality from './network/centrality.js';
import * as layout from './network/layout.js';
import * as brokerage from './network/brokerage.js';
import * as shapes from './network/shapes.js';
import * as analysis from './network/analysis.js';
/** Network building, clustering (Leiden, Louvain, VOS), centrality, brokerage and layout. */
export const network = { ...graph, ...leiden, ...centrality, ...layout, ...brokerage, ...shapes, ...analysis };

import * as flags from './validation/flags.js';
import * as stability from './validation/stability.js';
import * as sensitivity from './validation/sensitivity.js';
import * as position from './validation/position.js';
import * as rising from './validation/rising.js';
import * as contradictions from './validation/contradictions.js';
/** The validation module: each check returns a result with a Holds, Check or Weak flag. */
export const validation = { flags, stability, sensitivity, position, rising, contradictions };
