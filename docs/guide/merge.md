# Merge and remove duplicates

*Menu: Prepare › Merge*

## What it does

The Merge screen joins all uploaded files into one set of unique documents. It finds duplicates within and across databases, sends uncertain pairs to you for a decision, lets you choose which database to trust when merged records disagree, and compares citation counts where two databases hold the same paper. It can also export the merged data as one CSV file.

## When to use it

Always, after uploading. Even a single export can contain duplicates, and two databases (for example Web of Science and Scopus) usually overlap heavily.

## How duplicates are found

1. **Same DOI.** Records with the same DOI are merged. Records from the same database with the same record id (Web of Science UT, Scopus EID, OpenAlex work id or PMID) are merged too, so two exports of one search, such as a Web of Science text file and its Excel export, meet even where DOIs are missing.
2. **Same or very similar title.** For records published within one year of each other, titles are compared after normalising case, accents and punctuation, using the similarity of their three-letter sequences (Dice coefficient). Titles of very different length are not compared.
   - A pair is merged automatically when the titles are at least 95% similar and the first author's surname and the year are the same, or when the titles are identical and the first author's surname is the same.
   - A pair whose titles are at least 85% similar but that does not meet those rules goes to **Pairs to review**. It is merged only if you accept it.
3. **Different DOIs are different papers.** Two records with different DOIs are never merged by title. A record without a DOI cannot join two groups that hold different DOIs on its own; such a pair goes to the review list.

## Step by step

1. Read the counts at the top: records read, unique documents, duplicates removed, documents matched across databases by DOI and by title, and pairs to review.
2. Check **Overlap between databases**: how many documents each database, or combination of databases, holds.
3. If two databases hold the same papers, read **Citation counts where two databases hold the same paper**: the number of shared papers, the mean citations in each, the mean difference, and Spearman's rho between the two counts.
4. Under **Which database to trust first**, order the databases with the arrows. When merged records disagree, fields are taken from the first database in the list. Citation counts are kept for each database.
5. Under **Pairs to review**, compare each pair: the title similarity, whether the first author and year match, and a summary of both records. Press **Same paper: merge** or **Different papers**. To decide many pairs at once, tick them (or use **Select all**, or **Tick the ones not reviewed**) and press **Same paper: merge ticked**, **Different papers: ticked** or **Clear decision on ticked**. You can change your decision later.
6. If one record of a pair is not a real paper, for example a copy with no authors (the summary then says **No authors**), press **Remove left** or **Remove right**, or tick several pairs and press **Remove left record of ticked** or **Remove right record of ticked**. A removed record leaves every analysis, the report and the exports, and its own citations and references go with it. Other papers that cite it keep that reference, but it no longer counts as a local citation. Removed records are listed under **Records you removed**, where **Restore** or **Restore all** brings them back. The report and the PRISMA diagram count them as removed before screening, beside the duplicates.
7. Optionally, use **Export the merged data** to download one CSV with every document (see below).
8. Press **Next: clean keywords and names**.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Database order | Which database's fields win when merged records disagree | WoS, Scopus, OpenAlex, Dimensions, Lens, PubMed, BibTeX |
| Pair decisions | Merge or keep apart each uncertain pair | Not reviewed (kept apart) |

## Export the merged data

The **Export the merged data** card gives one row for each document after merging and screening, with its BiblioVALOR id, DOI, title, year, authors, source, databases, citations, keywords and affiliations. Use **Copy** or **Download**. On this screen the policy uptake columns are off by default; you can tick **Add empty columns for policy uptake** to get the template used by the [Weighted impact analysis](weighted-impact.md).

## Example: the open sample

The open sample comes from one OpenAlex file, so there is little to merge: 1,834 records read, 1,834 unique documents, no duplicates removed, and one pair to review. The overlap table shows that OpenAlex holds all 1,834. The database order and citation comparison appear only when two or more databases are loaded. Try the synthetic sample to see a Web of Science and Scopus merge with uncertain pairs.

## Cautions

- Review every uncertain pair. A wrong merge loses a paper; a missed duplicate counts one paper twice.
- Databases count citations differently. If Spearman's rho is low, rankings by citations depend on the source; the [Validation](validation.md) screen tests this.
- The database order changes keywords, affiliations and other fields of merged records. Report the order you used.
