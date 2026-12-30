# Co-citation network

*Menu: Analyse › 3. Intellectual structure › Co-citation network*

## What it does

Two cited works are linked when the same document cites both (Small, 1973). The more documents cite a pair together, the stronger the link. Clusters of co-cited works show the intellectual bases a field draws on: the classics, theories and methods it builds on.

## When to use it

To describe the foundations of a field and the schools of thought behind it. It needs exports with cited references.

## Step by step

1. In **Settings**, set the thresholds and the clustering.
2. Read the summary: how many documents have cited references, how many distinct works were found after joining different spellings of the same work, how many are shown and how many clusters.
3. Explore the **Map** (see [Network maps](network-maps.md)). Click a node to see how many documents cite it, its cluster, its betweenness and its DOI.
4. Read the **Cited works** table: cluster, citations here, whether the work is also in your dataset, DOI and betweenness.
5. Export for Gephi (GEXF) if needed.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Minimum citations | A work must be cited by at least this many documents | 3 |
| Most cited works kept | Upper limit on works shown | 60 |
| Clustering | Leiden, Louvain or VOSviewer (see [Co-occurrence network](co-occurrence.md)) | Leiden |
| Resolution | Higher values give more, smaller clusters | 1 |
| Random seed | Starting point of the random search | 1 |

## How spellings of one work are joined

Web of Science and Scopus write references differently, and authors cite the same work in different ways. The app joins reference strings that share a DOI, or that share the first author, year, volume and first page. It also writes arXiv identifiers as their DOI so that different spellings of one preprint meet.

## OpenAlex data: names instead of IDs

OpenAlex lists cited works by ID (for example W2115375295), not by author and year. The app gives each one a name in this order:

1. If the cited work is also in your data, its own record gives the first author, year and source.
2. If you have looked it up, the name OpenAlex returned is used.
3. Otherwise the map shows it as **OpenAlex W…**, and the card **Cited works without names** says how many there are.

On that card, **Look up names on OpenAlex** sends the IDs of the 1,000 most cited unnamed works to OpenAlex and labels them by first author and year. Only the IDs are sent. It needs OpenAlex turned on in [Settings](settings.md); the names are kept with your project. A work OpenAlex does not return keeps its ID. Groups listed as authors, such as a task force or a committee, keep their whole name.

## Example: the open sample

All 1,834 documents have reference lists, with 53,284 distinct cited works. With the defaults, 60 works are shown in 3 clusters.

In the open sample the references are OpenAlex IDs, so the map's labels are IDs. The most co-cited works are:

| OpenAlex ID | Work | Cited by |
| --- | --- | --- |
| W2112955368 | Pashler et al. (2008), Learning styles: Concepts and evidence | 1,834 |
| W2170644967 | Kolb (1984), Experiential learning (book) | 209 |
| W1729856091 | Coffield et al. (2004), Learning styles and pedagogy in post-16 learning: a systematic and critical review | 207 |
| W2566218372 | Kirschner (2016), Stop propagating the learning styles myth (also in the dataset) | 125 |

Pashler et al. is cited by every document, because the sample was built from the papers that cite it. Works that are in the sample, such as Kirschner (2016), are labelled by author and year straight away. For the rest, press **Look up names on OpenAlex** (see above), or import from OpenAlex through the Upload screen with **Look up the 300 most cited references** ticked.

## Cautions

- If many documents lack cited references, the screen warns you. Re-export with "Full record and cited references" (Web of Science) or "References" (Scopus).
- A work that defined the sample (as Pashler et al. here) links to everything. Read the clusters around it, not the node itself.
- Joining spellings is not perfect. References without DOI, volume or page are joined by surname, initial and year, which can join two works by the same author in one year, or leave two spellings of one work apart.
- Co-citation describes the past: what the field cited. Use [Bibliographic coupling](coupling.md) for current research fronts.
