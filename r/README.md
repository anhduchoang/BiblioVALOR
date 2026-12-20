# bibliovalor (R package)

BiblioVALOR: Bibliometric Cleaning, Analysis, Interpretation, and Validation in the Browser.

Runs the BiblioVALOR app on your own computer from R.

```r
library(bibliovalor)
srv <- run_app()   # starts a local server and opens the app in the browser
stop_app(srv)
```

## Building the package

The app files are copied in at build time, so they are not kept twice in the repository:

```bash
r/build-r-package.sh                  # getting-started vignette only
r/build-r-package.sh path/to/jss      # also the JSS paper as a vignette
R CMD check --as-cran r/bibliovalor_0.2.1.tar.gz
```

The script copies `index.html`, `src/`, `css/`, `docs/guide/`, `samples/`, `vendor/` and the icons into
`r/inst/app`, removes the Google Fonts link so the app works offline, and gzip-compresses the 11 MB open
sample (`run_app()` serves it with a `Content-Encoding: gzip` header). It needs R with the httpuv and
roxygen2 packages, a LaTeX installation, and qpdf and Ghostscript to compact the vignette PDFs.

The JSS paper's LaTeX source is not kept in this repository; pass its folder (with `article.tex`,
`refs.bib` and the figures) to add it as a vignette. R supplies `jss.cls` and `jss.bst`, and the
vignette uses the `nojss` option, which prints the paper without the journal's header.
