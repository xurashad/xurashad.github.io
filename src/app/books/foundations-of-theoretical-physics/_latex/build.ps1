<#
.SYNOPSIS
  Build script for "Foundations of Theoretical Physics" (MiKTeX / pdflatex).
.PARAMETER Only
  Compile only a single chapter (e.g. -Only lie_groups or -Only part1_math/lie_groups).
  Uses a temporary local_includeonly.tex hook so main.tex is never modified.
.PARAMETER Dark
  Compile the Dark Celestial Edition (main_dark.tex -> theoretical_physics_dark.pdf).
.PARAMETER All
  Compile BOTH Light and Dark Celestial Editions and sync both to public/books/.
.PARAMETER Draft
  Fast single-pass pdflatex build without biber/makeindex.
.PARAMETER Clean
  Remove build/ and build_dark/ directories and temporary files.
#>
param(
    [string]$Only = "",
    [switch]$Dark,
    [switch]$All,
    [switch]$Draft,
    [switch]$Clean
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$HookFile = Join-Path $Root "local_includeonly.tex"

function Test-ActiveEditorBuild {
    $busy = Test-Path (Join-Path $Root "main.synctex(busy)")
    $procs = Get-Process pdflatex,latexmk -ErrorAction SilentlyContinue
    return ($busy -and $null -ne $procs)
}

if ($Clean) {
    if (Test-ActiveEditorBuild) {
        Write-Host "ERROR: Another pdflatex/latexmk build is currently active in $Root." -ForegroundColor Red
        exit 1
    }
    foreach ($d in @("build", "build_dark")) {
        $p = Join-Path $Root $d
        if (Test-Path $p) { Remove-Item -Recurse -Force $p }
    }
    if (Test-Path $HookFile) { Remove-Item -Force $HookFile }
    $strayRoot = @(
        "main.aux","main.log","main.toc","main.bbl","main.blg","main.bcf",
        "main.idx","main.ind","main.ilg","main.fls","main.fdb_latexmk",
        "main.run.xml","main.synctex.gz","main.out","main.lof","main.lot",
        "main_dark.aux","main_dark.log","main_dark.toc","main_dark.bbl","main_dark.blg","main_dark.bcf",
        "main_dark.idx","main_dark.ind","main_dark.ilg","main_dark.fls","main_dark.fdb_latexmk",
        "main_dark.run.xml","main_dark.synctex.gz","main_dark.out","main_dark.lof","main_dark.lot"
    )
    foreach ($f in $strayRoot) {
        $p = Join-Path $Root $f
        if (Test-Path $p) { Remove-Item -Force $p }
    }
    Get-ChildItem -Path (Join-Path $Root "chapters") -Recurse -Filter "*.aux" -ErrorAction SilentlyContinue |
        Remove-Item -Force -ErrorAction SilentlyContinue
    Write-Host "Cleaned build and build_dark artifacts." -ForegroundColor Green
    exit 0
}

if (Test-ActiveEditorBuild) {
    Write-Host "ERROR: Another pdflatex/latexmk build is actively running in $Root." -ForegroundColor Red
    exit 1
}

function Invoke-EditionBuild([bool]$IsDark) {
    $TexFile  = if ($IsDark) { "main_dark.tex" } else { "main.tex" }
    $JobBase  = if ($IsDark) { "main_dark" } else { "main" }
    $BuildDir = Join-Path $Root $(if ($IsDark) { "build_dark" } else { "build" })
    $PdfName  = if ($IsDark) { "theoretical_physics_dark.pdf" } else { "theoretical_physics.pdf" }
    $OutPdf   = Join-Path $Root $PdfName
    $Label    = if ($IsDark) { "DARK CELESTIAL" } else { "LIGHT CELESTIAL" }

    Write-Host "`n==================== $Label EDITION ($TexFile) ====================" -ForegroundColor Magenta

    if (-not (Test-Path $BuildDir)) { New-Item -ItemType Directory -Path $BuildDir | Out-Null }

    # Ensure chapter subdirectories exist inside build dir
    Get-ChildItem -Path (Join-Path $Root "chapters") -Directory -Recurse | ForEach-Object {
        $rel = $_.FullName.Substring($Root.Length + 1)
        $targetDir = Join-Path $BuildDir $rel
        if (-not (Test-Path $targetDir)) { New-Item -ItemType Directory -Path $targetDir -Force | Out-Null }
    }

    # Remove any truncated/brace-unbalanced .aux files before pass 1
    Get-ChildItem -Path $BuildDir -Recurse -Filter "*.aux" -ErrorAction SilentlyContinue | ForEach-Object {
        $txt = Get-Content -Path $_.FullName -Raw -ErrorAction SilentlyContinue
        if ($null -ne $txt) {
            $opens  = ([regex]::Matches($txt, '\{')).Count
            $closes = ([regex]::Matches($txt, '\}')).Count
            if ($opens -ne $closes -or ($txt.Trim().Length -gt 0 -and -not $txt.Trim().EndsWith('}'))) {
                Write-Host "Removing truncated aux file: $($_.FullName)" -ForegroundColor Yellow
                Remove-Item -Force $_.FullName
            }
        }
    }

    $env:TEXINPUTS = "$BuildDir;$Root;$env:TEXINPUTS"

    function Run-Step([string]$Exe, [string[]]$CmdArgs, [string]$StepLabel) {
        Write-Host "==> $StepLabel" -ForegroundColor Yellow
        $output = & $Exe @CmdArgs 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Host "FAILED: $StepLabel (exit $LASTEXITCODE)" -ForegroundColor Red
            if ($Exe -eq "pdflatex") {
                $log = Join-Path $BuildDir "$JobBase.log"
                if (Test-Path $log) {
                    Select-String -Path $log -Pattern '^! |Undefined control sequence|Emergency stop|Fatal error' -Context 0,3 |
                        Select-Object -First 15 | ForEach-Object { Write-Host $_.ToString() -ForegroundColor Red }
                }
            } elseif ($Exe -eq "biber") {
                $blg = Join-Path $BuildDir "$JobBase.blg"
                if (Test-Path $blg) {
                    Select-String -Path $blg -Pattern 'ERROR|WARN' | Select-Object -First 15 |
                        ForEach-Object { Write-Host $_.Line -ForegroundColor Red }
                }
            }
            if ($output) {
                ($output | Select-Object -Last 20) | ForEach-Object { Write-Host $_ -ForegroundColor DarkRed }
            }
            exit $LASTEXITCODE
        }
    }

    $PdfArgs = @(
        "-interaction=nonstopmode",
        "-halt-on-error",
        "-output-directory=$BuildDir",
        $TexFile
    )

    Run-Step "pdflatex" $PdfArgs "pdflatex (pass 1) [$JobBase]"
    if (-not $Draft) {
        $env:TEXMFOUTPUT = $BuildDir
        Run-Step "biber" @("--input-directory=$BuildDir", "--output-directory=$BuildDir", $JobBase) "biber [$JobBase]"
        Run-Step "pdflatex" $PdfArgs "pdflatex (pass 2) [$JobBase]"
        if (Test-Path (Join-Path $BuildDir "$JobBase.idx")) {
            Run-Step "makeindex" @("-q", (Join-Path $BuildDir "$JobBase.idx"), "-o", (Join-Path $BuildDir "$JobBase.ind")) "makeindex [$JobBase]"
        }
        Run-Step "pdflatex" $PdfArgs "pdflatex (pass 3) [$JobBase]"
    }

    $BuiltPdf = Join-Path $BuildDir "$JobBase.pdf"
    if ($Only -eq "") {
        try {
            Copy-Item -Force $BuiltPdf $OutPdf
            Write-Host "SUCCESS -> $OutPdf" -ForegroundColor Green
        } catch {
            Write-Host "WARN: Could not overwrite $OutPdf (file may be open)." -ForegroundColor Yellow
            Write-Host $_.Exception.Message -ForegroundColor DarkYellow
        }
        $SitePublicDir = Resolve-Path (Join-Path $Root "..\..\..\..\..\public") -ErrorAction SilentlyContinue
        if ($SitePublicDir) {
            $SiteBooksDir = Join-Path $SitePublicDir.Path "books"
            if (-not (Test-Path $SiteBooksDir)) { New-Item -ItemType Directory -Path $SiteBooksDir -Force | Out-Null }
            $SitePdf = Join-Path $SiteBooksDir $PdfName
            try {
                Copy-Item -Force $BuiltPdf $SitePdf
                Write-Host "Synced website PDF -> $SitePdf" -ForegroundColor Green
            } catch {
                Write-Host "WARN: Could not sync website PDF to $SitePdf" -ForegroundColor Yellow
                Write-Host $_.Exception.Message -ForegroundColor DarkYellow
            }
        }
    } else {
        Write-Host "SUCCESS (partial) -> $BuiltPdf" -ForegroundColor Green
    }

    $LogPath = Join-Path $BuildDir "$JobBase.log"
    if (Test-Path $LogPath) {
        $undefRef  = (Select-String -Path $LogPath -Pattern "undefined references|Reference .* undefined" -AllMatches).Count
        $undefCite = (Select-String -Path $LogPath -Pattern "undefined citations|Citation .* undefined" -AllMatches).Count
        $multLbl   = (Select-String -Path $LogPath -Pattern "multiply defined" -AllMatches).Count
        $overfull  = (Select-String -Path $LogPath -Pattern "Overfull \\hbox" -AllMatches).Count
        Write-Host ("Log summary [$JobBase]: undefRef={0} undefCite={1} multLabel={2} overfullHbox={3}" -f $undefRef,$undefCite,$multLbl,$overfull) -ForegroundColor Cyan
    }
}

