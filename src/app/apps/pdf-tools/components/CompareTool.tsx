"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Loader2, GitCompare, Download, Plus, MoveHorizontal } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  RangeSlider,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  extractAllPagesText,
  renderPdfPageToCanvas,
  evictCachedPdfDocument,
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

function BeforeAfterWipe({
  imageAUrl,
  imageBUrl,
  labelA,
  labelB,
  pos,
  onChange,
}: {
  imageAUrl: string;
  imageBUrl: string;
  labelA: string;
  labelB: string;
  pos: number;
  onChange: (pct: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      onChange(Math.max(0, Math.min(100, pct)));
    },
    [onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(Math.max(0, pos - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onChange(Math.min(100, pos + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange(100);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-mono text-crimson truncate max-w-[160px] sm:max-w-[240px]">
            <span className="w-2.5 h-2.5 rounded-sm bg-crimson shrink-0" />
            A: {labelA}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-quantum truncate max-w-[160px] sm:max-w-[240px]">
            <span className="w-2.5 h-2.5 rounded-sm bg-quantum shrink-0" />
            B: {labelB}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {[0, 50, 100].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onChange(v)}
              className={`min-h-9 sm:min-h-0 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                Math.round(pos) === v
                  ? "border-quantum bg-quantum/15 text-quantum font-semibold"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65 hover:text-quantum"
              }`}
            >
              {v === 0 ? "All B" : v === 100 ? "All A" : "50 / 50"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-2 sm:p-4 rounded-xl select-none">
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative inline-block overflow-hidden rounded-lg shadow-2xl bg-white touch-none cursor-ew-resize max-w-full"
        >
          {/* Base Layer: Revised (B) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageBUrl}
            alt="Revised document B"
            draggable={false}
            className="max-h-[68dvh] w-auto max-w-full block pointer-events-none"
          />

          {/* Overlay Layer: Original (A), clipped from the right */}
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageAUrl}
              alt="Original document A"
              draggable={false}
              className="w-full h-full object-contain block pointer-events-none"
            />
          </div>

          {/* Corner Labels */}
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-crimson/85 text-white text-[10px] font-mono font-bold shadow pointer-events-none">
            A · Original
          </span>
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-quantum/90 text-white text-[10px] font-mono font-bold shadow pointer-events-none">
            B · Revised
          </span>

          {/* Vertical Divider Line + Accessible ≥44px Drag Handle */}
          <div
            className="absolute inset-y-0 -translate-x-1/2 flex items-center justify-center w-11 pointer-events-none"
            style={{ left: `${pos}%` }}
          >
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-quantum shadow-[0_0_12px_rgba(0,195,245,0.85)]" />
            <div
              role="slider"
              tabIndex={0}
              aria-label="Before and after comparison wipe position"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos)}
              onKeyDown={handleKeyDown}
              onPointerDown={(e) => {
                e.stopPropagation();
                draggingRef.current = true;
                try {
                  containerRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              className="pointer-events-auto relative z-10 w-11 h-11 rounded-full bg-quantum text-white border-2 border-white shadow-[0_4px_20px_rgba(0,0,0,0.45)] flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-quantum/50 cursor-ew-resize"
            >
              <MoveHorizontal size={18} />
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] font-mono text-center text-foreground/50">
        Drag slider (or use Left/Right arrow keys) · {Math.round(pos)}% Original /{" "}
        {Math.round(100 - pos)}% Revised
      </p>
    </div>
  );
}

export function CompareTool({ onBack, initialFile }: CommonToolProps) {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [mode, setMode] = useState<"wipe" | "visual" | "side-by-side" | "text">("wipe");
  const [threshold, setThreshold] = useState(24);
  const [wipePos, setWipePos] = useState(50);
  const [activePage, setActivePage] = useState(0);
  const [results, setResults] = useState<DiffPageResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const filesRef = useRef<{ a: File | null; b: File | null }>({ a: null, b: null });
  useEffect(() => {
    filesRef.current = { a: fileA, b: fileB };
  }, [fileA, fileB]);

  useEffect(() => {
    return () => {
      evictCachedPdfDocument(filesRef.current.a);
      evictCachedPdfDocument(filesRef.current.b);
    };
  }, []);

  const onInitialFile = useCallback((f: File) => {
    if (isPdf(f)) setFileA(f);
  }, []);
  useInitialFile(initialFile, onInitialFile);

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
      <div className="w-full space-y-5">
        <div className="flex items-center justify-between gap-2">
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
                    evictCachedPdfDocument(fileA);
                    setFileA(null);
                    setResults([]);
                  }}
                  className="min-h-10 sm:min-h-0 px-2 text-crimson hover:underline cursor-pointer shrink-0"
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
                    evictCachedPdfDocument(fileB);
                    setFileB(null);
                    setResults([]);
                  }}
                  className="min-h-10 sm:min-h-0 px-2 text-crimson hover:underline cursor-pointer shrink-0"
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
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-3 sm:px-4 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:pb-0">
            {(
              [
                ["wipe", "Split Wipe"],
                ["visual", "Visual Diff"],
                ["side-by-side", "Side-by-Side"],
                ["text", "Text Diff"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`shrink-0 min-h-10 sm:min-h-0 text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer transition-colors ${
                  mode === m
                    ? "bg-quantum/15 border-quantum text-quantum"
                    : "border-foreground/12 dark:border-white/10 text-foreground/65 hover:text-foreground"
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
              <Download size={13} /> Export HTML
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                evictCachedPdfDocument(fileA);
                evictCachedPdfDocument(fileB);
                setFileA(null);
                setFileB(null);
                setResults([]);
              }}
            >
              <Plus size={13} /> New
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {/* Summary & Page Switcher */}
      <div className="w-full px-1 sm:px-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:flex-wrap">
          {results.map((r) => {
            const changed =
              r.diffPercent > 0.05 || r.addedWords > 0 || r.removedWords > 0;
            return (
              <button
                key={r.pageIndex}
                type="button"
                onClick={() => setActivePage(r.pageIndex)}
                className={`shrink-0 min-h-9 sm:min-h-0 text-xs font-mono px-2.5 py-1 rounded-lg border cursor-pointer ${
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

      {mode === "wipe" && (
        <div className="w-full px-1 sm:px-2">
          <SectionCard>
            {current.imageAUrl && current.imageBUrl ? (
              <BeforeAfterWipe
                imageAUrl={current.imageAUrl}
                imageBUrl={current.imageBUrl}
                labelA={fileA.name}
                labelB={fileB.name}
                pos={wipePos}
                onChange={setWipePos}
              />
            ) : (
              <p className="text-xs text-foreground/55 py-10 text-center">
                Page {current.pageIndex + 1} exists in only one document. Switch to Side-by-Side to inspect.
              </p>
            )}
          </SectionCard>
        </div>
      )}

      {mode === "visual" && (
        <div className="w-full px-1 sm:px-2 space-y-3">
          <div className="glass-card p-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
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
            <div className="flex items-center gap-3 w-full sm:w-64">
              <div className="flex-1">
                <RangeSlider
                  label="Sensitivity"
                  min={5}
                  max={60}
                  value={threshold}
                  onChange={setThreshold}
                />
              </div>
              <ToolbarBtn
                variant="secondary"
                onClick={() => void runComparison(fileA, fileB, threshold)}
              >
                Recalc
              </ToolbarBtn>
            </div>
          </div>

          <SectionCard>
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-2 sm:p-4 rounded-xl">
              {current.visualDiffDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={current.visualDiffDataUrl}
                  alt="Visual diff"
                  className="max-h-[68dvh] w-auto max-w-full rounded shadow-xl"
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
        <div className="w-full px-1 sm:px-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <SectionCard title={`Original (A): ${fileA.name}`}>
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-3 rounded-xl min-h-[240px]">
              {current.imageAUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={current.imageAUrl} alt="Original" className="max-h-[62dvh] w-auto max-w-full shadow" />
              ) : (
                <p className="text-xs text-foreground/50 self-center">No page {current.pageIndex + 1}</p>
              )}
            </div>
          </SectionCard>
          <SectionCard title={`Revised (B): ${fileB.name}`}>
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-3 rounded-xl min-h-[240px]">
              {current.imageBUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={current.imageBUrl} alt="Revised" className="max-h-[62dvh] w-auto max-w-full shadow" />
              ) : (
                <p className="text-xs text-foreground/50 self-center">No page {current.pageIndex + 1}</p>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {mode === "text" && (
        <div className="w-full px-1 sm:px-2">
          <SectionCard
            title={`Page ${current.pageIndex + 1} Word Diff (+${current.addedWords} added · -${current.removedWords} removed)`}
          >
            <div className="p-4 rounded-xl border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-950 text-sm leading-relaxed space-x-1 break-words">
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
