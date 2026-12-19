# Collaboration network

*Menu: Analyse › 4. Social structure › Collaboration network*

## What it does

The collaboration network links two authors, institutions or countries when they wrote a document together. It shows the research groups of a field, who works with whom, and who brokers between groups. Its settings are also used by the network position and bridge author checks in [Validation](validation.md) and by the weighted impact analysis.

## When to use it

To describe the social structure of a field: research teams, institutional partnerships and international collaboration.

## Step by step

1. In **Settings**, choose the **Actors** and the thresholds.
2. Read the summary: number of actors and groups. Node size shows documents.
3. Explore the **Map** (see [Network maps](network-maps.md)). Hover over a node to see its documents and citations.
4. Read the actors table: group, documents, citations, co-authors (number of partners), betweenness, closeness and constraint.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Actors | Authors, institutions or countries | Authors |
| Minimum documents | An actor needs at least this many documents | 1 |
| Most productive kept | Upper limit on actors, by documents | 150 |
| Resolution | Resolution of the Leiden clustering that forms the groups | 1 |

## Reading the measures

- **Co-authors (degree):** number of distinct partners.
- **Betweenness:** how often the actor lies on the shortest paths between other actors (Brandes, 2001). High betweenness marks brokers.
- **Closeness:** how near the actor is to all others in its connected part.
- **Constraint (Burt, 1992):** low when an actor's partners are not linked to each other, a sign that the actor bridges a structural hole. A dash means the actor has no partners.

## Example: the open sample

With the defaults, the author network shows the 150 most productive authors in 95 groups: most groups are small teams that never write with each other, as expected in a set of papers from many fields that share one citation. At the institution level there are 150 institutions in 59 groups; at the country level, all 105 countries in 32 groups. The [Validation](validation.md) screen reports that the largest connected part of the author network holds only 6% of authors.

## Cautions

- Author keys are surname plus initials. Two people can share a key, which creates false links; check common names on the [Clean](clean.md) screen.
- Institution names are taken from affiliations as written, so one institution can appear under several names.
- Countries come from affiliations: they show where authors work, not where studies took place.
- In a fragmented network, centrality only describes positions within small parts. Read the size of the largest connected part before you call anyone central.
