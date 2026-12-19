# Factorial analysis

*Menu: Analyse › 2. Conceptual structure › 2.2 Factorial approach › Factorial analysis*

## What it does

The factorial analysis is a second way to see the conceptual structure, without a network. It runs a correspondence analysis of the document-by-term table (the approach bibliometrix calls multiple correspondence analysis): terms used by the same documents sit close together on a two-dimensional map. Ward clustering then groups the terms.

## When to use it

As a check on the co-occurrence clusters, or when you want a map whose distances come from the whole table rather than from pairs of terms. If both approaches give similar groups, the themes are more convincing.

## Step by step

1. In **Settings**, choose the terms and thresholds, and the number of clusters.
2. Read the **Conceptual structure map**. Each dot is a term, coloured by cluster, sized by occurrences. The axis titles give the share of inertia on each dimension.
3. Drag labels that overlap; the points stay fixed. **Put labels back** undoes it.
4. Read **Clusters**: the terms of each cluster, the number of documents closest to it, and its most cited documents.
5. Read the **Terms** table: each term's cluster, occurrences and coordinates on dimensions 1 and 2.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Terms | Author keywords, index keywords or both | Author keywords |
| Minimum occurrences | Threshold for a term (at least 2) | 5 |
| Most frequent terms kept | Upper limit on terms | 40 |
| Number of clusters | Groups cut from the Ward tree (1 to 12) | 3 |

Only documents that use at least two of the kept terms enter the analysis.

## Example: the open sample

With the defaults, 40 terms from 878 documents enter the analysis. Dimension 1 holds 5.7% and dimension 2 holds 4.9% of the inertia. The three clusters are:

1. learning styles, academic performance, teaching methods, gender differences, student motivation, student engagement and others (768 documents closest);
2. teacher professional development, neuromyths, pre-service teachers, teacher beliefs (62 documents);
3. visual, kinesthetic and auditory learning style (48 documents).

Clusters 2 and 3 match clusters 3 and 4 of the [co-occurrence network](co-occurrence.md): the critique among teachers, and the studies that apply the sensory categories. That agreement between two methods supports both themes.

## Cautions

- Inertia shares from a correspondence analysis of an indicator table understate how much the map explains. Read them as relative, not absolute; the screen repeats this note.
- With many terms, most points crowd near the centre. Raise the threshold or lower the number of terms to see the structure.
- The number of clusters is your choice. Try a few values and report why you kept one.
