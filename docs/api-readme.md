# BiblioVALOR analysis core: function reference

BiblioVALOR: Bibliometric Cleaning, Analysis, Interpretation, and Validation in the Browser.

These pages list the functions of the BiblioVALOR analysis core (`src/core`), generated from the comments in the code with JSDoc (`npm run docs`). The core has no dependencies and runs unchanged in Node.js 20 or later and in the browser.

Install from npm and import the modules as namespaces:

```js
import { readFileSync } from 'node:fs';
import { parsers, merge, performance, network, validation } from 'bibliovalor';

const wos = parsers.parseFile(readFileSync('savedrecs.txt', 'utf8'), 'savedrecs.txt');
const { records } = merge.mergeRecords(wos.records);
console.log(performance.descriptives(records));
const map = network.analyseNetwork(records, { field: 'authorKeywords', minOcc: 3 });
const check = validation.stability.clusteringStability(records, { field: 'authorKeywords' });
console.log(check.flag, check.summary);
```

To run the app itself on your computer without an internet connection: `npx bibliovalor --open`.

The user guide explains every screen: https://anhduchoang.github.io/BiblioVALOR/#guide. Please cite: Anh-Duc Hoang. (2026). anhduchoang/BiblioVALOR: BiblioVALOR Software for Bibliometrics data cleaning, analysis, and interpretations (Version Bibliometrics) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25437071
