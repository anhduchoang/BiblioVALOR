# 5. Weighted impact analysis

*Menu: Analyse › 5. Weighted impact analysis*

> **New method, first version for discussion.** The weighted impact analysis is a new method developed for BiblioVALOR by A.-D. Hoang. Its design is still being settled, and the open questions are listed at the end of this page and in `docs/weighted-impact-method.md`. Describe it as a first version when you report results, and expect its defaults to change in later releases.

## What it does

The weighted impact analysis gives a composite score to the experts, institutions or countries that produce policy knowledge. It combines their production, the citations of their work, its uptake in policy documents, their position in the co-authorship network, and their ties across sectors (government, international organisations, non-governmental organisations, industry). You set the weight of each factor. A sensitivity test then shows how much the ranking depends on your weights and method.

The steps follow the OECD and JRC *Handbook on Constructing Composite Indicators* (2008): choose the factors, normalise them, weight them, aggregate them, and test how much the result depends on each choice.

## When to use it

When a review asks who shapes policy-relevant knowledge in a field, and you want a ranking that is open about its assumptions. It works best with a policy uptake file (see step 2).

## Step by step

### 1. Actors and documents

1. Choose the **Actors**: experts and institutions together, institutions only, experts (authors) only, or countries.
2. Set **Minimum documents per actor** and **Leaders counted as top** (the size of the top list used by the sensitivity test).
3. With experts and institutions together, tick **Link experts to their institutions** if each score should borrow from the actors it is linked to, and set the **Share of each score taken from linked actors**.
4. Optionally tick **Use only documents about policy** and edit the list of **Policy terms**. Only documents with one of these terms in the title, keywords or abstract are then used.

The line under the card gives the number of documents in scope and of actors (and, for experts and institutions, of expert–institution links).

### 2. Policy uptake data

Policy uptake (for example, how often a document is cited in policy documents) does not come with database exports, so you add it:

1. Open **Get a template to fill in** and tick the policy columns you want. The template is the merged data, one row per document, with empty columns: `policy_mentions`, `policy_documents` and `policy_bodies` (on by default), and `policy_level` and `policy_source` (text, off by default).
2. Download it and open it in Excel, LibreOffice or Google Sheets.
3. Fill in the columns for the documents you have data on, from Overton, Altmetric or your own search. Leave a cell empty when you do not know; empty is not the same as 0. Keep the `bibliovalor_id` and `doi` columns as they are. You can add your own numeric columns.
4. Save as CSV and press **Upload a filled file** on the **Policy uptake data** card.
5. If the file has more than one numeric column, choose the **Column used as the policy uptake measure**.

The card reports how many rows matched documents (by BiblioVALOR id, then DOI, then title) and how many documents have a value. Any CSV with a `bibliovalor_id`, DOI or title column and a column of numbers also works, for example an Overton or Altmetric export. When you export the template again, values you already uploaded are written into it.

Without a policy file, policy uptake is left out of the score.

### 3. Weights and method

1. Move the slider of each factor (0 to 10). The share of the total weight is shown beside it. A factor with no data, or with the same value for every actor, is left out and marked.
2. Choose the **Normalisation** and the **Aggregation**.
3. **Reset to the starting weights** or **Equal weights** restore a known setting.

### 4. Visualise and read the results

The visualisation card has eight views (see "Reading the results" below). Then, depending on the actor level:

- **Experts and institutions:** a card explaining the linking, then a ranking for **Experts** and one for **Institutions**, each with a rank-range chart, and the table of **Expert–institution links**.
- **One level:** the **Ranking** with its stability flag, **Does the method change the result?** (method comparison and leaving out one factor), and **What drives the leaders**.

The **Method and open questions** card at the end summarises the method.

## The factors

| Factor | Measure | Starting weight |
| --- | --- | --- |
| Production | Documents the actor (co-)authored | 1 |
| Scholarly citations | Citations the database reports for those documents | 2 |
| Citations within the field | Citations from other documents in the dataset | 1 |
| Policy uptake | The chosen measure from your policy file | 3 |
| Network centrality | Eigenvector centrality in the co-authorship network | 2 |
| Brokerage | Betweenness centrality in the co-authorship network | 2 |
| Cross-sector ties | Share of documents written with government, international, non-governmental or industry partners | 2 |
| Recent activity | Share of documents in the last five years of the data | 0 |

Each factor is computed from the documents an actor (co-)authored, with full counting. Sectors are guessed from words in the affiliation (Ministry, OECD, Foundation, Univ and so on).

## Options and defaults

| Option | Choices | Default |
| --- | --- | --- |
| Actors | Experts and institutions, institutions only, experts only, countries | Experts and institutions |
| Minimum documents per actor | 1 or more | 2 |
| Leaders counted as top | 3 to 50 | 10 |
| Link experts to their institutions | On or off | Off |
| Share taken from linked actors | 0 to 0.9 | 0.3 |
| Use only documents about policy | On or off | Off |
| Policy terms | Semicolon-separated list | policy, policies, reform, governance, regulation, government, ministry, curriculum, accountability, decision making, decision-making, evidence-based |
| Normalisation | Percentile rank; min–max; log, then min–max; z-score | Percentile rank |
| Aggregation | Weighted arithmetic mean; weighted geometric mean | Weighted arithmetic mean |

