# K2K keyword analysis

*Menu: Keywords › K2K keyword analysis*

## What it does

The K2K (Keywords-to-Knowledge) screen walks you through the seven decisions behind a keyword map, and what to report for each. It follows the K2K framework of Pham, Luong and Hoang (under review). For each stage it shows the recommended practice, does the work the app can do (coverage counts, thesaurus, threshold tests, audit trails, coder agreement), asks for the notes only you can give, and checks the reporting items. At the end it writes a methods paragraph and lists every item that is met, partly met or missing.

The idea behind K2K is that a keyword map is only as good as the decisions behind it: which field, which merges, which threshold, which network, and how the clusters were read. A map can support a claim about the state of knowledge only if those decisions are reported.

## When to use it

Whenever a review uses a keyword map, and especially when the map supports claims about gaps, trends or the state of knowledge. Work through it alongside the [Clean](clean.md) and [Co-occurrence network](co-occurrence.md) screens, which it reads from and writes to.

## How the screen is organised

- **Claims this review makes.** Choose **Descriptive (main topics only): minimum items** or **Gaps, trends or state of knowledge: extended items**. Minimum items apply to any keyword map; extended items apply when the map supports stronger claims. The count beside it shows how many applicable items are met.
- **Tabs 1 to 7.** One tab per stage. The **← Stage** and **Stage →** buttons at the bottom move between them.
- **Stage card.** The recommended practice, and under **The problem this stage addresses, and what to report**: the problem, why it matters, and the minimum and extended reporting items, from Tables 1 and 2 of the K2K manuscript.
- **Reporting items for this stage.** Each item with its level, its status (**Met**, **Partly**, **Missing**, **Not needed**, or "extended only" when you chose descriptive claims) and what the app sees.

Your notes are saved with the project and used in the methods paragraph at stage 7.

## Stage 1. Input

Choose the keyword field and report it.

- The table **Keyword fields in your data** gives, for author keywords and for index keywords (Keywords Plus, Scopus index terms, MeSH): records with and without keywords, the share without, keywords per record and distinct keywords.
- A sentence reports how often the two fields share at least one term in records that have both, with the mean Jaccard overlap. Author keywords name topics; Keywords Plus come from the titles of cited references and lean towards methods (Zhang et al., 2016), so the choice changes the map.
- Records with no keywords in either field are listed; flag them before the analysis.
- **Field used for the keyword map**: author keywords, index keywords, or both. This also sets the co-occurrence network and the thematic maps.
- Notes: **Why this field**, **How records without keywords were handled** (shown when some have none), and **Keywords added by hand** (which, why and how many records, or say none).
- **What to report for your sources (Table 3)**: what to report for each database you uploaded, with the other sources and tools of Table 3 under a fold.

## Stage 2. Enrichment

Add researcher-coded keywords when the review compares contexts. Database keywords rarely say where or for whom a topic was studied; codes assigned after reading each document add the setting: educational level, country of study, context, method, type of data, or the role of a variable.

1. Tick **This review compares contexts** if it does, or **No coded keywords were added** to say so in the report.
2. Download the **Coding template**: one row per document, with columns for DOI, title, year, coder, educational level and study country.
3. Fill it in (one column per code type; several values in one cell separated by semicolons), or use long form with columns document, code type, value, coder. Press **Add a coded file**.
4. Record **Parts of the documents coded from**, the **Coding rules** and **How disagreements between coders were resolved**.

When a coded file is loaded:

- **Coded data** reports the codes, documents and code types, and rows that did not match a document. With two coders, a table gives each code type's agreement and **Cohen's kappa**, read with the Landis and Koch bands. With one coder, final codes use the first coder unless a coder is named "final" or "consensus".
- **Keywords by coded value (two-mode)**: choose a **Code type** to see how many documents carry each value (bar chart) and, for each keyword, how many documents carry both the keyword and each value, with the value it mostly goes with. Choose **Link with a second code type** to cross two code types.

## Stage 3. Standardization

Record the thesaurus behind your keyword merges.

- Counts: merges in the thesaurus, the share of keyword occurrences changed, distinct keywords changed, and suggested groups not yet decided.
- The merges table lists each variant and what it was merged into. For each, choose the **Rule** (spelling or form variant, direct synonym, near-synonym) and write a **Reason**. Merges themselves are made on the [Clean](clean.md) screen (**Open the Clean screen**).
- **Thesaurus as CSV** exports the table.
- Notes: **General merging rules**, **How multi-term keywords were restructured**, and **Who made the expert decisions**.

Merge direct synonyms; merge near-synonyms only when the difference does not matter for the review.

## Stage 4. Selection

Justify the threshold and consider specificity.

