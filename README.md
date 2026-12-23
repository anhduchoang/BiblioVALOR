# BiblioVALOR

<img src="assets/logo.png" alt="BiblioVALOR logo" width="260">

An open comprehensive bibliometrics cleaning, analysis, and interpretation platform. BiblioVALOR reads exports from Web of Science, Scopus and other databases, merges and cleans them, maps the field, and then tests whether the findings hold: across databases, settings and random starts.

It runs entirely in the browser and works offline. Uploaded files are not stored on external servers and might disappear after refresh, so save a project file to keep your work. Outside services (OpenAlex search, AI wording) are optional, off by default, and use settings and keys you enter, which stay on your computer and are never written into project files. There is nothing to install and no build step, so it can be served from GitHub Pages or any static host.

> Version 0.2.1, preview. ⓒ 2026 Anh-Duc Hoang. MIT License.

## User guide

The user guide explains every screen and function step by step, with worked examples from the open sample. Start at [docs/guide/index.md](docs/guide/index.md). Inside the app, the **Guide** link in the header opens the same pages, and each screen has a **Help** link to its own page. How to cite BiblioVALOR is in [docs/guide/how-to-cite.md](docs/guide/how-to-cite.md). The paper describing it is on arXiv: Hoang, A. D. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv. https://doi.org/10.48550/arXiv.2612.34500

## What it does

