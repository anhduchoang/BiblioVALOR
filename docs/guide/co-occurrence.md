# Co-occurrence network

*Menu: Analyse › 2. Conceptual structure › 2.1 Network approach › Co-occurrence network*

## What it does

The co-occurrence network (co-word map) links two keywords when the same document uses both. Clusters of keywords that often appear together show the themes of a field. The screen builds the network, clusters it, draws an interactive map, lets you name the clusters, and exports the network for Gephi and VOSviewer.

## When to use it

To map the topics of a field and how they connect. Its settings are also used by the [Thematic map](thematic-map.md), the [Thematic evolution](thematic-evolution.md), the [K2K](k2k.md) screen and the clustering checks in [Validation](validation.md), so set them here first.

## Step by step

1. In **Settings**, choose the **Terms** (keyword field) and the thresholds.
2. Choose the link **normalization**, the **counting** and the **clustering** method.
3. Read the summary line under the settings: number of terms, links and clusters, the quality of the clustering, and the share of terms in the largest connected part.
4. Explore the **Map**. Click a node to see its occurrences, cluster, degree, betweenness and PageRank. All the map tools are explained in [Network maps](network-maps.md).
5. Under **Clusters**, rename each cluster. Labels start as its three most frequent terms.
6. Export the network if you want to redraw it in Gephi or VOSviewer.
7. Check that the clusters hold under other settings on the [Validation](validation.md) screen.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Terms | Author keywords, index keywords (Keywords Plus, Scopus index terms, MeSH), or both | Author keywords |
| Minimum occurrences | A term must occur in at least this many documents | 3 |
| Most frequent terms kept | Upper limit on the number of terms after the threshold | 80 |
| Link normalization | How co-occurrence counts are turned into link strengths: association strength, cosine, Jaccard, inclusion, or none (raw counts) | Association strength |
| Counting | Full (each document adds 1 to each pair of its terms) or fractional (each pair from a document with k terms adds 1 ÷ (k − 1), so documents with many keywords do not dominate) | Full |
| Clustering | Leiden (modularity), Louvain (modularity) or VOSviewer (VOS clustering) | Leiden |
| Resolution | Higher values give more, smaller clusters | 1 |
| Random seed | Starting point of the random search | 1 |
| Random starts | The clustering is run this many times from seeds seed, seed + 1, …, and the best result is kept (1 to 100) | 10 |

### Choosing a normalization

Association strength divides a pair's co-occurrences by what would be expected from how often each term occurs, so frequent terms do not pull everything together (van Eck & Waltman, 2009). It is the usual choice for maps. Cosine, Jaccard and inclusion are offered for comparison; "none" keeps raw counts.

### Choosing a clustering method

- **Leiden** (Traag et al., 2019) finds groups that maximise modularity and guarantees that each group is connected. It is the default.
- **Louvain** is the older method that Leiden improves on; it is offered for comparison with tools that use it.
- **VOSviewer** uses VOSviewer's clustering technique (Waltman et al., 2010): links are normalised by VOSviewer's association strength (based on total link strength) and clustered with its quality function, whatever normalization is chosen above. At the same resolution it gives the same clusters as VOSviewer. In a test on 18 real keyword networks, built from 781 Scopus and 417 Web of Science records on AI and mathematical problem solving (Hoang, 2026b; https://doi.org/10.5281/zenodo.25433280), it matched VOSviewer 1.6.22 in 17; in the last, VOSviewer found a slightly better grouping, which more random starts reach.

The summary reports **modularity** for Leiden and Louvain, and **VOS quality** for VOSviewer clustering. The two numbers are on different scales and cannot be compared with each other.

## Exports

Under the map: **Gephi (GEXF)**, **VOSviewer map** and **VOSviewer network** files, each with Copy and Download. The VOSviewer pair can be opened in VOSviewer with "Create a map based on network data".

## Reading the result

- Each colour is a cluster. Terms close together co-occur often.
- Node size shows occurrences (you can change this in the map's style panel).
- The **Terms** table lists each term's cluster, occurrences, degree (number of links), link strength, betweenness and PageRank. High betweenness marks terms that join themes.

## Example: the open sample

With the default settings (author keywords, at least 3 occurrences, the 80 most frequent terms, association strength, full counting, Leiden at resolution 1, best of 10 starts) the map has 80 terms, 1,551 links and 6 clusters, with modularity 0.257; all terms are in one connected part.

| Cluster | Terms | Most frequent terms |
| --- | --- | --- |
| 1 | 31 | student motivation, student engagement, online learning, personalized learning, learning outcomes |
| 2 | 18 | learning styles, teaching methods, gender differences, university students, visual learning |
| 3 | 12 | teacher professional development, differentiated instruction, neuromyths, pre-service teachers, teacher beliefs |
| 4 | 10 | high school students, English as a foreign language, visual, kinesthetic and auditory learning style |
| 5 | 7 | academic performance, learning strategies, study habits, self-efficacy, metacognition |
| 6 | 2 | cognitive style, individual differences |

Cluster 3 is where the critique of learning styles sits: "neuromyths" appears with teacher education terms. Cluster 4 holds studies that apply the visual, auditory and kinesthetic categories. Switching **Clustering** to VOSviewer gives 5 clusters (VOS quality 870.0).

The term "learning styles" is the search topic itself and joins almost everything. Stage 5 of the [K2K](k2k.md) screen shows how to remove it and report the decision.

## Cautions

- Modularity of 0.26 is modest: the themes overlap. Check cluster stability in [Validation](validation.md); on the open sample it suggests resolution 1.25 as more stable.
- Cluster labels are your interpretation. Read the documents behind each cluster before you settle a label (K2K stage 6).
- A frequency threshold favours general terms and hides specialised or emerging ones. Justify it (K2K stage 4).
- A map shows how authors label their work, not what the work contains.
