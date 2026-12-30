export interface BookTocEntry {
  id: string;
  label: string;
  shortLabel?: string;
  title: string;
  pdfPage: number;
  kind: "frontmatter" | "part" | "chapter" | "backmatter";
  texFile?: string;
}

export interface BookTocSection {
  id: string;
  label: string;
  title: string;
  pdfPage: number;
  kind: "frontmatter" | "part" | "backmatter";
  entries: BookTocEntry[];
}

export const BOOK_META = {
  title: "Foundations of Theoretical Physics",
  subtitle:
    "From Mathematical Structures, Classical Mechanics, and Statistical Thermodynamics to Quantum Theory, Relativity, Field Theory, and Quantum Gravity",
  author: "Rashad Hamidi",
  pageCount: 658,
  frontmatterPages: 18,
  partsCount: 7,
  chaptersCount: 45,
  pdfUrl: "/documents/theoretical_physics.pdf",
  darkPdfUrl: "/documents/theoretical_physics_dark.pdf",
  downloadFilename: "Foundations_of_Theoretical_Physics_Light_Rashad_Hamidi.pdf",
  darkDownloadFilename: "Foundations_of_Theoretical_Physics_Dark_Rashad_Hamidi.pdf",
  fileSizeLabel: "8.0 MB",
  darkFileSizeLabel: "8.0 MB",
  coverImage: "/images/projects_backgrounds/theoretical-physics-book-cover.jpg",
  darkCoverImage: "/images/projects_backgrounds/theoretical-physics-book-cover-dark.jpg",
  sourceDir: "src/app/books/foundations-of-theoretical-physics/_latex/",
  lastUpdatedIso: "2026-12-30",
  lastUpdatedLabel: "December 30, 2026",
  canonicalBookUrl: "https://xurashad.github.io/books/foundations-of-theoretical-physics",
  bibtexKey: "hamidi2026foundations",
  bibtexFilename: "foundations_of_theoretical_physics.bib",
} as const;

export function getBookBibtex(): string {
  return [
    `@book{${BOOK_META.bibtexKey},`,
    `  author       = {Hamidi, Rashad},`,
    `  title        = {${BOOK_META.title}},`,
    `  year         = {2026},`,
    `  month        = dec,`,
    `  edition      = {Celestial Edition (Light \\& Dark Modes)},`,
    `  pages        = {${BOOK_META.pageCount}},`,
    `  url          = {${BOOK_META.canonicalBookUrl}},`,
    `  urldate      = {${BOOK_META.lastUpdatedIso}},`,
    `  note         = {Last updated: ${BOOK_META.lastUpdatedLabel}. Online treatise (7 parts, 45 chapters) at \\url{${BOOK_META.canonicalBookUrl}}}`,
    `}`,
  ].join("\n");
}

const ROMAN_NUMERALS: Array<[number, string]> = [
  [10, "x"],
  [9, "ix"],
  [5, "v"],
  [4, "iv"],
  [1, "i"],
];

