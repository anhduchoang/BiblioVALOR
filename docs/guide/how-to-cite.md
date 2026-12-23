# How to cite BiblioVALOR

If you use BiblioVALOR in your research, please cite the paper that describes it. The app's footer gives the short form:

> Please cite: A.-D. Hoang. (2026). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv:2612.34500.

In this guide, the software is cited as Hoang (2026a), the validation dataset as Hoang (2026b) and the paper as Hoang (2026c), so that the three works by the same author in the same year can be told apart.

## Suggested citation: the paper

The design and the validation layer of BiblioVALOR, and the weighted impact analysis, are described in:

Hoang, A.-D. (2026c). BiblioVALOR: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser. arXiv preprint arXiv:2612.34500. https://doi.org/10.48550/arXiv.2612.34500

BibTeX:

```bibtex
@misc{hoang_bibliovalor_arxiv_2026,
  author        = {Hoang, Anh-Duc},
  title         = "{BiblioVALOR}: Bibliometric Data Cleaning, Analysis, and Interpretation with Built-In Validation in the Web Browser",
  year          = {2026},
  eprint        = {2612.34500},
  archivePrefix = {arXiv},
  primaryClass  = {cs.DL},
  doi           = {10.48550/arXiv.2612.34500},
  url           = {https://arxiv.org/abs/2612.34500}
}
```

Cite the paper when you use or discuss BiblioVALOR or its methods (for example the validation checks or the weighted impact analysis), and the software record below when you report results made with a specific version. Citing both is best.

## The software

APA 7:

Anh-Duc Hoang. (2026a). anhduchoang/BiblioVALOR: BiblioVALOR Software for Bibliometrics data cleaning, analysis, and interpretations (Version Bibliometrics) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25437071

BibTeX:

```bibtex
@software{hoang_bibliovalor_2026,
  author  = {Hoang, Anh-Duc},
  title   = {anhduchoang/{BiblioVALOR}: {BiblioVALOR} Software for Bibliometrics data cleaning, analysis, and interpretations},
  year    = {2026},
  version = {Bibliometrics},
  publisher = {Zenodo},
  doi     = {10.5281/zenodo.25437071},
  url     = {https://github.com/anhduchoang/BiblioVALOR},
  license = {MIT}
}
```

The Zenodo record archives the release; its DOI is https://doi.org/10.5281/zenodo.25437071. When you report results, also give the app version you used (for example 0.2.1). The version is shown in the footer and on About › Information.

## Where BiblioVALOR lives

| Item | Address |
| --- | --- |
| Source code (GitHub repository) | https://github.com/anhduchoang/BiblioVALOR |
| Live site (GitHub Pages) | https://anhduchoang.github.io/BiblioVALOR/ |
| Archived release (Zenodo) | https://doi.org/10.5281/zenodo.25437071 |
| Paper (arXiv) | https://arxiv.org/abs/2612.34500 |
| This user guide | `docs/guide/` in the repository, and the Guide link in the app; https://anhduchoang.github.io/BiblioVALOR/#guide |

## Methods the app builds on

When you report a specific analysis, cite the method it uses as well. The main ones:

- bibliometrix and Biblioshiny, the basis of BiblioVALOR's design: Aria and Cuccurullo (2017).
- The VALOR framework and the reviewer questions on the Report screen: Hoang (2025).
- The K2K keyword framework: Pham, Luong and Hoang (under review).
- Leiden clustering: Traag, Waltman and van Eck (2019); VOSviewer clustering: Waltman, van Eck and Noyons (2010); association strength: van Eck and Waltman (2009).
- The thematic map: Callon, Courtial and Laville (1991); thematic evolution: Cobo et al. (2011).
- Co-citation: Small (1973); bibliographic coupling: Kessler (1963); historiograph: Garfield (2004).
- The weighted impact analysis follows the OECD and JRC Handbook on Constructing Composite Indicators (2008).
- PRISMA 2020: Page et al. (2021).
- The FILTER Framework, for scoping the literature and building the search: Hoang, Q. A., & Hoang, A. D. (2026). Scoping Literature for Review: The Good, the Bad, and the Ugly Boolean Search Strategies. arXiv preprint arXiv:2612.12576. https://doi.org/10.48550/arXiv.2612.12576
- The typology of epistemic change, for reading what a bibliometric trace measures: Hoang, A-D., & Hoang, G. Q-A. (Under review). What kind of change do we measure? A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research.

The methods section written on the [Report](report.md) screen cites the methods of the analyses you used, with full references. All references are listed on the [References](references.md) page.

## The open sample

If you use the open sample (for example in teaching or in a software paper), cite the data it comes from, OpenAlex and the work that defines the sample:

- Hoang, A.-D., & Hoang, G. Q.-A. (2026). Data for the project “A typology for the bibliometric tracing of epistemic change, illustrated with two episodes from educational research” (https://doi.org/10.5281/zenodo.25093069).

- Priem, J., Piwowar, H., & Orr, R. (2022). OpenAlex: A fully-open index of scholarly works, authors, venues, institutions, and concepts. arXiv:2205.01833.
- Pashler, H., McDaniel, M., Rohrer, D., & Bjork, R. (2008). Learning styles: Concepts and evidence. *Psychological Science in the Public Interest, 9*(3), 105–119. https://doi.org/10.1111/j.1539-6053.2009.01038.x

## The validation data

BiblioVALOR was compared with bibliometrix 5.6 and VOSviewer 1.6.22 on 781 Scopus and 417 Web of Science records on AI and mathematical problem solving. If you rerun or report that comparison, cite the data:

- Hoang, A.-D. (2026b). Research on Study of artificial intelligence (AI) and mathematical problem solving. [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.25433280

## Licence

BiblioVALOR is released under the MIT License. ⓒ 2026 Anh-Duc Hoang. You may use, copy, change and share it, including in other software, as long as the copyright and licence notice stay with it. The full text is in the `LICENSE` file.
