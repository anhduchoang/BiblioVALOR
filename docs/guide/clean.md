# Clean keywords and names

*Menu: Prepare › Clean*

## What it does

Spelling variants split one idea into several nodes on a map ("learning style inventory" and "learning styles inventory" become two dots). The Clean screen suggests merges for keyword variants and author name variants, lets you remove generic terms, and reports harmonised document types, early access years and retracted papers. Nothing changes until you accept it.

## When to use it

After merging and before any keyword or author analysis. Come back to it whenever a map shows two forms of the same term.

## Step by step

### Keyword variants

1. Read the table **Keyword variants**. Each row is a group of variants with:
   - **Merge**: a tick box. Ticked means the merge is applied.
   - **Becomes**: the form the variants will take.
   - **Variants (occurrences)**: each spelling and how often it occurs.
   - **Why**: the reason the app grouped them: singular or plural, UK or US spelling, hyphen or space, acronym in brackets, or same word stems.
2. Tick the merges that are right. Leave groups that join different ideas unticked.
3. **Accept all** ticks every group; **Undo all** clears every keyword merge.

The table shows 30 rows at first; press **Show all** to see the rest. **Copy** and **Download** export the table as a CSV thesaurus.

### Remove generic terms

Terms that describe every paper (such as the name of the field) can dominate a map. Type one or more terms separated by semicolons, for example `education; study`, and press **Remove**. Removed terms appear as chips; press × on a chip to keep the term again.

### Author name variants

The app lists author keys with the same surname where one set of initials extends the other (for example `NGUYEN H` and `NGUYEN HT`), with the number of documents for each. These may be one person or two. Check before you tick **Merge**.

### Reports

- **Document types**: the types after harmonisation (for example "Article; Early Access" becomes Article). Filter types on the [Screening](screening.md) screen.
- **Early access year differs from issue year**: papers published online in one year and in an issue in another. Analyses use the issue year, as the databases do.
- **Retracted or withdrawn**: papers flagged in their titles or document types. Exclude them on the Screening screen.

When you are done, press **Next: screening and PRISMA**.

## Options and defaults

| Option | Default |
| --- | --- |
| Keyword merges | None accepted |
| Generic terms removed | None |
| Author merges | None accepted |

## Example: the open sample

The app suggests 5 keyword groups in the open sample, for example:

| Becomes | Variants (occurrences) | Why |
| --- | --- | --- |
| learning style inventory | learning style inventory (4), learning styles inventory (4) | singular or plural |
| learning style questionnaire | learning style questionnaire (4), learning styles questionnaire (3) | singular or plural |
| health sciences education | health sciences education (4), health science education (2) | singular or plural |
| digital technologies in education | digital technologies in education (2), digital technology in education (1) | same word stems |
| individualised education | individualised education (2), individualized education (1) | UK or US spelling |

It lists 47 author name variants to check. The document types are Article (1,744), Review (68), Dissertation (20), Book (1) and Preprint (1). No early access differences and no retracted papers are found.

## Cautions

- Merging near-synonyms can hide a real distinction. Merge direct synonyms; merge near-synonyms only when the difference does not matter for your research question. Record the rule for each merge on stage 3 of the [K2K](k2k.md) screen.
- Author keys are surname plus initials, so two different people can share a key, and one person can have two. Check common surnames with care.
- Every keyword merge changes the co-occurrence network, the thematic maps, K2K and the validation checks. The methods text counts the merges you made.
