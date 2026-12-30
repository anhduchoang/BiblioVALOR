// About: information, supported documents, and the team's publications.
import { h, card, table } from './dom.js';

export function viewAbout() {
  return h('div', {},
    h('h2', {}, 'About BiblioVALOR'),
    card('Information',
      h('img', { class: 'logo', src: 'assets/logo.png', alt: 'BiblioVALOR logo', width: 640, height: 450 }),
      h('p', {}, 'BiblioVALOR is a browser application for bibliometric analysis with a validation layer: it checks whether maps, rankings and clusters hold when the database, the settings or the random start change, and lists where indicators disagree. Its name follows the VALOR framework (Verification, Alignment, Logging, Overview, Reproducibility) for reading bibliometric reviews (Hoang, 2025).'),
      h('p', {}, 'Privacy: this software runs in your browser. Uploaded files are not stored on external servers and might disappear after refresh, so save a project file to keep your work.'),
      h('p', {}, 'Version 0.2.1 (preview). ⓒ 2026 Anh-Duc Hoang. Released under the MIT License: you may use, copy, change and share it, including in other software, as long as the copyright and licence notice stay with it. It comes without warranty.'),
      h('p', { class: 'author' }, 'Author: Anh-Duc Hoang, Director, Center for Teaching and Learning Innovation, Vietnam Institute for Advanced Study in Mathematics. E-mail: duchoang [at] viasm.edu.vn. ORCID: ', h('a', { href: 'http://orcid.org/0000-0002-0862-6724', target: '_blank', rel: 'noopener' }, 'http://orcid.org/0000-0002-0862-6724'), '.'),
    ),
    card('User guide and citation',
      h('p', {}, 'The user guide explains every screen and function step by step, with examples from the open sample. ', h('a', { href: '#guide' }, 'Open the user guide'), '. Each screen also has a Help link to its page.'),
      h('p', {}, 'Please cite: Hoang, A. D. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv. ', h('a', { href: 'https://doi.org/10.48550/arXiv.2612.34500', target: '_blank', rel: 'noopener' }, 'https://doi.org/10.48550/arXiv.2612.34500'), ' ', h('a', { href: '#guide/how-to-cite' }, 'How to cite BiblioVALOR'), ' gives the full reference, the software record and the methods to cite with it.'),
    ),
    card('Acknowledgements',
      h('p', {}, 'BiblioVALOR is an independent implementation, co-developed by Anh-Duc Hoang and Claude. Its design learns from bibliometrix and Biblioshiny, and we acknowledge them as its basis. It does not use or copy their code and is not affiliated with their authors.'),
      h('p', {}, 'Aria, M., & Cuccurullo, C. (2017). bibliometrix: An R-tool for comprehensive science mapping analysis. Journal of Informetrics, 11(4), 959–975. https://doi.org/10.1016/j.joi.2017.08.007'),
      h('p', {}, 'Methods also follow Traag, Waltman and van Eck (2019) for Leiden clustering; van Eck and Waltman (2009) for association strength; Callon, Courtial and Laville (1991) for the thematic map; Cobo et al. (2011) for thematic evolution; Small (1973) for co-citation; Garfield (2004) for the historiograph; Brandes (2001) for betweenness; Burt (1992) for structural holes; Gould and Fernandez (1989) for brokerage roles; Hubert and Arabie (1985) for the adjusted Rand index; the OECD and JRC Handbook on Constructing Composite Indicators (2008) for the weighted impact analysis; and Pham, Luong and Hoang (under review) for the K2K keyword framework.'),
      h('p', {}, 'Map outlines: Natural Earth 1:110m (public domain), via world-atlas by Mike Bostock (ISC licence).'),
    ),
  );
}

const FORMAT_ROWS = [
  { source: 'Web of Science', format: 'Plain text (.txt)', how: 'Export → Plain text file → Record content: Full record and cited references.', gives: 'Author keywords, Keywords Plus, cited references, affiliations, citations, early access year.' },
  { source: 'Web of Science', format: 'Tab-delimited (.txt)', how: 'Export → Tab delimited file → Full record and cited references.', gives: 'The same fields as plain text.' },
  { source: 'Scopus', format: 'CSV', how: 'Export → CSV → tick all citation, bibliographical, abstract and keyword fields, and Include references.', gives: 'Author keywords, index keywords, references, affiliations, citations, EID.' },
  { source: 'Scopus', format: 'BibTeX (.bib)', how: 'Export → BibTeX with the same fields ticked.', gives: 'As the CSV, when the fields were ticked.' },
  { source: 'PubMed', format: 'MEDLINE (.nbib or .txt)', how: 'Save → Format: PubMed (MEDLINE).', gives: 'Author keywords, MeSH terms, affiliations. No citation counts or references.' },
  { source: 'Lens.org', format: 'CSV', how: 'Export → CSV with references.', gives: 'Keywords, MeSH or fields of study, references, affiliations, citations.' },
  { source: 'Dimensions', format: 'CSV', how: 'Export → Bibliographic mapping or full CSV.', gives: 'Fields of research, references (when exported), affiliations, citations. No author keywords.' },
  { source: 'OpenAlex', format: 'CSV or JSON', how: 'Use Export > CSV on openalex.org (labelled columns such as Title, Author, Year, Cites and Work ID, or the older API column names; a copy saved from a spreadsheet with semicolons also works), or save API results as JSON.', gives: 'Keywords, topics, referenced works (as OpenAlex ids), institutions, citations.' },
  { source: 'Other', format: 'BibTeX', how: 'Any BibTeX file, for example from Zotero or Google Scholar.', gives: 'Whatever fields the file holds; often no references or citation counts.' },
  { source: 'Web of Science', format: 'Excel (.xls)', how: 'Export › Excel.', gives: 'Author keywords, Keywords Plus, addresses, citations; cited references are often empty, so use plain text for co-citation.' },
  { source: 'Any of the above', format: 'Excel workbook (.xlsx)', how: 'A CSV export opened in Excel or Numbers and saved as .xlsx. The first sheet is read from its header row.', gives: 'The same fields as the CSV.' },
  { source: 'Other', format: 'CSV or tab-separated table', how: 'Any table with a title column and a year or author column, for example a Zotero CSV.', gives: 'The fields its columns hold, matched by name; the Upload card lists which column each field came from.' },
];