- **Threshold.** Set **Minimum occurrences for the map** (the same setting as on the co-occurrence screen) and write **Why this threshold**. The table compares nearby thresholds (two below to four above yours). Each row builds the map exactly as the [Co-occurrence network](co-occurrence.md) screen does: the same keyword field, counting and normalization, the same cap on the number of terms (**Most frequent terms kept**), and the same clustering method, resolution, seed and random starts. For each threshold it gives the keywords that pass it, the keywords the map keeps, clusters, records covered, keywords shared with your choice, and the agreement of their clusters with yours (adjusted Rand index, ARI). If the lowest ARI is at least 0.75, the screen says the main clusters hold; otherwise it says they change, and that strong claims on moving clusters should be avoided.
- **When the cap decides.** If more keywords pass your threshold than the map keeps, the cap, not the threshold, chooses the keywords. Such rows are marked **cap applies**: they keep the same keywords, so their clusters can only agree. A warning then says so, and the table adds the lowest threshold at which the threshold starts to change the map. In that case, justify the cap as well as the threshold.
- **Frequency against specificity.** A frequency threshold favours general terms and hides specialised ones (Chen & Xiao, 2016). Press **Add a reference set** and upload any supported export from a broader or neighbouring field. The app then reports, for each keyword, its records here and in the reference set, TF-IDF, the activity index (its share here divided by its share in the reference set) and a specificity score (frequency × log of the activity index), and lists keywords that are specific but less frequent.

The K2K manuscript names TF-KAI as an example of a specificity measure but gives no formula, and the app's measure has not been checked against Chen and Xiao's paper. Report it as a specificity measure in the spirit of TF-KAI, not as TF-KAI itself.

## Stage 5. Representation

Choose the type of network, handle the search terms, and keep an audit trail. A keyword map shows how authors label their work, not what the work contains (Pernecky & Faisal, 2025).

- **Type of network.** The main map is a keyword co-occurrence network. **Build the article-based network** turns it around (Borsi et al., 2025): documents are the nodes, linked when they share keywords, so each cluster is a group of documents that can be read. A table lists each cluster's size, most shared keywords and most cited documents. At most 400 documents are drawn.
- **Search terms.** Type the **Search terms used to collect the data**, separated by semicolons. The table lists nodes that are a search term or contain one. **Remove the exact search terms from the map** removes exact matches and keeps compound keywords; record the **Decision on search terms**.
- **Audit trail.** Each document is assigned to the cluster with which it shares most keywords. Download the **Keyword–document links** and the **Document–cluster list** as CSV, so every node and cluster can be traced to its documents.
- **Nodes that rest on few documents or one first author** are listed, because they can come from a single research group.

## Stage 6. Interpretation

Name the clusters and limit the claims. The algorithm groups terms; people name and interpret the groups.

- Notes: **Agreement between coders on the labels**, a tick for **State in the report that cluster labels are the authors' interpretation**, and **What this map can and cannot show**.
- A card for each cluster: its **Label** (shared with the co-occurrence screen), its keywords, the documents to read before you settle the label, and a tick **Label checked against these documents**.

Do not read the absence of a keyword as the absence of knowledge: the concept may be studied under other names (Hoang, 2025).

## Stage 7. Reporting

- **Methods and open data.** Download the thesaurus, the coded data and the audit trail, and record **Where the data are shared** (repository DOI or link). For claims about gaps, trends or the state of knowledge, deposit the thesaurus, coded data, scripts and software settings in an open repository (for example Mendeley Data, Zenodo or OSF) with a persistent identifier. The settings file is on the [Report](report.md) screen.
- **Methods text.** A paragraph written from what was done in BiblioVALOR, with **Copy**. Edit it to fit your paper.
- **All reporting items**: the full checklist with the count of applicable items met.

## Example: the open sample

**Stage 1.** Author keywords (which in OpenAlex data are machine-assigned keywords) are present in 1,830 records, about 8 per record; index keywords (OpenAlex topics) in 1,829 records, 3 per record; 4 records have neither. In the 1,829 records with both, only 1% share a term (mean Jaccard 0.001), because OpenAlex topics are broad categories. The choice of field will change the map completely.

**Stage 4.** At the default threshold of 3 occurrences, 874 keywords pass, and the map keeps the 80 most frequent, which cover 83% of records. Every threshold from 1 to 7 passes more than 80 keywords, so the cap applies to all of them: they give the same 80 keywords and the same 6 clusters (ARI 1.00). The table adds 20 occurrences, the lowest threshold at which fewer than 80 keywords pass: 76 keywords are kept, 6 clusters, and their agreement with the chosen clusters is ARI 0.95, so the screen reports that the main clusters hold. On this sample the choice that shapes the map is the cap of 80 terms, and that is what to justify in the methods. With VOSviewer clustering the agreement at 20 occurrences is lower (ARI 0.79).

**Stage 5.** Loading the open sample sets the search term "learning styles". The search term check finds that "learning styles" is itself a node, and that four nodes contain it: "vark learning styles", "felder-silverman learning styles", "index of learning styles" and "kolb learning styles". Removing the exact term and keeping the compound ones, then recording the decision, meets the reporting item. The audit trail links 1,516 documents to the map. The article-based network draws 400 documents in 10 clusters. No node rests on fewer than three documents or a single first author.

## Cautions

- The K2K framework is from a manuscript under review; cite it as such.
- The reporting status is what the app can see. "Met" means the note or step exists, not that a reviewer will accept it.
- Coder agreement needs at least two coders on the same documents.
- The specificity measure depends on the reference set you choose; report which set you used.
