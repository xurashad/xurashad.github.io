<#
.SYNOPSIS
  Isolated single-chapter compilation validator (parallel-safe).
  Compiles chapters/<part>/<slug>.tex inside build/ch_<slug>/ using a lightweight wrapper
  that loads the exact book preamble (minus biblatex/index overhead).
.EXAMPLE
  .\scripts\check_chapter.ps1 part1_math/lie_groups
#>
param(
    [Parameter(Mandatory=$true)][string]$ChapterPath
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$norm = $ChapterPath -replace '\\','/' -replace '^chapters/','' -replace '\.tex$',''
$FullTex = Join-Path $Root "chapters/$norm.tex"

if (-not (Test-Path $FullTex)) {
    Write-Error "Chapter file not found: $FullTex"
    exit 1
}

$Slug = [System.IO.Path]::GetFileNameWithoutExtension($FullTex)
$IsoDir = Join-Path $Root "build/ch_$Slug"
if (Test-Path $IsoDir) { Remove-Item -Recurse -Force $IsoDir }
New-Item -ItemType Directory -Path $IsoDir | Out-Null

# Build isolated driver in build/ch_<slug>/driver.tex using the exact book preamble
$DriverTex = @"
\documentclass[11pt,twoside,openright]{book}
\input{$($Root -replace '\\','/')/preamble/packages}
\input{$($Root -replace '\\','/')/preamble/colors}
\input{$($Root -replace '\\','/')/preamble/typography}
\input{$($Root -replace '\\','/')/preamble/macros}
\input{$($Root -replace '\\','/')/preamble/tikz_styles}
\input{$($Root -replace '\\','/')/preamble/headings}
\input{$($Root -replace '\\','/')/preamble/environments}
% Silence missing bib resource warning in isolated compile when biber is skipped
\begin{document}
\mainmatter
\input{$($FullTex -replace '\\','/')}
\end{document}
"@

$DriverPath = Join-Path $IsoDir "driver.tex"
Set-Content -Path $DriverPath -Value $DriverTex -Encoding UTF8

# Ensure TEXINPUTS finds current IsoDir first, then root/preamble/backmatter (avoiding stale build/ch_* aux files)
$env:TEXINPUTS = "$IsoDir;$Root;$Root/preamble;$Root/backmatter;$env:TEXINPUTS"

& pdflatex -interaction=nonstopmode -halt-on-error "-output-directory=$IsoDir" $DriverPath > (Join-Path $IsoDir "stdout.txt") 2>&1
$code = $LASTEXITCODE

$LogPath = Join-Path $IsoDir "driver.log"
if ($code -ne 0) {
    Write-Host "FAIL: $norm (pdflatex exit $code)" -ForegroundColor Red
    if (Test-Path $LogPath) {
        Select-String -Path $LogPath -Pattern '^! |Undefined control sequence|Emergency stop|Runaway argument|Missing ' -Context 0,3 |
            Select-Object -First 12 | ForEach-Object { Write-Host $_.ToString() }
    }
    exit $code
}

# Report any serious issues even on exit 0
$overfull = @()
if (Test-Path $LogPath) {
    $overfull = Select-String -Path $LogPath -Pattern 'Overfull \\hbox \(([2-9][0-9]|[1-9][0-9]{2})\.' | Select-Object -First 10
    $missing = Select-String -Path $LogPath -Pattern 'Missing character:|Undefined control sequence' | Select-Object -First 10
    if ($missing.Count -gt 0) {
        Write-Host "WARN: missing/undefined tokens in ${norm}:" -ForegroundColor Yellow
        $missing | ForEach-Object { Write-Host "  $($_.Line)" }
    }
    if ($overfull.Count -gt 0) {
        Write-Host "WARN: large overfull hbox (>20pt) in ${norm}:" -ForegroundColor Yellow
        $overfull | ForEach-Object { Write-Host "  $($_.Line)" }
    }
}

$lines = (Get-Content $FullTex).Count
Write-Host "OK: $norm ($lines lines)" -ForegroundColor Green
exit 0
