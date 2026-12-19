# Screening and PRISMA

*Menu: Prepare › Screening & PRISMA*

## What it does

The Screening screen applies inclusion and exclusion filters (publication years, document types, languages, retracted papers) and draws a PRISMA 2020 flow diagram from the real counts (Page et al., 2021). Each filter needs a written reason. A filter without a reason is not applied, so every exclusion in the diagram can be explained in the methods.

## When to use it

After cleaning, before the analyses. Every analysis screen reads only the documents that pass these filters.

## Step by step

1. **Publication years.** Type **From** and **To** years and a **Reason**. The card shows the years your data covers and which year is incomplete (the export year). You can exclude the incomplete year here, or keep it and let the charts mark it.
2. **Document types.** Untick the types to leave out and write a **Reason**.
3. **Languages.** Shown when the data holds more than one language. Untick the languages to leave out and write a **Reason**.
4. **Retracted papers.** Tick **Exclude retracted or withdrawn papers**. The reason "Retracted publications are not valid evidence" is filled in for you.
5. Read the **PRISMA flow** card. Its title gives the number of documents included. Use **Copy** or **Download** to get the diagram as an SVG file.
6. Press **Next: performance analysis**.

Each filter card has **Remove this filter** once a filter is set. If any filter has no reason yet, a warning says that some filters are not applied.

## Options and defaults

| Filter | Default |
| --- | --- |
| Publication years | No filter |
| Document types | No filter (all kept) |
| Languages | No filter (all kept) |
| Retracted papers | Not excluded |
| Reason | Empty; required for the filter to apply |

## How the PRISMA diagram is built

The diagram counts, in order: the records each database reported (from the counts you typed on [Upload](upload.md)), the records exported, duplicates removed in [Merge](merge.md), the records removed by each filter with its reason, and the documents included. Its wording follows PRISMA 2020.

## Example: the open sample

The open sample covers 2010 to 2025. Its export date is 19 December 2026, so 2026 is the incomplete year, and no record falls in it. It holds Article (1,744), Review (68), Dissertation (20), Book (1) and Preprint (1), and more than 20 languages. A review limited to journal articles and reviews would untick Dissertation, Book and Preprint, with a reason such as "Only peer-reviewed journal articles and reviews were included". The guide's other examples use all 1,834 records, with no filter.

## Cautions

- Filters change every later number. Settle them before you report results.
- Excluding non-English records can under-represent research from some countries; say so in the limits.
- Record the reported search counts on Upload; otherwise the first box of the diagram cannot show whether the export lost records.
