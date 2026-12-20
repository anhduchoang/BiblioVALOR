#!/usr/bin/env bash
# Builds the bibliovalor R package from this repository.
#
#   r/build-r-package.sh [path-to-JSS-paper-folder]
#
# 1. Copies the application (index.html, src, css, docs/guide, samples,
#    vendor and the icons in use) into r/inst/app. The Google Fonts link is
#    removed so the R copy works with no internet connection (the browser
#    falls back to a local serif font), and the 11 MB open sample is
#    gzip-compressed; run_app() serves it with a Content-Encoding header.
# 2. If a folder with the JSS paper's LaTeX source is given (article.tex,
#    refs.bib and the figures; R supplies jss.cls and jss.bst), adds it as a second
#    vignette. The paper is kept out of the GitHub repository on purpose,
#    so without that folder the package has only the getting-started
#    vignette.
# 3. Runs roxygen2 (help files and NAMESPACE) and R CMD build, leaving
#    bibliovalor_<version>.tar.gz in r/.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/.." && pwd)"
jss="${1:-}"

app="$here/inst/app"
rm -rf "$here/inst/app"
mkdir -p "$app/assets" "$app/samples" "$app/docs"
cp "$root/index.html" "$root/manifest.webmanifest" "$app/"
cp -R "$root/src" "$root/css" "$root/vendor" "$app/"
cp -R "$root/docs/guide" "$app/docs/"
for f in vb-icon.svg logo.png mark.png icon-16.png icon-32.png icon-192.png icon-512.png apple-touch-icon.png icon-180.png; do
  cp "$root/assets/$f" "$app/assets/"
done
cp "$root"/samples/synthetic-* "$app/samples/"
mkdir -p "$app/samples/learning-styles"
cp "$root/samples/learning-styles/README.md" "$app/samples/learning-styles/"
gzip -9 -n -c "$root/samples/learning-styles/learning-styles-openalex.json" \
  > "$app/samples/learning-styles/learning-styles-openalex.json.gz"
# Offline copy: drop the three Google Fonts lines.
sed -i '/fonts\.googleapis\.com\|fonts\.gstatic\.com/d' "$app/index.html"

vig="$here/vignettes"
rm -f "$vig"/bibliovalor-jss.Rnw "$vig"/refs.bib "$vig"/figure-* "$vig"/jss.cls "$vig"/jss.bst
if [ -n "$jss" ]; then
  cp "$jss"/refs.bib "$jss"/figure-* "$vig/"   # jss.cls and jss.bst come with R
  {
    printf '%%\\VignetteIndexEntry{BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser}\n'
    printf '%%\\VignetteEngine{utils::Sweave}\n%%\\VignetteEncoding{UTF-8}\n%%\\VignetteKeywords{bibliometrics, science mapping, clustering stability, validation}\n'
    # "nojss" prints the paper without the journal's header and logo.
    sed '1s/\\documentclass\[article\]{jss}/\\documentclass[article,nojss]{jss}/' "$jss/article.tex"
  } > "$vig/bibliovalor-jss.Rnw"
fi

cd "$here"
Rscript -e 'roxygen2::roxygenise()'
cd "$here/.."
R CMD build --resave-data --compact-vignettes=both r
mv bibliovalor_*.tar.gz r/
