"use client";

import { useState, useEffect } from "react";
import { Loader2, GitCompare, Download, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  RangeSlider,
  type CommonToolProps,
} from "./SharedUI";
import {
  extractAllPagesText,
  renderPdfPageToCanvas,
} from "../lib/pdfRenderer";
import {
  computeVisualDiff,
  computeWordDiff,
  exportComparisonReportHtml,
} from "../lib/diffEngine";
import { downloadBlob } from "../lib/pdfOperations";
import type { DiffPageResult } from "../lib/types";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function CompareTool({ onBack, initialFile }: CommonToolProps) {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [mode, setMode] = useState<"side-by-side" | "visual" | "text">("visual");
  const [threshold, setThreshold] = useState(24);
  const [activePage, setActivePage] = useState(0);
  const [results, setResults] = useState<DiffPageResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialFile && !fileA) {
      setFileA(initialFile);
    }
  }, [initialFile, fileA]);

  const runComparison = async (a: File, b: File, thresh: number) => {
    setLoading(true);
    setProgress(0);
    setError("");
    try {
      const [textsA, textsB] = await Promise.all([
        extractAllPagesText(a),
        extractAllPagesText(b),
      ]);
      const maxPages = Math.max(textsA.length, textsB.length);
      const pageResults: DiffPageResult[] = [];

      for (let i = 0; i < maxPages; i++) {
        const textA = textsA[i]?.text ?? "";
        const textB = textsB[i]?.text ?? "";
        const { segments, addedWords, removedWords } = computeWordDiff(
          textA,
          textB
        );

        let imageAUrl = "";
        let imageBUrl = "";
        let visualDiffDataUrl = "";
        let diffPercent = 0;

        if (i < textsA.length && i < textsB.length) {
          const [cA, cB] = await Promise.all([
            renderPdfPageToCanvas(a, i, 1.15),
            renderPdfPageToCanvas(b, i, 1.15),
          ]);
          imageAUrl = cA.canvas.toDataURL("image/jpeg", 0.85);
          imageBUrl = cB.canvas.toDataURL("image/jpeg", 0.85);
          const vis = computeVisualDiff(cA.canvas, cB.canvas, thresh);
          visualDiffDataUrl = vis.diffDataUrl;
          diffPercent = vis.diffPercent;
        } else if (i < textsA.length) {
          const cA = await renderPdfPageToCanvas(a, i, 1.15);
          imageAUrl = cA.canvas.toDataURL("image/jpeg", 0.85);
          diffPercent = 100;
        } else if (i < textsB.length) {
          const cB = await renderPdfPageToCanvas(b, i, 1.15);
          imageBUrl = cB.canvas.toDataURL("image/jpeg", 0.85);
          diffPercent = 100;
        }

        pageResults.push({
          pageIndex: i,
          diffPercent,
          visualDiffDataUrl,
          imageAUrl,
          imageBUrl,
          segments,
          addedWords,
          removedWords,
        });
        setProgress(Math.round(((i + 1) / maxPages) * 100));
      }

      setResults(pageResults);
      setActivePage(0);
    } catch {
      setError("Failed to compare PDF files. Ensure neither file is encrypted.");
    } finally {
      setLoading(false);
    }
  };

  if (error) {
    return <ErrorBox message={error} onRetry={() => setError("")} />;
  }

  if (!fileA || !fileB || results.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground/85">
            Select two PDF versions to compare
          </h2>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SectionCard title="Document A (Original)">
            {fileA ? (
              <div className="p-4 rounded-xl bg-foreground/[0.04] dark:bg-white/5 flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium">{fileA.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFileA(null);
                    setResults([]);
                  }}
                  className="text-crimson hover:underline cursor-pointer"
                >
                  Replace
                </button>
              </div>
            ) : (
              <DropZone
                compact
                accept="application/pdf,.pdf"
                label="Original PDF"
                onFiles={(files) => {
                  if (files[0] && isPdf(files[0])) setFileA(files[0]);
                }}
              />
            )}
          </SectionCard>

          <SectionCard title="Document B (Revised)">
            {fileB ? (
              <div className="p-4 rounded-xl bg-foreground/[0.04] dark:bg-white/5 flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium">{fileB.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFileB(null);
                    setResults([]);
                  }}
                  className="text-crimson hover:underline cursor-pointer"
                >
                  Replace
                </button>
              </div>
            ) : (
              <DropZone
                compact
                accept="application/pdf,.pdf"
                label="Revised PDF"
                onFiles={(files) => {
                  if (files[0] && isPdf(files[0])) setFileB(files[0]);
                }}
              />
            )}
          </SectionCard>
        </div>

        {loading && (
          <div className="flex justify-center py-4">
            <ProgressBar pct={progress} label="Computing visual & semantic diffs" />
          </div>
        )}

        <div className="flex justify-center">
          <ToolbarBtn
            variant="primary"
            disabled={!fileA || !fileB || loading}
            onClick={() => fileA && fileB && void runComparison(fileA, fileB, threshold)}
            className="px-6 py-2.5 text-sm"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Comparing…
              </>
            ) : (
              <>
                <GitCompare size={15} /> Compare Documents
              </>
            )}
          </ToolbarBtn>
        </div>
      </div>
    );
  }

  const current = results[activePage];
  const changedCount = results.filter(
    (r) => r.diffPercent > 0.05 || r.addedWords > 0 || r.removedWords > 0
  ).length;

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                ["visual", "Visual Pixel Diff"],
                ["side-by-side", "Side-by-Side"],
                ["text", "Semantic Text Diff"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer ${
                  mode === m
                    ? "bg-quantum/15 border-quantum text-quantum"
                    : "border-foreground/12 dark:border-white/10 text-foreground/65"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                const report = exportComparisonReportHtml(
                  results,
                  fileA.name,
                  fileB.name
                );
                downloadBlob(report, "pdf_comparison_report.html");
              }}
            >
              <Download size={13} /> Export HTML Report
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                setFileA(null);
                setFileB(null);
                setResults([]);
              }}
            >
              <Plus size={13} /> New Comparison
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {/* Summary & Page Switcher */}
      <div className="max-w-7xl mx-auto px-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {results.map((r) => {
            const changed =
              r.diffPercent > 0.05 || r.addedWords > 0 || r.removedWords > 0;
            return (
              <button
                key={r.pageIndex}
                type="button"
                onClick={() => setActivePage(r.pageIndex)}
                className={`text-xs font-mono px-2.5 py-1 rounded-lg border cursor-pointer ${
                  activePage === r.pageIndex
                    ? "border-quantum bg-quantum/15 text-quantum font-bold"
                    : changed
                      ? "border-crimson/35 bg-crimson/10 text-crimson"
                      : "border-foreground/12 dark:border-white/10 text-foreground/60"
                }`}
              >
                P{r.pageIndex + 1}
                {changed ? ` (${r.diffPercent}%)` : ""}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-mono text-foreground/60">
          {changedCount} of {results.length} page(s) modified
        </span>
      </div>

      {mode === "visual" && (
        <div className="max-w-6xl mx-auto px-2 space-y-3">
          <div className="glass-card p-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-crimson inline-block" /> Removed / Original A
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-quantum inline-block" /> Added / Revised B
              </span>
              <span className="font-mono text-foreground/65">
                Page pixel change: {current.diffPercent}%
              </span>
            </div>
            <div className="flex items-center gap-3 w-64">
              <RangeSlider
                label="Sensitivity"
                min={5}
                max={60}
                value={threshold}
                onChange={setThreshold}
              />
              <ToolbarBtn
                variant="secondary"
                onClick={() => void runComparison(fileA, fileB, threshold)}
              >
                Recalc
              </ToolbarBtn>
            </div>
          </div>

          <SectionCard>
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-4 rounded-xl">
              {current.visualDiffDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={current.visualDiffDataUrl}
                  alt="Visual diff"
                  className="max-h-[620px] w-auto rounded shadow-xl"
                />
              ) : (
                <p className="text-xs text-foreground/55 py-10">
                  Page {current.pageIndex + 1} exists in only one document. Switch to Side-by-Side to inspect.
                </p>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {mode === "side-by-side" && (
        <div className="max-w-7xl mx-auto px-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <SectionCard title={`Original (A): ${fileA.name}`}>
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-3 rounded-xl min-h-[300px]">
              {current.imageAUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={current.imageAUrl} alt="Original" className="max-h-[580px] w-auto shadow" />
              ) : (
                <p className="text-xs text-foreground/50 self-center">No page {current.pageIndex + 1}</p>
              )}
            </div>
          </SectionCard>
          <SectionCard title={`Revised (B): ${fileB.name}`}>
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-3 rounded-xl min-h-[300px]">
              {current.imageBUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={current.imageBUrl} alt="Revised" className="max-h-[580px] w-auto shadow" />
              ) : (
                <p className="text-xs text-foreground/50 self-center">No page {current.pageIndex + 1}</p>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {mode === "text" && (
        <div className="max-w-5xl mx-auto px-2">
          <SectionCard
            title={`Page ${current.pageIndex + 1} Word Diff (+${current.addedWords} added · -${current.removedWords} removed)`}
          >
            <div className="p-4 rounded-xl border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-950 text-sm leading-relaxed space-x-1">
              {current.segments.length === 0 ? (
                <span className="text-xs text-foreground/50 italic">
                  No selectable text on this page.
                </span>
              ) : (
                current.segments.map((seg, idx) =>
                  seg.type === "added" ? (
                    <ins
                      key={idx}
                      className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-1 rounded no-underline"
                    >
                      {seg.value}
                    </ins>
                  ) : seg.type === "removed" ? (
                    <del
                      key={idx}
                      className="bg-crimson/20 text-crimson px-1 rounded"
                    >
                      {seg.value}
                    </del>
                  ) : (
                    <span key={idx} className="text-foreground/85">
                      {seg.value}
                    </span>
                  )
                )
              )}
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
