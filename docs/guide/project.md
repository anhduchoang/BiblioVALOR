# Project screen

*Menu: Prepare › Project*

## What it does

The Project screen is where a review starts. You describe the review, load your own exports or one of the two samples, and open or save project files.

## When to use it

At the start of every review, and whenever you want to save your work as a file, reopen earlier work, or start again.

## Step by step

1. Under **About this review**, type a **Title** and your **Research questions**. The report repeats the questions so that each result can be read against them.
2. Set the **Date of the data export**. The app uses its year to mark that year as incomplete, so growth rates and trends leave it out.
3. Under **Start**, choose one of:
   - **Upload your exports**: go to the [Upload](upload.md) screen.
   - **Try the open sample**: load the real OpenAlex sample (about 11 MB; it needs a connection to the place the app is served from).
   - **Try the synthetic sample**: load the made-up sample with known answers.
   - **Open a saved project**: choose a project file saved earlier.
4. When data is loaded, **Save this project** downloads a project file. **Clear all data and start again** empties the app.

## Options and defaults

| Option | What it does | Default |
| --- | --- | --- |
| Title | Name of the review, used in the report and the project file name | Empty (the samples fill it in) |
| Research questions | Repeated in the report | Empty |
| Date of the data export | Its year is treated as incomplete | Empty; the open sample sets 19 December 2026, the synthetic sample 30 June 2026 |

## The two samples

**Open sample (real data).** 1,834 articles and reviews that cite Pashler, McDaniel, Rohrer and Bjork (2008), "Learning styles: Concepts and evidence", fetched from OpenAlex on 19 December 2026. The records span 2010 to 2025. OpenAlex data is CC0, so the sample can be shared and used in teaching. The work list comes from the corpus archived for A. D. Hoang's manuscript on bibliometric tracing of epistemic change (submitted to *Scientometrics*). Please cite that data when you use the sample: Hoang, A.-D., & Hoang, G. Q.-A. (2026). Data for the project “A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research” (https://doi.org/10.5281/zenodo.25093069). Loading it also sets the title, the export date and the K2K search term ("learning styles"). All examples in this guide use it. Its README in `samples/learning-styles/` explains how it was built and how to rebuild it.

**Synthetic sample (made-up data).** 125 Web of Science and 93 Scopus records (133 unique papers) written for testing. Every author, journal, title and DOI is invented. It contains planted patterns with known answers, such as a bridge author, a rising author, an isolated star, a hidden connector, duplicates without DOIs and an incomplete final year, plus a made-up policy uptake file and a made-up coded keywords file. Use it to see what each check finds; never report its results.

## Project files

A project file (`.bibliovalor.json`) holds the records, your decisions (merges, clean-up, filters with reasons), settings on every screen, notes, cluster labels, weights, uploaded policy and coded data, the K2K reference set, and the edits made to maps and labels. It never holds connection keys.

- Save with **Save project** in the header, on this screen, or on [Settings](settings.md). The file name is built from the title and the date.
- Open with **Open project** in the header or **Open a saved project** here. Opening a project replaces the current work.

Use project files to keep work safe, to move between computers, to share an analysis with co-authors, and to deposit it with a paper so others can repeat it.

## Cautions

- Work saved only in the browser can be lost when the browser's data is cleared. Save a project file.
- Opening a project replaces what is loaded now. Save first if you need the current work.
- **Clear all data and start again** cannot be undone.