At most the 300 most productive actors of each level are scored.

### Normalisation

- **Percentile rank** (default): robust to the very skewed counts of citations and policy mentions.
- **Min–max:** keeps distances, but one very large value compresses everyone else.
- **Log, then min–max:** a middle way.
- **z-score:** for comparison; it can be negative, so the arithmetic mean is used with it.

### Aggregation

- **Weighted arithmetic mean:** a strength makes up for a weakness.
- **Weighted geometric mean:** a weak factor pulls the score down, so an actor with no policy uptake cannot lead on citations alone.

### Linking experts and institutions

Links come from the export's author–affiliation pairs (Web of Science C1 brackets; the Scopus column "Authors with affiliations"). Where a document has none, its authors are linked to every institution on it, with the weight split evenly, and the link is marked as inferred. The linked score is

(1 − s) × own score + s × weighted mean of the linked actors' own scores,

where s is the share you set. An expert gains from strong institutions, and an institution from strong experts. The link is applied once, not repeated, so every number can be traced to its parts.

## The sensitivity test

1. **Random weights:** 300 runs with each weight moved at random by up to ±50%. For each actor, the middle 90% range of ranks and the share of runs in the top list; overall, the mean Kendall's tau with your ranking and the share of your top list that stays.
2. **Method:** every pair of normalisation and aggregation compared with yours (one level at a time).
3. **Leave one factor out:** Spearman correlation with your ranking, overlap of the top list, and the largest move (one level at a time).

The ranking is flagged **Holds** when tau is at least 0.8 and at least 80% of the top list stays, **Check** when tau is at least 0.6, and **Weak** otherwise.

## Reading the results

The eight views of the visualisation card:

| View | What it shows |
| --- | --- |
| Score breakdown | Stacked bars: each factor's normalised value times its weight share, so you see what carries each leader |
| Factor heatmap | Normalised values from 0 to 1 for the leaders; a pale column under a leader means its rank rests on other factors |
| Profiles | A radar chart comparing up to four actors (needs three factors with weight) |
| Factor map | Two chosen factors against each other, circles sized by score and coloured by sector; with citations across and policy uptake up, the top left holds work that reaches policy more than research |
| Sectors | Sector shares among the leaders compared with all actors |
| Network | The co-authorship network sized by score, coloured by group or sector; with both levels, also experts joined to their institutions |
| Rank ranges | Red dot: rank with your weights; blue bar: the middle 90% of ranks under random weights. A long bar means the position depends on the weighting |
| Linking effect | Rank on the actor's own score against rank after linking (only with linking on) |

Choose the level (experts or institutions) and the number of actors shown above each view. Labels on the breakdown and factor map can be dragged.

## Example: the open sample

The open sample has no policy uptake file, so policy uptake is left out and the score uses production, both kinds of citations, centrality, brokerage and cross-sector ties (recent activity has weight 0). With the defaults (experts and institutions, at least 2 documents, not linked), 300 experts and 300 institutions are scored, with 273 expert–institution links taken from the author–affiliation pairs of 1,544 documents (inferred for 1).

- **Experts:** FLETCHER JM (0.877, rank range 1–1), MICIAK J (0.870, 2–2), FRANCIS DJ and VAUGHN SR (0.857 and 0.854, both 3–4), NEWTON PM (0.810, 5–7).
- **Institutions:** Vanderbilt University (0.934, 1–2), Open University of the Netherlands (0.924, 1–4), The University of Sydney (0.904, 3–6), Pennsylvania State University (0.903, 2–7), Harvard University (0.878, 2–8).

Under random weights the rankings agree with the chosen one at Kendall's tau 0.92 for experts and 0.94 for institutions. With **Institutions only**, the ranking is flagged **Holds**: tau 0.94, and 89% of the top 10 stay in the top 10.

This is an example of the mechanics only. Without policy uptake data, the score measures research impact and network position, not policy impact. Try the synthetic sample to see the policy uptake factor at work: its made-up policy file moves a rarely cited but well-connected expert (BERGSTROM K) up the ranking.

## Cautions

- This is a first version. Report the weights, the normalisation, the aggregation, the linking share and the sensitivity flag with any ranking.
- Documents without a policy value count as 0. If many documents were simply not checked, say so.
- Sectors are guessed from affiliation words. Check them before you report a cross-sector finding.
- A factor whose removal changes the top list a lot carries the result; say so when you report it.

## Open questions still under discussion

1. Where policy uptake comes from (Overton, Altmetric policy mentions, or a hand-coded list of policy documents), and whether to count mentions, distinct policy documents or distinct policy bodies.
2. For linked scores, the default share taken from linked actors, and whether the link should be repeated until scores settle (mutual reinforcement in the style of HITS).
3. How to set the weights: by the user, by an expert panel (budget allocation or analytic hierarchy process), or from the data (principal components).
4. Whether co-authorship should be counted fractionally, and whether citations should be normalised by field and year.
5. How to classify sectors more reliably than with word rules.
6. Whether to add the citation network of policy knowledge (who cites whose policy-relevant work).
