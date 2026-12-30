#!/usr/bin/env python3
"""Automated QA audit for Foundations of Theoretical Physics (e:\\Apps\\theophys)."""
import re
import sys
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parent.parent

EXPECTED_CHAPTERS = [
    # Part I — Mathematical Physics
    "part1_math/introduction",
    "part1_math/calculus_trig_series",
    "part1_math/algebraic_structures",
    "part1_math/linear_algebra",
    "part1_math/vector_calculus",
    "part1_math/differential_equations",
    "part1_math/special_functions",
    "part1_math/lie_groups",
    "part1_math/lie_algebras",
    "part1_math/symmetric_spaces",
    "part1_math/topology_and_bundles",
    "part1_math/probability_theory",
    "part1_math/fractional_calculus",
    # Part II — Classical Mechanics, Continua, Waves, and Electrodynamics
    "part2_classical/classical_mechanics",
    "part2_classical/continuum_and_fluids",
    "part2_classical/classical_electromagnetism",
    "part2_classical/electromagnetic_circuits",
    "part2_classical/optics_and_waves",
    # Part III — Relativity, Gravitation, and Cosmology
    "part3_relativity_gravity/special_relativity",
    "part3_relativity_gravity/relativistic_electromagnetism",
    "part3_relativity_gravity/general_relativity",
    "part3_relativity_gravity/cosmology",
    # Part IV — Quantum Mechanics, Quantum Optics, and Quantum Information
    "part4_quantum/quantum_mechanics",
    "part4_quantum/atomic_optical_quantum",
    "part4_quantum/quantum_computing",
    "part4_quantum/relativistic_quantum_mechanics",
    # Part V — Thermodynamics, Statistical Physics, and Condensed Matter
    "part5_thermal_condensed/classical_thermodynamics",
    "part5_thermal_condensed/classical_statistical_mechanics",
    "part5_thermal_condensed/quantum_statistical_mechanics",
    "part5_thermal_condensed/quantum_thermodynamics",
    "part5_thermal_condensed/condensed_matter",
    # Part VI — Classical and Quantum Field Theory
    "part6_qft/classical_field_theory",
    "part6_qft/introductory_field_theory",
    "part6_qft/feynman_diagrams_and_loops",
    "part6_qft/quantum_electrodynamics",
    "part6_qft/quantum_chromodynamics",
    "part6_qft/eft_and_nonperturbative",
    "part6_qft/conformal_field_theory",
    "part6_qft/amplitudes_integrability_twistors",
    # Part VII — Nuclear, Particle Physics, Unification, and Quantum Gravity
    "part7_unification/nuclear_and_hadronic",
    "part7_unification/standard_model",
    "part7_unification/bsm_and_astroparticle",
    "part7_unification/supersymmetry",
    "part7_unification/string_theory",
    "part7_unification/quantum_gravity",
]

LABEL_RE = re.compile(r"\\label\{([^}]+)\}")
REF_RE   = re.compile(r"\\(?:c|C)?ref\{([^}]+)\}|\\eqref\{([^}]+)\}|\\pageref\{([^}]+)\}")
CITE_RE  = re.compile(r"\\(?:parencite|textcite|cite|autocite|footcite)\*?(?:\[[^\]]*\])*\{([^}]+)\}")
BIB_KEY_RE = re.compile(r"@\w+\{\s*([^,\s]+)\s*,")
STUB_RE  = re.compile(r"PLACEHOLDER_STUB|Stub chapter pending")
EX_RE    = re.compile(r"\\begin\{exercises\}")
EPI_RE   = re.compile(r"\\epigraph\s*\{")

def strip_comments(text: str) -> str:
    lines = []
    for line in text.splitlines():
        out = []
        i = 0
        while i < len(line):
            if line[i] == "%" and (i == 0 or line[i - 1] != "\\"):
                break
            out.append(line[i])
            i += 1
        lines.append("".join(out))
    return "\n".join(lines)

def main() -> int:
    errors = []
    warnings = []

    # 1. Load bibliography keys
    bib_path = ROOT / "backmatter" / "references.bib"
    bib_keys = set()
    if bib_path.exists():
        bib_keys = set(BIB_KEY_RE.findall(bib_path.read_text(encoding="utf-8", errors="replace")))
    else:
        errors.append("Missing backmatter/references.bib")

    # 2. Check all expected chapter files
    total_lines = 0
    for ch in EXPECTED_CHAPTERS:
        p = ROOT / "chapters" / f"{ch}.tex"
        if not p.exists():
            errors.append(f"MISSING chapter file: {ch}")
            continue
        raw = p.read_text(encoding="utf-8", errors="replace")
        nlines = len(raw.splitlines())
        total_lines += nlines
        if STUB_RE.search(raw):
            errors.append(f"STUB marker remaining in {ch}")
        if EX_RE.search(raw):
            errors.append(f"EXERCISES block remaining in {ch} (user requested no problems/solutions)")
        if EPI_RE.search(raw):
            errors.append(f"EPIGRAPH remaining in {ch} (user requested removing chapter quotations)")
        if nlines < 250:
            warnings.append(f"SHORT chapter ({nlines} lines < 250): {ch}")

    # 3. Scan all .tex files for labels, refs, cites
    label_locs = defaultdict(list)
    refs_used = []
    cites_used = []

    scan_files = list((ROOT / "chapters").rglob("*.tex")) + \
                 list((ROOT / "frontmatter").rglob("*.tex")) + \
                 list((ROOT / "backmatter").rglob("*.tex")) + \
                 [ROOT / "main.tex"]

    for f in scan_files:
        if not f.exists():
            continue
        rel = f.relative_to(ROOT).as_posix()
        txt = strip_comments(f.read_text(encoding="utf-8", errors="replace"))
        for m in LABEL_RE.finditer(txt):
            label_locs[m.group(1).strip()].append(rel)
        for m in REF_RE.finditer(txt):
            grp = m.group(1) or m.group(2) or m.group(3)
            for key in grp.split(","):
                k = key.strip()
                if k:
                    refs_used.append((k, rel))
        for m in CITE_RE.finditer(txt):
            for key in m.group(1).split(","):
                k = key.strip()
                if k:
                    cites_used.append((k, rel))

    # Duplicate labels
    for lbl, locs in sorted(label_locs.items()):
        if len(locs) > 1:
            errors.append(f"DUPLICATE label '{lbl}' in: {', '.join(locs)}")

    # Undefined refs
    all_labels = set(label_locs.keys())
    for key, rel in refs_used:
        if key not in all_labels:
            errors.append(f"BROKEN ref '{key}' in {rel}")

    # Undefined cites
    for key, rel in cites_used:
        if key not in bib_keys:
            errors.append(f"UNKNOWN cite '{key}' in {rel}")

    print(f"Chapters: {len(EXPECTED_CHAPTERS)} | Total chapter lines: {total_lines}")
    print(f"Bib keys: {len(bib_keys)} | Labels: {len(all_labels)} | Refs: {len(refs_used)} | Cites: {len(cites_used)}")
    print(f"Errors: {len(errors)} | Warnings: {len(warnings)}")
    for e in errors[:50]:
        print(f"  [ERROR] {e}")
    for w in warnings[:30]:
        print(f"  [WARN]  {w}")
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(main())
