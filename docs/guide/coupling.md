# Bibliographic coupling

*Menu: Analyse › 3. Intellectual structure › Bibliographic coupling*

## What it does

Two citing units are coupled when they cite the same works (Kessler, 1963). The more cited works they share, the stronger the link. Where [co-citation](co-citation.md) shows the bases a field draws on, coupling groups the current work by what it builds on, so its clusters read as research fronts. The units can be documents, authors or sources.

## When to use it

To find the research fronts in a field, the groups of authors who build on the same literature, or the journals that publish related work. It needs exports with cited references.

## Step by step

1. In **Settings**, choose the **Units** and the thresholds.
2. Choose the link normalization and the clustering.
3. Read the summary: documents with cited references, units shown, links, clusters, and the clustering quality. Units among the most cited that share no cited work with the others are left out, and the summary says how many.
4. Explore the **Map** (see [Network maps](network-maps.md)). Node size shows citations. Click a node to see its cited works, how many units it is coupled with, its total coupling strength, citations and cluster.
5. Read the **Cluster map**: each circle is a cluster; further right means more coupled to the other clusters, higher means its units are cited more on average. Dashed lines are the medians.
6. Read the **Clusters** table: size, documents, distinctive keywords and most cited units.
7. Read the units table: cited works, coupled with, coupling strength, citations and betweenness.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Units | Documents, authors or sources | Documents |
| Most cited units kept | Upper limit on units | 60 |
| Minimum shared cited works | Two units are linked only if they share at least this many cited works | 1 |
| Link normalization | Salton (cosine), association strength, or none (shared works) | Salton (cosine) |
| Clustering | Leiden, Louvain or VOSviewer | Leiden |
| Resolution | Higher values give more, smaller clusters | 1 |
| Random seed | Starting point of the random search | 1 |

For authors and sources, a link counts the shared cited works weighted by how often each unit cites them. Clusters are named by the keywords their documents use more often than the rest of the map.

## Example: the open sample

With the defaults (the 60 most cited documents, Salton normalization, Leiden), the map has 60 documents, 1,770 links and 6 clusters, with modularity 0.115; no document is left out. The distinctive keywords of the clusters are:

| Cluster | Documents | Distinctive keywords |
| --- | --- | --- |
| 1 | 22 | innovative teaching and learning methods, intelligent tutoring systems and adaptive learning, learner characteristics, educational technology |
| 2 | 13 | learning styles, neuroscience, education and cognitive function, cognitive style |
| 3 | 10 | neuromyths, undergraduate neuroscience education, neuroeducation |
| 4 | 8 | online and blended learning, intelligent tutoring systems and adaptive learning |
| 5 | 4 | innovations in medical education, evaluation of teaching practices |
| 6 | 3 | outdoor and experiential education, adult and continuing education, experiential learning theory |

Read from their keywords, cluster 1 looks like a front on adaptive e-learning systems, and cluster 3 a front on neuromyths, where learning styles are criticised; reading the documents in each cluster is the way to confirm such labels. The low modularity shows that the fronts share much of their literature.

## Cautions

- If many documents lack references, the screen warns you; coupling then describes only part of the data.
- Highly cited documents are kept first, so recent documents (which have had little time to be cited) can be missing. Raise the number of units kept to include more of them.
- Coupling by authors depends on author name cleaning; check variants on the [Clean](clean.md) screen.