# Resolve -Only target if supplied
if ($Only -ne "") {
    $norm = $Only -replace '\\','/' -replace '\.tex$',''
    if ($norm -notmatch '^chapters/') {
        $matches = Get-ChildItem -Path (Join-Path $Root "chapters") -Recurse -Filter "*.tex" |
            Where-Object {
                $rel = ($_.FullName.Substring($Root.Length + 1) -replace '\\','/' -replace '\.tex$','')
                $rel -eq "chapters/$norm" -or $_.BaseName -eq $norm
            }
        if ($matches.Count -eq 0) {
            throw "Chapter not found for -Only '$Only'."
        }
        $norm = ($matches[0].FullName.Substring($Root.Length + 1) -replace '\\','/' -replace '\.tex$','')
    }
    Set-Content -Path $HookFile -Value "\includeonly{$norm}" -Encoding UTF8
    Write-Host "Building single chapter: $norm" -ForegroundColor Cyan
} elseif (Test-Path $HookFile) {
    Remove-Item -Force $HookFile
}

try {
    if ($All) {
        Invoke-EditionBuild $false
        Invoke-EditionBuild $true
    } else {
        Invoke-EditionBuild ([bool]$Dark)
    }
} finally {
    if ($Only -ne "" -and (Test-Path $HookFile)) {
        Remove-Item -Force $HookFile
    }
}
