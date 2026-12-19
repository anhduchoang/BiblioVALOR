# 1. Performance analysis

*Menu: Analyse › 1. Performance*

## What it does

The Performance screen describes the dataset and ranks its actors: main information, documents and citations per year, authors, most cited documents, sources, countries and author keywords, with Lotka's law of author productivity and Bradford's zones of sources. It is the descriptive part of a bibliometric review, before any map.

## When to use it

After screening, at the start of the analysis. Its tables answer "how much, by whom, where and in which journals", and give the numbers most reviewers expect in the first results section.

## Step by step

There are no settings on this screen; it uses the documents left after [Screening](screening.md) and the export date from the [Project](project.md) screen. Read the cards from top to bottom. Every table can be sorted by clicking a column heading, shown in full with **Show all**, and exported (see [Figures and tables](figures-and-tables.md)).

## The cards

### Main information

| Row | Meaning |
| --- | --- |
| Timespan | First and last publication year |
| Documents, Sources, Authors | Counts after merging, cleaning and screening |
| Single-authored documents | Documents with one author |
| Co-authors per document | Mean number of authors per document |
| International co-authorship | Share of documents with authors in more than one country |
| Annual growth rate | Compound growth of documents per year, ((last ÷ first)^(1 ÷ years) − 1) × 100, from the first year to the last complete year |
| Mean citations per document | Global citations from the database, averaged |
| Mean document age | Mean of (current year − publication year) |
| Author keywords, References | Distinct keywords and cited references |

If the export year is incomplete, a note says so and the growth rate stops at the last complete year.

### Documents and citations per year

Columns show documents per year; grey columns are incomplete years. The line shows mean citations per year of age (each document's citations divided by the years since publication), so old and new papers can be compared.

### Authors

| Column | Meaning |
| --- | --- |
| Documents | Full count: one for every document the author is on |
| Fractional | Each document shared equally among its authors (1 ÷ number of authors) |
| Global citations | Citations from the database |
| Local citations | Citations from other documents in this dataset |
| h, g, m | h-index and g-index within the dataset; m is h divided by the years since the author's first paper here |
| First year | First publication in the dataset |
| Rank gap | Production rank minus citation rank: positive means cited more than output suggests |

Ties at the cut-off of a top list are kept, not dropped alphabetically.

### Most cited documents

Global citations (from the database), local citations (from this dataset), global citations per year, and the rank by each. A large gap between global and local citations means influence outside the field.

### Sources

Documents, citations, local citations, h-index and rank gap for each journal or other source. A note under the table gives **Bradford's zones**: sources sorted by output and split into three zones that each hold about a third of the documents. Zone 1 is the core.

### Countries (by first author)

Documents by the first author's country, split into single-country (SCP) and multi-country (MCP) publications, with the MCP share, the documents with any author from the country, and citations.

### Author keywords

A bar chart of the 15 most frequent author keywords, and the full table.

### Lotka's law (author productivity)

Lotka's law says that the number of authors who write n papers falls roughly as 1 ÷ n². The app fits the exponent (following Pao, 1985), reports R², and tests the fit with a Kolmogorov–Smirnov test at the 0.01 level. The table compares the observed and expected share of authors for each number of documents.

## Example: the open sample

**Main information.** Timespan 2010–2025; 1,834 documents in 1,269 sources by 4,531 authors; 527 single-authored documents; 2.73 co-authors per document; 11.5% international co-authorship; annual growth rate 19.44% (19 documents in 2010, 273 in 2025); 33.1 mean citations per document; mean document age 6.6 years; 6,326 author keywords; 76,600 references. No year is incomplete, because the data ends in 2025 and the export is from 2026.

**Authors.** FLETCHER JM and MICIAK J lead on output with 9 documents each (801 and 556 citations); KIRSCHNER PA is the most cited author with 1,730 citations from 5 documents (rank gap +7.5, cited more than output suggests).

**Documents.** The most cited documents globally are El-Sabagh (2021) on adaptive e-learning (1,137 global, 13 local) and Komarraju (2011) on personality and learning styles (1,050 global, 21 local). The most cited locally are Kirschner (2016) "Stop propagating the learning styles myth" (125 local), Riener (2010) "The myth of learning styles" (118) and Willingham (2015) (111). The difference shows the two literatures in the sample: papers that use learning styles, and papers that criticise them.

**Sources.** Frontiers in Psychology has most documents (23); Computers & Education has most citations among the top five (2,957 from 13). Bradford's zone 1 holds 163 sources with 593 documents.

**Countries.** USA leads by first author (441 documents, 5% multi-country), then Indonesia (133) and the United Kingdom (111, 23% multi-country). Authors come from 105 countries.

**Keywords.** learning styles (716), academic performance (221), teaching methods (135), gender differences (114), student motivation (109).

**Lotka.** Fitted exponent 3.87 (the classic value is 2), R² 0.95; D = 0.008 against a critical value of 0.024, so the distribution fits the law. The high exponent means most authors appear only once, as expected in a citing set drawn from many fields.

## Cautions

- Global citations depend on the database and the export date. Report both.
- Local citations depend on how well references were matched to documents in the dataset. They are only as good as the cited references in the export.
- Author keys are surname plus initials; check the leaders on the [Clean](clean.md) screen before naming them.
- Countries by first author undercount countries that mostly appear as co-authors; the "Any author" column and the [world map](world-map.md) show them.
- In the open sample, keywords are OpenAlex's machine-assigned keywords, not author keywords.
