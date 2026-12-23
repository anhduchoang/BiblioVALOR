# About screens

*Menu: About*

## Information

The Information screen describes BiblioVALOR, its privacy note, its version and licence, and its acknowledgements.

- **Information:** what the app is and where its name comes from: the VALOR framework (Verification, Alignment, Logging, Overview, Reproducibility) for reading bibliometric reviews (Hoang, 2025).
- **Privacy:** the app runs in your browser; uploaded files are not stored on external servers and might disappear after refresh, so save a project file to keep your work.
- **Version and licence:** version 0.2.1 (preview), ⓒ 2026 Anh-Duc Hoang, released under the MIT License: you may use, copy, change and share it, including in other software, as long as the copyright and licence notice stay with it. It comes without warranty.
- **Author:** Anh-Duc Hoang, Director, Center for Teaching and Learning Innovation, Vietnam Institute for Advanced Study in Mathematics. E-mail: duchoang [at] viasm.edu.vn. ORCID: http://orcid.org/0000-0002-0862-6724.
- **Acknowledgements:** BiblioVALOR is an independent implementation, co-developed by Anh-Duc Hoang and Claude. Its design learns from bibliometrix and Biblioshiny (Aria & Cuccurullo, 2017), acknowledged as its basis; it does not use or copy their code and is not affiliated with their authors. The card also lists the methods the app follows and the source of the map outlines.
- **User guide and citation:** links to this guide and to [How to cite](how-to-cite.md).

## Supported documents

A reference card for the files BiblioVALOR reads:

- **Export files:** each database and format, how to export it, and what it provides. The same table is on the [Upload](upload.md) page of this guide.
- **Other files:**

| File | Used in | Layout |
| --- | --- | --- |
| Policy uptake | [Weighted impact analysis](weighted-impact.md) | The template BiblioVALOR exports, filled in and saved as CSV; or any CSV with a bibliovalor_id, DOI or title column and a column of numbers (for example an Overton or Altmetric export) |
| Researcher-coded keywords | [K2K](k2k.md), stage 2 | CSV with a document column (DOI, title or id), an optional coder column, and one column per code type; or long form: document, code type, value, coder |
| Reference set | [K2K](k2k.md), stage 4 | Any supported export from a broader or neighbouring field |
| Saved project | [Project](project.md) | The JSON file BiblioVALOR saves |

- **Document types:** database types are harmonised to common labels such as Article, Review, Proceedings Paper, Book Chapter, Book, Editorial, Letter, Note, Correction and Retracted (OpenAlex data can also hold types such as Dissertation and Preprint).

## Team's publications

Publications and data by the BiblioVALOR team: the guide to evaluating bibliometric reviews behind the VALOR framework, the FILTER framework for search strategies, the K2K keyword framework, the software itself, and the two datasets used for the open sample and the validation.
