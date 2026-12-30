# Upload

*Menu: Prepare › Upload*

## What it does

The Upload screen reads export files from bibliographic databases, recognises each format from its content, and shows how complete each field is. It can also search OpenAlex and import the results, if you turn that on in [Settings](settings.md).

## When to use it

After you have run your search in Web of Science, Scopus or another database and exported the records. You can upload several files, from one database or from several; they are merged in the next step.

## Step by step

1. Drop one or more export files on the box **Drop export files here, or click to choose**, or click it to pick files.
2. Each file appears as a card with its format and number of records. Warnings are listed on the card, including **Not found in this file:** with every field the file has none of, so a missing column shows at once.
3. On each card, record:
   - **Search string used**: the exact query, for example `TS=("teacher noticing")`.
   - **Date of this export**.
   - **Records the search page reported**: the count the database showed. The PRISMA diagram uses it to show whether the export lost records.
4. Read the table **How complete each field is**. Shares under 90% are marked; shares under 50% are marked more strongly.
5. Press **Next: merge and remove duplicates**.

To take a file out, press **Remove** on its card.

## Supported formats

| Database | Format | How to export | What it provides |
| --- | --- | --- | --- |
| Web of Science | Plain text (.txt) | Export › Plain text file › Full record and cited references | Author keywords, Keywords Plus, cited references, affiliations, citations, early access year |
| Web of Science | Tab-delimited (.txt) | Export › Tab delimited file › Full record and cited references | The same fields as plain text |
| Scopus | CSV | Export › CSV, with all citation, bibliographical, abstract and keyword fields and Include references ticked | Author keywords, index keywords, references, affiliations, citations, EID |
| Scopus | BibTeX (.bib) | Export › BibTeX with the same fields ticked | As the CSV, when the fields were ticked |
| PubMed | MEDLINE (.nbib or .txt) | Save › Format: PubMed (MEDLINE) | Author keywords, MeSH terms, affiliations; no citation counts or references |
| Lens.org | CSV | Export › CSV with references | Keywords, MeSH or fields of study, references, affiliations, citations |
| Dimensions | CSV | Export › Bibliographic mapping or full CSV | Fields of research, references (when exported), affiliations, citations; no author keywords |
| OpenAlex | CSV or JSON | Use Export > CSV on openalex.org (the labelled columns such as Title, Author, Year, Cites and Work ID, or the older API column names; a copy saved from a spreadsheet with semicolons also works), or save API results as JSON | Keywords, topics, referenced works (as OpenAlex IDs), institutions, citations |
| Other | BibTeX | Any BibTeX file, for example from Zotero or Google Scholar | Whatever fields the file holds; often no references or citation counts |
| Web of Science | Excel (.xls) | Export › Excel | Author keywords, Keywords Plus, addresses, citations; cited references often empty |
| Any of the above | Excel workbook (.xlsx) | Open the CSV export in Excel or Numbers and save as .xlsx | The same fields as the CSV |
| Other | CSV or tab-separated table | Any table with a title column and a year or author column, for example a Zotero CSV | The fields its columns hold, matched by name (see below) |

Exports saved from a spreadsheet with semicolons, and files with or without a byte-order mark, are read the same way.

### Excel workbooks (.xlsx and .xls)

An export opened in Excel or Numbers and saved as .xlsx can be uploaded as it is, and so can an older .xls file, such as the Excel export of Web of Science. The app reads the first sheet, starting at the header row, so a title row that Numbers puts above the header is skipped. Files saved in Numbers' own format (.numbers) are not read: save them as .xlsx or CSV first.

The Web of Science Excel export is read by its column names. Citations come from **Times Cited, WoS Core**, as in the plain-text export, and countries from **Addresses**. Its **Cited References** column is often empty, so use the plain-text export (Full record and cited references) for co-citation, coupling and the historiograph. Numbers turn values such as ISSNs into numbers and can drop a leading zero; the CSV straight from the database keeps them as they were.

### Columns matched by name

Databases rename columns from time to time. If a known export's usual columns are not found (most titles or years would be missing), the app reads the file again by matching column names to fields, for example **Article Title** or **TI** to title, and **Publication Year** or **PY** to year. Any other table of records with a title column and a year or author column, such as a CSV from Zotero, is read the same way. The card then says **columns matched by name** and lists which column each field came from, so you can check it. A file without a title column is not added, and the message says why.

Co-citation, bibliographic coupling, the historiograph and local citations need cited references. Keyword analyses need keywords. Country maps need affiliations. Export with cited references whenever you can.

## Search OpenAlex (optional)

OpenAlex is a free, open index of scholarly works (Priem et al., 2022). The **Search OpenAlex** card lets a review start without a Scopus or Web of Science export. It is off until you turn it on in [Settings](settings.md), because it needs an internet connection; until then the card only shows **Set it up in Settings**.

When it is on:

1. Type **Search terms**. Use quotes for phrases and AND, OR, NOT in capitals, for example `"teacher noticing" OR "professional vision"`.
2. Choose where to **Search in**: title and abstract (default), title only, full text where OpenAlex has it, or everything OpenAlex searches.
3. Optionally set **From year**, **To year**, a **Language code** (such as `en` or `vi`; empty for all) and the **Document types** (articles and reviews are ticked by default; none ticked means all types).
4. Set **Most records to import** (default 500, at most 10,000).
5. Press **Count** to see how many works match, then **Import**. A progress line shows the download; **Cancel** stops it.

Under **Advanced**:

- **Extra OpenAlex filter**: added as written to the OpenAlex filter, for options the form does not have (for example `primary_topic.field.id:33`).
- **Look up the 300 most cited references** (on by default): replaces OpenAlex IDs with author and year for the most cited references, so co-citation maps are readable.

The imported records arrive as one more file card, with the search string, the date and the number of matches filled in, and are merged with your other exports.

Search terms and filters go from your computer to api.openalex.org only when you press Count or Import. Nothing else is sent.

## Example: the open sample

The open sample arrives as one OpenAlex JSON file with 1,834 records. Its coverage, from the build log: 1,829 records with authors, 1,830 with keywords, all 1,834 with reference lists, 1,633 with abstracts, and 1,569 with at least one author country.

## Cautions

- OpenAlex has no author keywords. Its keywords are assigned by machine; BiblioVALOR treats them as author keywords and treats OpenAlex topics as index keywords. Say so in the methods if you use them in a keyword map.
- References from OpenAlex are OpenAlex IDs (such as `W2112955368`). In a co-citation map they stay as IDs unless they were looked up during an OpenAlex search import. You can open any ID at `https://openalex.org/` followed by the ID.
- Record the search string, the export date and the reported count for every file. Reviewers ask for them, and the methods text uses them.
- Exports from Scopus and Web of Science are licensed. Do not share them; share DOI lists or the project settings instead, if your licence allows.
