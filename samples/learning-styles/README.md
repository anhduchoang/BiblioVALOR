# Open sample: works citing Pashler et al. (2008) on learning styles

BiblioVALOR's open sample is real bibliographic data from [OpenAlex](https://openalex.org). It holds the articles and reviews that cite Pashler, McDaniel, Rohrer and Bjork (2008), "Learning styles: Concepts and evidence" (OpenAlex W2112955368), the paper that found little evidence for matching teaching to learning styles.

| File | Contents |
| --- | --- |
| `learning-styles-openalex.json` | 1,834 OpenAlex work records, in the OpenAlex JSON format that BiblioVALOR reads (Upload › OpenAlex JSON) |
| `pashler-citers-ids.txt` | The 1,840 OpenAlex IDs that define the sample |
| `build-log.json` | When the records were fetched and how many have each field |

## How the sample was made

1. **The work list.** The 1,840 IDs come from the corpus archived on 9 December 2026 for A. D. Hoang's manuscript "What kind of change do we measure? A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research" (submitted to *Scientometrics*). The filter was `cites:W2112955368, publication_year:1985-2025, type:article|review`. The records span 2010 to 2025.
2. **The records.** `scripts/build-learning-styles-sample.py` fetched those same works from the OpenAlex API on 19 December 2026, with authors, institutions, countries, keywords, topics, references and abstracts. Six IDs no longer resolve in OpenAlex, so the file has 1,834 records.

To rebuild it, run `python3 scripts/build-learning-styles-sample.py` from the `bibliovalor` folder (Python 3 standard library; set `OPENALEX_API_KEY` for a higher daily limit). OpenAlex changes over time, so a new build will differ slightly in citation counts, keywords and affiliations.

## Coverage (build of 19 December 2026)

| Field | Records |
| --- | --- |
| Records | 1,834 |
| With authors | 1,829 |
| With keywords | 1,830 |
| With reference lists | 1,834 |
| With abstracts | 1,633 |
| With at least one author country | 1,569 |

Keywords are OpenAlex's own keywords, which BiblioVALOR treats as author keywords; OpenAlex topics are treated as index keywords.

## Licence

OpenAlex data is released under CC0 1.0. Abstracts in OpenAlex come from publishers and other sources, and rights in them may remain with those sources.

Please cite the data the work list comes from when you use this sample: Hoang, A.-D., & Hoang, G. Q.-A. (2026). Data for the project “A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research” (https://doi.org/10.5281/zenodo.25093069).

Please cite OpenAlex too: Priem, J., Piwowar, H., & Orr, R. (2022). OpenAlex: A fully-open index of scholarly works, authors, venues, institutions, and concepts. arXiv:2205.01833.