const EXTRA_ROWS = [
  { file: 'Policy uptake', where: 'Weighted impact analysis', layout: 'The template BiblioVALOR exports (the merged data with policy uptake columns such as policy_mentions, policy_documents and policy_bodies), filled in and saved as CSV. Any CSV with a bibliovalor_id, DOI or title column and a column of numbers also works, for example an Overton or Altmetric export.' },
  { file: 'Researcher-coded keywords', where: 'K2K, stage 2 (Enrichment)', layout: 'CSV with a document column (DOI, title or id), an optional coder column, and one column per code type; or long form: document, code type, value, coder.' },
  { file: 'Reference set', where: 'K2K, stage 4 (Selection)', layout: 'Any supported export from a broader or neighbouring field, to judge how specific each keyword is.' },
  { file: 'Saved project', where: 'Project', layout: 'The JSON file BiblioVALOR saves, with decisions and settings.' },
];

const DOC_TYPES = ['Article', 'Review', 'Proceedings Paper', 'Book Chapter', 'Book', 'Editorial', 'Letter', 'Note', 'Correction', 'Retracted'];

export function viewFormats() {
  return h('div', {},
    h('h2', {}, 'Supported documents'),
    card('Export files',
      h('p', {}, 'Upload one or more files; the format is recognised from the content. Files from different databases are merged and duplicates removed.'),
      table(FORMAT_ROWS, [{ key: 'source', label: 'Database' }, { key: 'format', label: 'Format' }, { key: 'how', label: 'How to export' }, { key: 'gives', label: 'What it provides' }], { limit: 0 }),
      h('p', { class: 'muted small' }, 'Co-citation, the historiograph and local citations need cited references. Thematic and keyword analyses need keywords. Country maps need affiliations.'),
    ),
    card('Other files',
      table(EXTRA_ROWS, [{ key: 'file', label: 'File' }, { key: 'where', label: 'Used in' }, { key: 'layout', label: 'Layout' }], { limit: 0 }),
    ),
    card('Document types',
      h('p', {}, 'Database document types are harmonised to: ', DOC_TYPES.join(', '), '. Retracted items and corrections are flagged on the Clean screen and can be screened out with a recorded reason.'),
    ),
  );
}

export const TEAM_PUBLICATIONS = [
  'Hoang, A. D. (2025). Evaluating bibliometrics reviews: A practical guide for peer review and critical reading. Evaluation Review, 49(6), 1074-1102. https://doi.org/10.1177/0193841X251336839',
  'Hoang, Q. A., & Hoang, A. D. (2026). Scoping Literature for Review: The Good, the Bad, and the Ugly Boolean Search Strategies. arXiv preprint arXiv:2612.12576. https://doi.org/10.48550/arXiv.2612.12576',
  'Pham, H. H., Luong, D-H., & Hoang, A. D. (2026). From keywords to knowledge: Developing a framework for strengthening and extending keyword analysis in bibliometric reviews.',
  'Anh-Duc Hoang. (2026). anhduchoang/BiblioVALOR: BiblioVALOR Software for Bibliometrics data cleaning, analysis, and interpretations (Version Bibliometrics) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25437071',
  'Hoang, A.-D., & Hoang, G. Q.-A. (2026). Data for the project "A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research" [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.25093069',
  'Hoang, A.-D. (2026). Research on Study of artificial intelligence (AI) and mathematical problem solving. [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.25433280',
];

function withLinks(text) {
  const parts = text.split(/(https:\/\/doi\.org\/\S+)/);
  return parts.map((t, i) => (i % 2 ? h('a', { href: t, target: '_blank', rel: 'noopener' }, t) : t));
}

export function viewPublications() {
  return h('div', {},
    h('h2', {}, "Team's publications"),
    card('',
      h('p', { class: 'muted' }, 'Publications and data by the BiblioVALOR team.'),
      h('ol', { class: 'publications' }, ...TEAM_PUBLICATIONS.map((t) => h('li', {}, ...withLinks(t)))),
    ),
  );
}