| Step | What you get |
| --- | --- |
| Upload | Optional OpenAlex search and import (off until turned on in Settings); automatic format detection; field completeness per database; a place to record each search string, export date and the count the search page reported |
| Merge | Export of the merged data as one CSV, with optional policy uptake columns to fill in; duplicates matched by DOI, then by title similarity with the same first author and year; uncertain pairs go to a review list and are merged only when you accept them; database priority you can reorder; citation counts compared across databases |
| Clean | Suggested keyword merges (plurals, spelling, hyphens, acronyms in brackets) that you accept one by one; generic terms removed; author name variants; harmonised document types; early access years; retracted papers |
| Screening and PRISMA | Filters for years, document types, languages and retractions; each needs a written reason; a PRISMA 2020 flow diagram from the real counts |
| Performance | Main information (growth rate stops before an incomplete export year), production and citations per year, authors with h, g, m, fractional counts and rank gap, ties kept at the cut-off, sources, documents with global and local citations, countries (single and multiple country papers), keywords, Lotka's law with a Kolmogorov–Smirnov test, Bradford zones |
| 2. Conceptual structure | Co-occurrence network (author or index keywords, thresholds, counting, association strength, cosine, Jaccard or inclusion; Leiden, Louvain or VOSviewer's clustering technique, each the best of 10 random starts; editable labels; Gephi and VOSviewer export); thematic map (Callon centrality and density); thematic evolution across periods with inclusion-index links; factorial analysis (correspondence analysis of the document-term matrix with Ward clustering) |
| 3. Intellectual structure | Co-citation network of cited references, joining WoS and Scopus spellings of one work by DOI or author, year, volume and page; bibliographic coupling of documents, authors or sources (research fronts, with a cluster map); historiograph of the most locally cited documents |
| 4. Social structure | Collaboration network of authors, institutions or countries with centralities and Burt's constraint; countries' collaboration world map |
| 5. Weighted impact analysis | First version for discussion: a composite score for experts, institutions or countries producing policy knowledge, from production, citations, policy uptake (fill in a template exported from the merged data, then upload it), network centrality, brokerage, cross-sector ties and recent activity; experts and institutions scored together, linked or not; user-set weights, four normalisations, two aggregations, and a sensitivity test with rank ranges, method comparison and leave-one-factor-out |
| K2K keyword analysis | The seven stages of the Keywords-to-Knowledge framework as in Table 2 of the manuscript (input, enrichment with researcher-coded keywords, standardization, selection, representation, interpretation, reporting), with Table 3 guidance on keyword fields, an article-based network, each with its checks, the minimum and extended reporting items, and a methods paragraph |
| Validation | Network position against citations (isolated stars, hidden connectors); bridge authors with brokerage roles; rising authors with evidence per time slice; clustering stability across seeds, resolutions, normalizations, thresholds and bootstrap samples, with a suggested resolution; source and threshold sensitivity; a contradiction list with a prompt and a note for each item |
| Report | A methods section written offline from what was done, with notes only you can give, checked against the reviewer questions in Hoang (2025, Tables 2 to 6), as text or Word; optional AI wording; a full HTML report; a project file to reopen work; a settings file so others can repeat the analysis |
| Figures and tables | Every chart and map can be saved as PNG or TIFF at 300, 600 or 1200 dpi, sized to a journal column (85, 130 or 174 mm, or your own), or as SVG; colour-blind-safe and greyscale palettes; every table as CSV, Excel or a Word table |
| Settings | Project file (records, settings, notes, weights and map edits in one file); chart colours; optional connections to OpenAlex and to an AI model (Claude with your own API key, or a model on your own computer through an OpenAI-compatible server such as Ollama or LM Studio) |

Each check ends with a plain flag: **Holds** (robust), **Check** (report with care) or **Weak** (do not rely on it alone).

## Supported formats

Web of Science plain text and tab-delimited, Scopus CSV and BibTeX, other BibTeX, PubMed MEDLINE, Lens.org CSV, Dimensions CSV, OpenAlex CSV and JSON. For local citations and the citation checks, export with cited references (WoS "Full record and cited references"; Scopus with "References" ticked).

## Run it

Any static file server works, because the browser loads the code as ES modules:

```bash
cd bibliovalor
python3 -m http.server 8080
# open http://localhost:8080
```

Opening `index.html` straight from the disk does not work in most browsers, because modules need a server.

### From R

The `bibliovalor` R package (in `r/`) bundles the app and serves it on your computer:

```r
library(bibliovalor)
srv <- run_app()    # opens the app in your browser
stop_app(srv)
```

`r/build-r-package.sh` copies the app into the package and builds the source tarball (see `r/README.md`).

### From Node.js

The same code is set up as an npm package with a small command-line server (Node.js 20 or newer):

```bash
npx bibliovalor --open          # from npm, once it is published
node bin/bibliovalor.js --open  # from this folder
```

The analysis functions can also be imported directly, for example `import { parsers, network, validation } from 'bibliovalor'`. Their help pages are in `docs/api/` (built with `npm run docs`).

## Test it

Needs Node.js 20 or later; there are no dependencies to install.

```bash
npm test
```

The tests check the parsers and merge against the sample's answer key, Leiden against the known best modularity of Zachary's karate club (0.4198), betweenness against reference values, every validation check against the patterns planted in the sample, and that every screen renders.

BiblioVALOR was also compared with bibliometrix 5.6 and VOSviewer 1.6.22 on 781 Scopus and 417 Web of Science records on AI and mathematical problem solving. Those records are not in this repository; cite them as: Hoang, A.-D. (2026). Research on Study of artificial intelligence (AI) and mathematical problem solving. [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.25433280

## Sample data

`samples/learning-styles/` holds the open sample: 1,834 real OpenAlex records (CC0) of articles and reviews citing Pashler et al. (2008) on learning styles. Its README explains how it was made and how to rebuild it with `scripts/build-learning-styles-sample.py`. Please cite the data it comes from: Hoang, A.-D., & Hoang, G. Q.-A. (2026). Data for the project “A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research” (https://doi.org/10.5281/zenodo.25093069).

`samples/` also holds made-up data written for this project by `scripts/make-samples.mjs` (run `npm run samples` to make it again). Every author, journal, title and DOI is invented; DOIs use the unassigned prefix 10.99999. It has 125 Web of Science and 93 Scopus records (133 unique papers) with known answers, listed in `samples/synthetic-answer-key.json`:

- three themes (teacher noticing, mathematics anxiety, lesson study) with spelling variants to clean,
- a bridge author (TRAN M), a rising author (LE H), an isolated star (OKAFOR C) and a hidden connector (BERGSTROM K),
- a paper with 950 citations that no paper in the set cites,
- duplicates across the two databases, some without DOI and with changed titles,
- an incomplete final year,
- a few ministry and OECD co-authors, a made-up policy uptake file (`synthetic-policy-mentions.csv`) in which BERGSTROM K is rarely cited but often used in policy, and a made-up coded keywords file (`synthetic-coded-keywords.csv`, educational level and study country, two coders) for K2K stage 2 (enrichment).

## Code layout

```
index.html            app page
css/app.css           styles (light and dark)
src/core/             analysis, no browser code; tested in Node
  parsers/            one file per database format
  merge.js clean.js screen.js citations.js performance.js laws.js
  network/            graph building, centrality, Leiden, layout, brokerage
  conceptual.js       thematic evolution, factorial analysis
  intellectual.js     co-citation, bibliographic coupling, historiograph
  social.js           country collaboration, affiliation sectors
  impact.js           weighted impact analysis
  k2k.js              K2K keyword analysis
  world-map.js        country outlines (generated by scripts/make-world.mjs)
  validation/         position, rising, stability, sensitivity, contradictions
  report.js export.js
  guide.js            user guide page list and Markdown reader
src/ui/               screens, charts, network view
src/core/index.js     entry point of the npm package
bin/bibliovalor.js    command-line server for the npm package
r/                    the R package (run_app(), help files, vignettes)
tests/                node --test
samples/ scripts/
assets/               logo and app icons (logo by Anh-Duc Hoang; vb-icon.svg is the vector mark)
vendor/world-atlas/   map source data and its licence
docs/                 method notes, the user guide (docs/guide/) and the API help pages (docs/api/)
```

## Limits in this preview

- Large exports (several thousand records) work, but the stability check reruns clustering many times; lower the number of bootstrap samples if it is slow.
- Work is saved in the browser's local storage when there is room. Save a project file to keep it safely.
- Topic models are planned for later releases, as are the Mac and Windows apps and the R package.
- The weighted impact analysis is a first version; its open questions are in `docs/weighted-impact-method.md`.
- Affiliation sectors are guessed from words in the affiliation and should be checked.

## Acknowledgement

BiblioVALOR is an independent implementation, co-developed by Anh-Duc Hoang and Claude. Its design learns from bibliometrix and Biblioshiny, which we acknowledge as its basis. It does not use or copy their code and is not affiliated with their authors.

Aria, M., & Cuccurullo, C. (2017). bibliometrix: An R-tool for comprehensive science mapping analysis. *Journal of Informetrics, 11*(4), 959–975. https://doi.org/10.1016/j.joi.2017.08.007

Methods follow Traag, Waltman and van Eck (2019) for Leiden; van Eck and Waltman (2009) for association strength; Brandes (2001) for betweenness; Burt (1992) for structural holes; Gould and Fernandez (1989) for brokerage roles; Hubert and Arabie (1985) for the adjusted Rand index; Pao (1985) for fitting Lotka's law; Callon, Courtial and Laville (1991) for the thematic map; Cobo et al. (2011) for thematic evolution; Small (1973) for co-citation; Kessler (1963) for bibliographic coupling; Garfield (2004) for the historiograph; the OECD and JRC Handbook on Constructing Composite Indicators (2008) for the weighted impact analysis; Pham, Luong and Hoang (under review) for the K2K framework.

Map outlines come from Natural Earth 1:110m (public domain) through world-atlas by Mike Bostock (ISC licence; the licence is in `vendor/world-atlas/LICENSE`).

## Credit and licence

ⓒ 2026 Anh-Duc Hoang. Released under the MIT License; see `LICENSE`.

Please cite the paper: Hoang, A. D. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv. https://doi.org/10.48550/arXiv.2612.34500

Archived release on Zenodo: https://doi.org/10.5281/zenodo.25437071. To cite the software itself: Anh-Duc Hoang. (2026). anhduchoang/BiblioVALOR: BiblioVALOR Software for Bibliometrics data cleaning, analysis, and interpretations (Version Bibliometrics) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25437071
