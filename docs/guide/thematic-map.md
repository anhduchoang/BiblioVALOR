# Thematic map

*Menu: Analyse › 2. Conceptual structure › 2.1 Network approach › Thematic map*

## What it does

The thematic map places each cluster of the [co-occurrence network](co-occurrence.md) on two axes (Callon et al., 1991; Cobo et al., 2011):

- **Centrality** (across): the strength of a cluster's links to other clusters. Central themes are tied to the rest of the field.
- **Density** (up): the strength of the links inside the cluster, per term. Dense themes are well developed internally.

The median lines split the map into four quadrants, named by convention:

| Quadrant | Position | Usual reading |
| --- | --- | --- |
| Motor themes | High centrality, high density | Well developed and important to the field |
| Basic themes | High centrality, low density | Important, general, cross-cutting |
| Niche themes | Low centrality, high density | Well developed but isolated |
| Emerging or declining | Low centrality, low density | Weak, either new or fading |

## When to use it

After the co-occurrence network, to describe the role of each theme. It has no settings of its own: settings and cluster names come from the co-occurrence network screen (press **Change settings or names** to go there).

## Step by step

1. Set and name the clusters on the [Co-occurrence network](co-occurrence.md) screen.
2. Open the Thematic map. Each circle is a cluster; its size shows the occurrences of its terms.
3. Drag a label if it covers another; the circles stay where they are, and a dashed line joins a moved label to its circle. Press **Put labels back** to undo. Labels can also be moved with the arrow keys.
4. Read the **Clusters** table: cluster number, name, terms, occurrences, centrality, density and quadrant.
5. Save the figure with **Save figure for a journal** (see [Figures and tables](figures-and-tables.md)).

## Example: the open sample

With the default co-occurrence settings, the six clusters have these values (centrality, density):

| Cluster | Main terms | Centrality | Density |
| --- | --- | --- | --- |
| 2 | learning styles, teaching methods, gender differences | 2,455 | 6,428 |
| 1 | student motivation, student engagement, online learning | 1,836 | 2,613 |
| 5 | academic performance, learning strategies, study habits | 932 | 929 |
| 4 | high school students, EFL, visual and kinesthetic learning style | 847 | 2,130 |
| 3 | teacher professional development, differentiated instruction, neuromyths | 757 | 1,908 |
| 6 | cognitive style, individual differences | 73 | 250 |

The medians are 890 for centrality and 2,020 for density. The learning styles cluster (2) and the student engagement cluster (1) are motor themes; academic performance (5) is a basic theme; the visual, auditory and kinesthetic cluster (4) is a niche theme; the teacher education and neuromyths cluster (3) and cognitive style (6) fall in the low–low quadrant. Cluster 4 sits close to the centrality median and cluster 3 close to the density median, so small changes in settings could move them.

## Cautions

- Quadrant names are conventions, not findings. A cluster near a median line can change quadrant with a small change in settings; report the values, not only the quadrant.
- The axes depend on the normalization, the threshold and the clustering on the co-occurrence screen. Check stability in [Validation](validation.md).
- "Emerging or declining" cannot tell new from fading themes. Use the [Thematic evolution](thematic-evolution.md) to see which it is.
