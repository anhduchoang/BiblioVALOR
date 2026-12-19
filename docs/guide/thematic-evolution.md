# Thematic evolution

*Menu: Analyse › 2. Conceptual structure › 2.1 Network approach › Thematic evolution*

## What it does

The thematic evolution splits the data into periods, builds a co-occurrence map for each period, and joins clusters of neighbouring periods when they share terms (Cobo et al., 2011). The chart shows themes splitting, merging, appearing and ending over time.

## When to use it

To describe how the topics of a field changed, and to tell emerging themes from declining ones on the [Thematic map](thematic-map.md).

## Step by step

1. Under **Periods and settings**, type the **Cut years**: the first year of each later period, separated by commas (for example `2018, 2022`). Or press **Suggest three equal periods**, which picks cut years that give periods of about equal size.
2. Set the thresholds for each period.
3. Read the **Evolution** chart. Each column is a period, each box a cluster; box height shows the occurrences of the cluster's terms. Bands join clusters that share terms. Hover over a band to see its inclusion index.
4. Read **Clusters by period**. A cluster marked **new** has no link to the period before; one marked **ends** has no link to the period after.
5. Read the **Links** table: from, to, inclusion, weighted inclusion and the shared terms.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Cut years | First year of each period after the first | Three equal periods, suggested from the data |
| Minimum occurrences per period | Threshold for a term in each period's map | 2 |
| Most frequent terms kept | Upper limit on terms per period | 60 |
| Smallest link shown (inclusion) | Links below this inclusion index are hidden (0 to 1) | 0.1 |

The keyword field, link normalization and resolution follow the [Co-occurrence network](co-occurrence.md) screen.

## How links are measured

The **inclusion index** of two clusters A and B is |A ∩ B| ÷ min(|A|, |B|): the share of the smaller cluster's terms that the two share. A value of 1 means one cluster's terms are all in the other. The **weighted inclusion** weights shared terms by their occurrences.

## Example: the open sample

**Suggest three equal periods** gives cut years 2017 and 2022:

| Period | Documents | Clusters | Largest clusters |
| --- | --- | --- | --- |
| 2010–2016 | 528 | 6 | learning styles · academic performance · online learning; learning outcomes · instructional design · higher education; teacher professional development · university teaching · cooperative learning |
| 2017–2021 | 607 | 5 | online learning · student engagement · learning outcomes; learning styles · academic performance · student motivation; gender differences · teaching methods · high school students |
| 2022–2025 | 699 | 5 | student engagement · student motivation · personalized learning; academic performance · teaching methods · English as a foreign language; teacher professional development · differentiated instruction · inclusive education |

There are 28 links above the 0.1 inclusion cut-off. Over time, engagement, motivation and personalised learning take the lead, and teacher education moves towards differentiated and inclusive instruction.

## Cautions

- A period with fewer than 30 documents rests on few papers; the screen warns you. Use fewer periods.
- Equal-size periods are a convenience. Periods set by events in the field (a reform, a key paper) are easier to interpret; give the reason in the methods notes on the [Report](report.md) screen.
- Cluster labels here are built from the top terms of each period, not from the names you gave on the co-occurrence screen.
