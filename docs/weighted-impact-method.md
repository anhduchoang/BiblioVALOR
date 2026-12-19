# Weighted impact analysis: method proposal (first version, for discussion)

The weighted impact analysis scores the actors who produce policy knowledge (experts, institutions or countries). It combines the co-authorship and citation networks of that knowledge with actor-level social network analysis. The user sets the weight of each factor before running it. This note describes what version 0.2.0 does and lists the choices still to settle.

The steps follow the OECD and JRC *Handbook on Constructing Composite Indicators: Methodology and User Guide* (2008): choose the factors, normalise them, weight them, aggregate them, and test how much the result depends on each choice.

## 1. Scope

- **Actors:** experts and institutions together (default, as Duc decided on 18 December 2026), institutions only, experts only, or countries, with a minimum number of documents (default 2).
- **Documents:** all documents, or only those about policy, picked by terms in the title, keywords or abstract (default terms: policy, reform, governance, regulation, government, ministry, curriculum, accountability, decision making, evidence-based).

## 2. Factors

Each factor is computed for an actor from the documents they (co-)authored, with full counting.

| Factor | Measure | Starting weight |
| --- | --- | --- |
| Production | Number of documents | 1 |
| Scholarly citations | Citations reported by the database | 2 |
| Citations within the field | Citations from other documents in the dataset | 1 |
| Policy uptake | A count the user fills in: the app exports the merged data with columns policy_mentions, policy_documents and policy_bodies (and optional policy_level, policy_source); the user fills them and uploads the file, and chooses which column is the measure | 3 |
| Network centrality | Eigenvector centrality in the co-authorship network | 2 |
| Brokerage | Betweenness centrality in the co-authorship network | 2 |
| Cross-sector ties | Share of documents that join academic and government, international, non-governmental or industry affiliations | 2 |
| Recent activity | Share of documents in the last five years | 0 |

A factor is left out when it has no data (no policy file) or no variation.

## 3. Normalisation

- **Percentile rank (default):** robust to the very skewed counts of citations and policy mentions.
- **Min–max:** keeps distances, but one very large value compresses everyone else.
- **Log, then min–max:** a middle way.
- **z-score:** for comparison; used only with the arithmetic mean.

## 4. Weights and aggregation

Weights are set on a 0 to 10 scale and turned into shares of the total.

- **Weighted arithmetic mean (default):** a strength makes up for a weakness.
- **Weighted geometric mean:** a weak factor pulls the score down, so an actor with no policy uptake cannot lead on citations alone.

## 5. Experts and institutions, linked or not

Both levels are scored with the same weights. The user decides whether to link them.

- **Links** come from the export's author–affiliation pairs (WoS C1 brackets; the Scopus column "Authors with affiliations"). Where a document has none, its authors are linked to every institution on it, with the weight split evenly, and the link is marked as inferred.
- **Linked score** = (1 − s) × own score + s × weighted mean of the linked actors' own scores, where s is the share set by the user (default 0.3; 0 means no linking). An expert gains from strong institutions, and an institution from strong experts.
- The link is applied once, not repeated, so every number can be traced to its parts.

## 6. Sensitivity

1. **Random weights:** 300 runs with each weight moved at random within ±50%. For each actor: the middle 90% range of ranks and the share of runs in the top list. Overall: mean Kendall's tau with the chosen ranking, and the share of the top list that stays.
2. **Method:** every normalisation and aggregation pair compared with the chosen one.
3. **Leave one factor out:** Spearman correlation with the chosen ranking, overlap of the top list, and the largest move.

The result is flagged Holds (tau ≥ 0.8 and top-list overlap ≥ 80%), Check (tau ≥ 0.6) or Weak.

## 7. Choices to settle

1. **Linking:** the default share taken from linked actors, and whether to repeat the link until scores settle (mutual reinforcement, in the style of HITS) instead of applying it once. (Settled: both levels, with linking as the user's choice.)
2. **Policy uptake source:** Overton, Altmetric policy mentions, or a hand-coded list of policy documents; and whether to count mentions, distinct policy documents or distinct policy bodies.
3. **Weights:** set by the user, by an expert panel (budget allocation or analytic hierarchy process), or from the data (principal components).
4. **Counting and normalising:** fractional co-authorship counts; citations normalised by field and year.
5. **Sectors:** the word rules are a first guess; a reviewed list of actors would be more reliable.
6. **Citation network of policy knowledge:** whether to add who cites whose policy-relevant work, beyond co-authorship.

## Synthetic check

In the synthetic sample, BERGSTROM K is a hidden connector: well connected, rarely cited, and co-writing with a ministry. The made-up policy file gives their papers many policy mentions. Raising the weight of policy uptake moves BERGSTROM K up the ranking, which the tests check.