function toRoman(num: number): string {
  let n = num;
  let out = "";
  for (const [val, sym] of ROMAN_NUMERALS) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function formatBookPageLabel(pdfPage: number): string {
  const p = Math.max(1, Math.min(BOOK_META.pageCount, Math.round(pdfPage)));
  if (p <= BOOK_META.frontmatterPages) {
    return toRoman(p);
  }
  return String(p - BOOK_META.frontmatterPages);
}

export const BOOK_TOC_SECTIONS: BookTocSection[] = [
  {
    id: "frontmatter",
    label: "FM",
    title: "Frontmatter",
    pdfPage: 1,
    kind: "frontmatter",
    entries: [
      { id: "cover", label: "i", title: "Title Page & Colophon", pdfPage: 1, kind: "frontmatter", texFile: "frontmatter/titlepage.tex" },
      { id: "preface", label: "iii", title: "Preface & Roadmap", pdfPage: 3, kind: "frontmatter", texFile: "frontmatter/preface.tex" },
      { id: "notation", label: "vii", title: "Conventions and Notation", pdfPage: 7, kind: "frontmatter", texFile: "frontmatter/notation.tex" },
      { id: "brief-toc", label: "ix", title: "Contents in Brief", pdfPage: 9, kind: "frontmatter" },
      { id: "toc", label: "xi", title: "Table of Contents", pdfPage: 11, kind: "frontmatter" },
    ],
  },
  {
    id: "part-1",
    label: "Part I",
    title: "Mathematical Physics",
    pdfPage: 19,
    kind: "part",
    entries: [
      { id: "ch-1", label: "1", title: "Introduction to Mathematical Physics", pdfPage: 21, kind: "chapter", texFile: "chapters/part1_math/introduction.tex" },
      { id: "ch-2", label: "2", title: "Trigonometry, Calculus, and Series Expansions", pdfPage: 33, kind: "chapter", texFile: "chapters/part1_math/calculus_trig_series.tex" },
      { id: "ch-3", label: "3", title: "Algebraic Structures", pdfPage: 43, kind: "chapter", texFile: "chapters/part1_math/algebraic_structures.tex" },
      { id: "ch-4", label: "4", title: "Linear Algebra and Spectral Theory", pdfPage: 55, kind: "chapter", texFile: "chapters/part1_math/linear_algebra.tex" },
      { id: "ch-5", label: "5", title: "Vector Calculus and Differential Forms", pdfPage: 67, kind: "chapter", texFile: "chapters/part1_math/vector_calculus.tex" },
      { id: "ch-6", label: "6", title: "Differential Equations and Green's Functions", pdfPage: 79, kind: "chapter", texFile: "chapters/part1_math/differential_equations.tex" },
      { id: "ch-7", label: "7", title: "Special Functions", pdfPage: 91, kind: "chapter", texFile: "chapters/part1_math/special_functions.tex" },
      { id: "ch-8", label: "8", title: "Lie Groups", pdfPage: 103, kind: "chapter", texFile: "chapters/part1_math/lie_groups.tex" },
      { id: "ch-9", label: "9", title: "Lie Algebras and Representation Theory", pdfPage: 117, kind: "chapter", texFile: "chapters/part1_math/lie_algebras.tex" },
      { id: "ch-10", label: "10", title: "Symmetric Spaces", pdfPage: 135, kind: "chapter", texFile: "chapters/part1_math/symmetric_spaces.tex" },
      { id: "ch-11", label: "11", title: "Topology, Fiber Bundles, and Index Theorems", pdfPage: 145, kind: "chapter", texFile: "chapters/part1_math/topology_and_bundles.tex" },
      { id: "ch-12", label: "12", title: "Probability Theory and Stochastic Processes", pdfPage: 157, kind: "chapter", texFile: "chapters/part1_math/probability_theory.tex" },
      { id: "ch-13", label: "13", title: "Fractional Calculus", pdfPage: 173, kind: "chapter", texFile: "chapters/part1_math/fractional_calculus.tex" },
    ],
  },
  {
    id: "part-2",
    label: "Part II",
    title: "Classical Mechanics, Continua, Waves, and Electrodynamics",
    pdfPage: 185,
    kind: "part",
    entries: [
      { id: "ch-14", label: "14", title: "Classical Mechanics", pdfPage: 187, kind: "chapter", texFile: "chapters/part2_classical/classical_mechanics.tex" },
      { id: "ch-15", label: "15", title: "Continuum Mechanics, Fluids, and Nonlinear Dynamics", pdfPage: 201, kind: "chapter", texFile: "chapters/part2_classical/continuum_and_fluids.tex" },
      { id: "ch-16", label: "16", title: "Classical Electromagnetism", pdfPage: 213, kind: "chapter", texFile: "chapters/part2_classical/classical_electromagnetism.tex" },
      { id: "ch-17", label: "17", title: "Electromagnetic Circuits, Induction, and Transmission Lines", pdfPage: 225, kind: "chapter", texFile: "chapters/part2_classical/electromagnetic_circuits.tex" },
      { id: "ch-18", label: "18", title: "Wave Physics, Geometric and Physical Optics", pdfPage: 241, kind: "chapter", texFile: "chapters/part2_classical/optics_and_waves.tex" },
    ],
  },
  {
    id: "part-3",
    label: "Part III",
    title: "Relativity, Gravitation, and Cosmology",
    pdfPage: 257,
    kind: "part",
    entries: [
      { id: "ch-19", label: "19", title: "Special Relativity", pdfPage: 259, kind: "chapter", texFile: "chapters/part3_relativity_gravity/special_relativity.tex" },
      { id: "ch-20", label: "20", title: "Relativistic Electromagnetism", pdfPage: 271, kind: "chapter", texFile: "chapters/part3_relativity_gravity/relativistic_electromagnetism.tex" },
      { id: "ch-21", label: "21", title: "General Relativity", pdfPage: 283, kind: "chapter", texFile: "chapters/part3_relativity_gravity/general_relativity.tex" },
      { id: "ch-22", label: "22", title: "Cosmology", pdfPage: 297, kind: "chapter", texFile: "chapters/part3_relativity_gravity/cosmology.tex" },
    ],
  },
  {
    id: "part-4",
    label: "Part IV",
    title: "Quantum Mechanics, Quantum Optics, and Quantum Information",
    pdfPage: 311,
    kind: "part",
    entries: [
      { id: "ch-23", label: "23", title: "Quantum Mechanics", pdfPage: 313, kind: "chapter", texFile: "chapters/part4_quantum/quantum_mechanics.tex" },
      { id: "ch-24", label: "24", title: "Atomic, Molecular, and Quantum Optics", pdfPage: 327, kind: "chapter", texFile: "chapters/part4_quantum/atomic_optical_quantum.tex" },
      { id: "ch-25", label: "25", title: "Quantum Computing and Information", pdfPage: 341, kind: "chapter", texFile: "chapters/part4_quantum/quantum_computing.tex" },
      { id: "ch-26", label: "26", title: "Relativistic Quantum Mechanics", pdfPage: 355, kind: "chapter", texFile: "chapters/part4_quantum/relativistic_quantum_mechanics.tex" },
    ],
  },
  {
    id: "part-5",
    label: "Part V",
    title: "Thermodynamics, Statistical Physics, and Condensed Matter",
    pdfPage: 365,
    kind: "part",
    entries: [
      { id: "ch-27", label: "27", title: "Classical Thermodynamics", pdfPage: 367, kind: "chapter", texFile: "chapters/part5_thermal_condensed/classical_thermodynamics.tex" },
      { id: "ch-28", label: "28", title: "Classical Statistical Mechanics", pdfPage: 381, kind: "chapter", texFile: "chapters/part5_thermal_condensed/classical_statistical_mechanics.tex" },
      { id: "ch-29", label: "29", title: "Quantum Statistical Mechanics", pdfPage: 395, kind: "chapter", texFile: "chapters/part5_thermal_condensed/quantum_statistical_mechanics.tex" },
      { id: "ch-30", label: "30", title: "Quantum Thermodynamics", pdfPage: 409, kind: "chapter", texFile: "chapters/part5_thermal_condensed/quantum_thermodynamics.tex" },
      { id: "ch-31", label: "31", title: "Condensed Matter and Topological Phases", pdfPage: 423, kind: "chapter", texFile: "chapters/part5_thermal_condensed/condensed_matter.tex" },
    ],
  },
  {
    id: "part-6",
    label: "Part VI",
    title: "Classical and Quantum Field Theory",
    pdfPage: 437,
    kind: "part",
    entries: [
      { id: "ch-32", label: "32", title: "Classical Field Theory", pdfPage: 439, kind: "chapter", texFile: "chapters/part6_qft/classical_field_theory.tex" },
      { id: "ch-33", label: "33", title: "Introductory Quantum Field Theory", pdfPage: 451, kind: "chapter", texFile: "chapters/part6_qft/introductory_field_theory.tex" },
      { id: "ch-34", label: "34", title: "Feynman Diagrams and Perturbative Loop Techniques", pdfPage: 465, kind: "chapter", texFile: "chapters/part6_qft/feynman_diagrams_and_loops.tex" },
      { id: "ch-35", label: "35", title: "Quantum Electrodynamics", pdfPage: 477, kind: "chapter", texFile: "chapters/part6_qft/quantum_electrodynamics.tex" },
      { id: "ch-36", label: "36", title: "Quantum Chromodynamics", pdfPage: 491, kind: "chapter", texFile: "chapters/part6_qft/quantum_chromodynamics.tex" },
      { id: "ch-37", label: "37", title: "Effective Field Theory, Anomalies, and Non-Perturbative QFT", pdfPage: 505, kind: "chapter", texFile: "chapters/part6_qft/eft_and_nonperturbative.tex" },
      { id: "ch-38", label: "38", title: "Conformal Field Theory", pdfPage: 519, kind: "chapter", texFile: "chapters/part6_qft/conformal_field_theory.tex" },
      { id: "ch-39", label: "39", title: "On-Shell Amplitudes, Integrability, and Twistor Theory", pdfPage: 533, kind: "chapter", texFile: "chapters/part6_qft/amplitudes_integrability_twistors.tex" },
    ],
  },
  {
    id: "part-7",
    label: "Part VII",
    title: "Nuclear, Particle Physics, Unification, and Quantum Gravity",
    pdfPage: 547,
    kind: "part",
    entries: [
      { id: "ch-40", label: "40", title: "Nuclear and Hadronic Physics", pdfPage: 549, kind: "chapter", texFile: "chapters/part7_unification/nuclear_and_hadronic.tex" },
      { id: "ch-41", label: "41", title: "The Standard Model", pdfPage: 563, kind: "chapter", texFile: "chapters/part7_unification/standard_model.tex" },
      { id: "ch-42", label: "42", title: "Beyond the Standard Model and Astroparticle Physics", pdfPage: 575, kind: "chapter", texFile: "chapters/part7_unification/bsm_and_astroparticle.tex" },
      { id: "ch-43", label: "43", title: "Supersymmetry and Supergravity", pdfPage: 589, kind: "chapter", texFile: "chapters/part7_unification/supersymmetry.tex" },
      { id: "ch-44", label: "44", title: "String Theory and M-Theory", pdfPage: 601, kind: "chapter", texFile: "chapters/part7_unification/string_theory.tex" },
      { id: "ch-45", label: "45", title: "Quantum Gravity", pdfPage: 613, kind: "chapter", texFile: "chapters/part7_unification/quantum_gravity.tex" },
    ],
  },
  {
    id: "backmatter",
    label: "BM",
    title: "Appendices & Backmatter",
    pdfPage: 627,
    kind: "backmatter",
    entries: [
      { id: "app-a", label: "A", title: "Physical Constants and Unit Systems", pdfPage: 627, kind: "backmatter", texFile: "backmatter/appendix_constants.tex" },
      { id: "app-b", label: "B", title: "Compendium of Mathematical Identities", pdfPage: 629, kind: "backmatter", texFile: "backmatter/appendix_identities.tex" },
      { id: "bib", label: "Ref", title: "Bibliography", pdfPage: 631, kind: "backmatter", texFile: "backmatter/references.bib" },
      { id: "idx", label: "Idx", title: "Subject Index", pdfPage: 643, kind: "backmatter" },
      { id: "backcover", label: "BC", title: "Back Cover", pdfPage: 658, kind: "backmatter", texFile: "backmatter/backcover.tex" },
    ],
  },
];

export const BOOK_PARTS = BOOK_TOC_SECTIONS.filter((s) => s.kind === "part");

export const BOOK_TOC_FLAT: BookTocEntry[] = BOOK_TOC_SECTIONS.flatMap((section) => [
  ...(section.kind === "part"
    ? [
        {
          id: section.id,
          label: section.label,
          title: section.title,
          pdfPage: section.pdfPage,
          kind: "part" as const,
        },
      ]
    : []),
  ...section.entries,
]);

export function findActiveChapter(pdfPage: number): BookTocEntry {
  const clamped = Math.max(1, Math.min(BOOK_META.pageCount, pdfPage));
  let current = BOOK_TOC_FLAT[0];
  for (const entry of BOOK_TOC_FLAT) {
    if (entry.pdfPage <= clamped) {
      current = entry;
    } else {
      break;
    }
  }
  return current;
}
