# Foundations of Theoretical Physics

**Author:** Rashad Hamidi — [https://xurashad.github.io/](https://xurashad.github.io/)

A modular, publication-grade LaTeX treatise spanning 7 parts and 45 chapters—from mathematical
physics and classical mechanics/circuits/waves/electrodynamics to relativity and cosmology, quantum theory,
atomic/quantum optics and quantum information, thermodynamics/statistical physics/condensed matter,
classical and quantum field theory (including a dedicated chapter on Feynman diagrams and
perturbative loop techniques), nuclear/hadronic physics, and unification/quantum gravity.

## Directory Layout

```
.
├── main.tex                          # Master driver (\include order for all 7 parts / 45 chapters)
├── build.ps1                         # Full & single-chapter Windows PowerShell build tool
├── preamble/
│   ├── packages.tex                  # Conflict-free package imports (no physics.sty/amssymb.sty)
│   ├── colors.tex                    # Academic color palette
│   ├── typography.tex                # Fonts (newpx + lato), microtype, TOC, captions, hyperref
│   ├── macros.tex                    # Unified physics & math notation macros
│   ├── tikz_styles.tex               # Pure-TikZ Feynman, circuit, spacetime, and plot styles
│   ├── headings.tex                  # Custom TikZ Part pages (\bookpart) & chapter headers
│   └── environments.tex              # Styled theorem/definition/example/physlaw/summarybox
├── frontmatter/                      # Cover, colophon, preface (+ roadmap), notation tables
├── chapters/                         # 45 standalone \include chapter files grouped by part
│   ├── part1_math/                   # 13 chapters (incl. trig/calculus/series & topology/bundles)
│   ├── part2_classical/              # 5 chapters (mechanics, continua/fluids/plasmas, EM, circuits, optics & waves)
│   ├── part3_relativity_gravity/     # 4 chapters (SR, relativistic EM, GR, cosmology)
│   ├── part4_quantum/                # 4 chapters (QM, AMO & quantum optics, QC, relativistic QM)
│   ├── part5_thermal_condensed/      # 5 chapters (classical/quantum thermo & stat mech, condensed matter)
│   ├── part6_qft/                    # 8 chapters (Classical FT, Intro QFT, Feynman diagrams & loops, QED, QCD, EFT, CFT, Amplitudes)
│   └── part7_unification/            # 6 chapters (nuclear & hadronic, SM, BSM & astroparticle, SUSY, string theory, QG)
├── backmatter/                       # Appendices (constants, identities) & BibLaTeX references.bib
└── scripts/
    ├── check_chapter.ps1             # Isolated single-chapter compiler (build/ch_<slug>/)
    └── check_book.py                 # Automated QA (labels, refs, cites, line counts)
```

## Building

```powershell
# Full build (pdflatex -> biber -> pdflatex -> makeindex -> pdflatex)
.\build.ps1

# Compile a single chapter quickly while editing (does not modify main.tex)
.\build.ps1 -Only lie_groups

# Fast single-pass draft build
.\build.ps1 -Draft

# Isolated chapter syntax/TikZ check
.\scripts\check_chapter.ps1 part1_math/lie_groups

# Automated label/reference/citation audit
python scripts/check_book.py

# Clean build artifacts
.\build.ps1 -Clean
```

## Conventions & Editing Rules

- **Metric & signs:** Mostly-plus Minkowski metric `diag(-,+,+,+)`; Clifford algebra
  `{gamma^mu, gamma^nu} = -2 eta^{mu nu}`; `D_mu = d_mu - i q A_mu`; `R^rho_{sigma mu nu} = d_mu Gamma^rho_{nu sigma} - ...`.
- **Units:** SI in Part II (Chs. 14–18) and Chs. 27–28 of Part V; explicit `hbar, k_B` in Chs. 23–25 of Part IV
  and Chs. 29–31 of Part V; natural Heaviside–Lorentz units `hbar = c = k_B = eps_0 = 1` in
  Part III (Chs. 19–22), Ch. 26 of Part IV, and Parts VI–VII (Chs. 32–45).
- **Labels:** Always prefix internal labels with the chapter filename stem (`<slug>`):
  `ch:<slug>`, `sec:<slug>:...`, `eq:<slug>:...`, `thm:<slug>:...`, `fig:<slug>:...`.
- **Boxes:** Use `theorem`, `proposition`, `lemma`, `corollary`, `definition`, `example`, `remark`,
  `physlaw[Title]`, `technique[Title]`, `specialcase[Title]`, and `summarybox[Title]`.
  (No problem/exercise blocks—concise reference style focused on concepts, special cases, and techniques.)
- **Reordering chapters:** Move the corresponding `\include{...}` line in `main.tex`. Every chapter
  is self-contained and uses `\cref{ch:<slug>}` for cross-references.
