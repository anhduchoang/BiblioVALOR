# Validation

*Menu: Check › Validation*

## What it does

The Validation screen asks whether each main finding would survive a different database, setting or random start, and where indicators disagree. It runs six checks:

1. Network position and citations
2. Bridge authors
3. Rising authors
4. Clustering stability
5. Source and threshold sensitivity
6. Contradiction list

Each check ends with a flag:

- **Holds:** the result is robust.
- **Check:** report it with care.
- **Weak:** do not rely on it alone.

The checks put into practice the verification and overview parts of the VALOR framework (Hoang, 2025).

## When to use it

After setting up the [Co-occurrence network](co-occurrence.md) and the [Collaboration network](collaboration.md), whose settings the checks use, and before you write the results. Run the checks again after any change to the data or settings.

## Step by step

1. Press **Run all checks**, or **Run** on one check. The button changes to **Run again** once a check has run.
2. Read the **Summary** table: each check with its flag and one sentence.
3. Read each check's card below.
4. In the **Contradiction list**, write a short explanation for each item. Your notes go into the report.

Running a single check also refreshes the contradiction list if it has run before.

## 1. Network position and citations

Are the most cited actors also the most central in the collaboration network? The check correlates five centralities (degree, betweenness, closeness, eigenvector, PageRank) with global and local citations (Spearman), draws betweenness against citations, and sorts actors into groups:

| Group | Meaning |
| --- | --- |
| Core | Central and highly cited |
| Isolated star | Highly cited but peripheral: works alone or in a small group |
| Hidden connector | Central but rarely cited: links groups without being cited much |
| Peripheral | Neither central nor highly cited |
| Middle | In between; not counted as a contrast |

"Highly" means in the top quarter; "rarely" or "peripheral" means at or below the median, so a contrast needs a real gap. The flag is **Holds** if Spearman's rho between betweenness and global citations is at least 0.5, **Check** if at least 0.2, and **Weak** below. Actors and their level (authors, institutions or countries) come from the Collaboration network settings.

## 2. Bridge authors

Actors whose collaborations join different groups, with their betweenness, the number of groups they link, the share of their ties outside their own group, their effective size, their main brokerage role and their citations. Roles follow Gould and Fernandez (1989): a **liaison** links two groups it does not belong to; a **gatekeeper** or **representative** links its own group to another. The flag depends on how much of the network is connected: **Holds** if the largest connected part holds at least half of the actors, **Check** if at least a quarter, **Weak** below.

## 3. Rising authors

Authors whose network position and citations per year grew most between the last two time slices. The score is the mean of the z-scores of the change in degree share and the change in citations per year. Each row shows the evidence per slice (documents, degree, citations per year) and whether the author is new in the last slice.

| Option | Default |
| --- | --- |
| Time slices | 3 (2 to 8) |
| Minimum documents | 2 |

The flag is **Check** when the last slice is incomplete or the data is thin, and **Holds** otherwise.

## 4. Clustering stability

The co-word clustering is rerun with other random seeds, resolutions (0.5 to 1.5 times yours), link normalizations, occurrence thresholds (one below, one and two above yours) and bootstrap samples of documents. Agreement with your clustering is measured with the adjusted Rand index (ARI; 1 means identical; Hubert & Arabie, 1985) and normalised mutual information (NMI).

| Option | Default |
| --- | --- |
| Random seeds | 10 |
| Bootstrap samples | 20 (0 turns them off; lower it if the check is slow) |

The card gives:

- a **Suggested resolution**, the one whose clusters agree most across seeds and with neighbouring resolutions, with a button to use it on the co-occurrence screen;
- a table by **What changed**: runs, mean ARI, lowest ARI and mean NMI;
- a table by cluster: terms, the share of terms that stay together, whether the cluster is unstable, and its **stable core** (terms that stay together in at least 80% of runs);
- the least stable terms.

The flag is **Holds** if the mean ARI is at least 0.75, **Check** if at least 0.5, **Weak** below. With VOSviewer clustering, the normalization reruns are skipped, because VOS clustering uses its own normalization.

## 5. Source and threshold sensitivity

- **Source sensitivity.** Rankings computed from each database alone (authors by documents, authors by citations, keywords) are compared with the merged data: Kendall's tau on the union of the top 20, and the number of the top 10 shared. It needs at least two databases. **Holds** if the lowest tau is at least 0.7, **Check** if at least 0.4.
- **Threshold sensitivity.** The ranking of terms by link strength at other minimum occurrences is compared with yours (Kendall's tau), with the number of terms and the terms shared.

## 6. Contradiction list

Places where two indicators point different ways. Nothing here is a verdict: each item gives the numbers and a prompt, and you write an explanation before reporting the finding. The kinds of item are:

- Cited outside the field, not inside it
- Central inside the field, little cited outside
- Many papers, few citations
- Few papers, many citations
- Central in the network, rarely cited
- Highly cited, isolated in the network
- Result changes with the database
- Cluster changes when settings change
- Cluster label does not match its top terms
- Last year is incomplete

Run the other checks first for a fuller list; checks that have not run are listed as skipped.

## Example: the open sample

Running all checks on the open sample with the default settings takes a few seconds:

| Check | Flag | Summary |
| --- | --- | --- |
| Network position and citations | Check | Spearman 0.24 between betweenness and global citations across 150 authors; 35 are highly cited but peripheral, none central but rarely cited |
| Bridge authors | Weak | No actor links two or more groups; the largest connected part holds 6% of actors |
| Rising authors | Holds | 2015–2020 compared with 2021–2025; 69 of the rising authors first published in the last slice |
| Clustering stability | Check | Mean ARI 0.69 across 37 reruns; all 6 clusters keep most of their terms together |
| Source sensitivity | Check | Only one database, so sources cannot be compared |
| Threshold sensitivity | Holds | Mean Kendall's tau 1.00 |

The stability check suggests **resolution 1.25** (7 clusters), which gives identical clusters across seeds (mean ARI 1.00) and a mean ARI of 0.59 with neighbouring resolutions. The contradiction list has 35 items, of four kinds: cited outside the field but not inside it, highly cited but isolated, many papers with few citations, and few papers with many citations.

Reading these together: the author network of a citing set drawn from many fields is fragmented, so bridge and centrality findings say little here; the keyword clusters are moderately stable and become more stable at resolution 1.25; and a second database would be needed to test source sensitivity.

## Cautions

- A flag summarises one number against fixed cut-offs. Read the card behind it.
- The checks use the current settings of the co-occurrence and collaboration screens. If you change those settings, run the checks again.
- Bootstrap reruns can take time on large datasets; lower the number of bootstrap samples if needed.
