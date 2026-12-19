# Report and export

*Menu: Check › Report & export*

## What it does

The Report screen writes a methods section from what you did in BiblioVALOR, checks it against the reviewer questions in Hoang (2025), and exports a full HTML report, the merged records, the project file and a settings file. An AI model can optionally polish the wording of the methods text.

## When to use it

When the analysis is done and the validation checks have run. If no check has run, the screen warns that the report will have no validation section and offers **Go to Validation**.

## Step by step

### Methods section

1. Open **Notes only you can give**. Each note fills a reviewer question:

| Note | Example |
| --- | --- |
| Why these search terms | The terms combine the two concepts of the review and were tested against known key papers |
| Spelling variants and truncation | Truncation (behavio*) covered British and American spellings |
| Search dates and periods | All databases were searched on 3 March 2026, covering 2000–2025 |
| Early access papers | Early access papers were counted by their online year |
| Limits of the dataset | Only English-language journal articles in WoS and Scopus were included |
| Why this keyword threshold | A minimum of 5 occurrences kept the 80 most frequent keywords; clusters held at 4 and 6 |
| How clusters were labelled | Two authors read the five most cited papers of each cluster and agreed on its label |
| Why these time slices | The periods follow the 2008 and 2016 curriculum reforms |
| Other tools and versions | Maps were redrawn in VOSviewer 1.6.20 |
| Data availability | The records and the project file are available at OSF |

2. Read **The text**. It is written offline from your data, decisions and settings: the data and search, cleaning, screening and PRISMA, each analysis you opened, the robustness checks, and the software, with your notes added where they belong. **References cited** lists the works the text cites.
3. Export it with **Copy**, **Download** (plain text) or **Word**.
4. Read **Checked against Hoang (2025)**: each reviewer question from Tables 2 to 6 of "Evaluating bibliometrics reviews" with a status:
   - **Covered**: the text answers it;
   - **Needs your note**: write a note or take a step (the fix is shown);
   - **For the results**: belongs in the results or discussion;
   - **Not used**: the step was not part of this analysis.
5. Optionally, **Polish the wording** (see below).

### Full report and data

- **Full report (HTML)**: methods, PRISMA diagram, main information, validation results, clusters, and the contradiction list with your explanations.
- **Merged and cleaned records (CSV)**: one row per document with title, authors, year, source, DOI, citations, local citations, keywords, countries, document type and databases.
- **Project file, to reopen later (JSON)**: the same file as **Save project**.
- **Settings only, so others can repeat the analysis (JSON)**: every setting and decision, without the records. Share it with a paper when you cannot share licensed exports.

Tables on each screen have their own export buttons; network files for Gephi and VOSviewer are on the [Co-occurrence network](co-occurrence.md) screen.

## Polish the wording with AI (optional)

If you set up an AI model in [Settings](settings.md), the **Polish with AI** button sends only the methods text (never your records) to that model and shows its suggested wording below, with the number of characters sent. You can edit the result, download it, or **Discard** it. Every number, setting and citation in the polished text must be checked against the original text before you use it; the screen says so. Without a model, the screen says how to set one up; the methods text itself needs no connection.

## Example: the open sample

With the open sample and all checks run, the text describes one OpenAlex file of 1,834 records, no duplicates, no screening filters, the analyses you opened, the validation results (for example, clustering stability ARI 0.69), and cites the methods used. The checklist then shows which notes are still needed, such as the reason for the search terms and the threshold. For the open sample, a fitting note for **Limits of the dataset** is that the set holds only works that cite Pashler et al. (2008), as indexed by OpenAlex, with machine-assigned keywords.

## Cautions

- The text only describes what the app saw. Read it all, correct it, and add what happened outside the app.
- The text mentions only the analyses you opened. Open every screen you report on.
- An AI model can change numbers or invent citations. Check its wording line by line.
