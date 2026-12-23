# BiblioVALOR user guide

BiblioVALOR is a browser application for bibliometric analysis that checks its own findings. You upload exports from Web of Science, Scopus, OpenAlex and other databases, merge and clean them, map the field, and then test whether the maps, rankings and clusters hold when the database, the settings or the random start change.

This guide explains every screen and function, one by one: what it does, when to use it, how to use it step by step, every option with its default, how to read the result, and what to watch out for. The worked examples use the open sample that ships with the app: 1,834 articles and reviews from OpenAlex that cite Pashler et al. (2008) on learning styles.

> Guide for BiblioVALOR 0.2.1 (preview). The numbers in the examples were computed with the app's default settings on the open sample as built on 19 December 2026. Your numbers can differ slightly if the sample is rebuilt, because OpenAlex changes over time.

## How a review moves through the app

The menu on the left follows the order of a bibliometric review. Most people go down it from top to bottom.

1. **Prepare.** Describe the review, upload exports, merge duplicates, clean keywords and names, and screen the records with a PRISMA flow diagram.
2. **Analyse.** Performance tables, then the conceptual, intellectual and social structure of the field, then the weighted impact analysis.
3. **Keywords.** The K2K (Keywords-to-Knowledge) walk-through of the seven decisions behind a keyword map.
4. **Check.** Validation checks for every main finding, then the methods text and the report.

## Contents

### Start here

- [Getting started](getting-started.md): how to open the app, a tour of the screen, saving your work, and what to do if it does not start
- [Project screen](project.md): describe the review, load a sample, open or save a project

### Prepare the data

- [Upload](upload.md): export files, supported formats, and the optional OpenAlex search
- [Merge and remove duplicates](merge.md)
- [Clean keywords and names](clean.md)
- [Screening and PRISMA](screening.md)

### Analyse

- [1. Performance analysis](performance.md)
- 2. Conceptual structure
  - [Co-occurrence network](co-occurrence.md)
  - [Thematic map](thematic-map.md)
  - [Thematic evolution](thematic-evolution.md)
  - [Factorial analysis](factorial.md)
- 3. Intellectual structure
  - [Co-citation network](co-citation.md)
  - [Bibliographic coupling](coupling.md)
  - [Historiograph](historiograph.md)
- 4. Social structure
  - [Collaboration network](collaboration.md)
  - [Countries' collaboration map](world-map.md)
- [5. Weighted impact analysis](weighted-impact.md) (new method, first version for discussion)

### Keywords and checks

- [K2K keyword analysis](k2k.md)
- [Validation](validation.md)
- [Report and export](report.md)

### Tools used on many screens

- [Network maps: zoom, drag, clusters and style](network-maps.md)
- [Figures and tables for a journal](figures-and-tables.md)
- [Settings and connections](settings.md)
- [About screens](about.md)

### Citing and sources

- [How to cite BiblioVALOR](how-to-cite.md)
- [References](references.md)

## Three ideas that run through the app

**Nothing changes your data without you.** Suggested merges, keyword clean-up and screening filters are shown first and applied only when you accept them. A screening filter without a written reason is not applied, so every exclusion can be explained in the methods.

**Every main finding gets a check.** The [Validation](validation.md) screen reruns clustering with other seeds, resolutions and samples, compares databases, and lists the places where indicators disagree. Each check ends with a plain flag: **Holds** (robust), **Check** (report with care) or **Weak** (do not rely on it alone).

**Your files stay on your computer.** The app runs in your browser. Uploaded files are not sent to any server. Outside services (OpenAlex search, AI wording of the methods text) are optional and stay off until you turn them on in [Settings](settings.md).

## Where BiblioVALOR comes from

BiblioVALOR is an independent implementation, co-developed by Anh-Duc Hoang and Claude. Its design learns from bibliometrix and Biblioshiny (Aria & Cuccurullo, 2017), which it acknowledges as its basis, but it does not use or copy their code. Its validation layer follows the VALOR framework (Verification, Alignment, Logging, Overview, Reproducibility) for reading bibliometric reviews (Hoang, 2025). See [How to cite](how-to-cite.md) and [References](references.md).
