# .latexmkrc — Consistent latexmk / LaTeX Workshop settings for Foundations of Theoretical Physics
$pdf_mode = 1;
$pdflatex = 'pdflatex -interaction=nonstopmode -halt-on-error %O %S';
$bibtex_use = 2;
$biber = 'biber %O %B';
$makeindex = 'makeindex -q %O -o %D %S';
$out_dir = 'build';
$aux_dir = 'build';

# Ensure chapter subdirectories exist inside $aux_dir for \include{chapters/...}
foreach my $part (qw(
    part1_math
    part2_classical
    part3_relativity_gravity
    part4_quantum
    part5_thermal_condensed
    part6_qft
    part7_unification
)) {
    my $dir = "$aux_dir/chapters/$part";
    unless (-d $dir) {
        system("powershell", "-NoProfile", "-Command", "New-Item -ItemType Directory -Force -Path '$dir' | Out-Null");
    }
}
