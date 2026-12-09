"use client";

import { useState, useCallback } from "react";
import { Loader2, Scissors, Plus } from "lucide-react";
import {
  DropZone,
  PageThumbnail,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  InputField,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import {
  splitPdf,
  parseSplitRangeGroups,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { PdfPage } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";
type SplitMode = "ranges" | "fixed" | "every-page";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function SplitTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [splitMode, setSplitMode] = useState<SplitMode>("ranges");
  const [rangesText, setRangesText] = useState("1-2");
  const [everyN, setEveryN] = useState(1);
  const [mergeRanges, setMergeRanges] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [resultNote, setResultNote] = useState("");

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setPhase("loading");
    try {
      const rendered = await renderPdfThumbnails(f, { scale: 0.4 });
      setPages(rendered);
      const mid = Math.max(1, Math.ceil(rendered.length / 2));
      setRangesText(
        rendered.length > 1 ? `1-${mid}, ${mid + 1}-${rendered.length}` : "1"
      );
      setPhase("loaded");
    } catch {
      setError("Failed to read PDF pages. It may be encrypted or damaged.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleSplit = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const res = await splitPdf(
        file,
        splitMode,
        { rangesText, everyN, mergeRanges },
        setProgress
      );
      downloadBlob(res.blob, res.filename);
      setOutputFile(blobToFile(res.blob, res.filename));
      setResultNote(
        res.isZip
          ? `Split into ${res.count} separate PDF files inside ZIP`
          : "Merged split ranges into 1 PDF"
      );
      setPhase("loaded");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to split PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Split by custom page ranges, fixed intervals, or individual pages"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Rendering PDF pages…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          setPhase("upload");
          setFile(null);
        }}
      />
    );
  }

  const parsedGroups =
    splitMode === "ranges"
      ? parseSplitRangeGroups(rangesText, pages.length)
      : splitMode === "fixed"
        ? Array.from(
            { length: Math.ceil(pages.length / Math.max(1, everyN)) },
            (_, idx) => {
              const start = idx * Math.max(1, everyN);
              return pages
                .slice(start, start + Math.max(1, everyN))
                .map((p) => p.id);
            }
          )
        : pages.map((p) => [p.id]);

  const highlightedSet = new Set(parsedGroups.flat());

  return (
    <div className="space-y-5">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-foreground/45 truncate max-w-xs">
              {file?.name}
            </p>
            <p className="text-sm font-bold text-quantum">
              {pages.length} pages · {parsedGroups.length} output file
              {parsedGroups.length !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
              <Plus size={13} /> New PDF
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleSplit}
              disabled={phase === "processing" || parsedGroups.length === 0}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Splitting…
                </>
              ) : (
                <>
                  <Scissors size={13} /> Split PDF
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Creating split documents" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto px-2">
          <ResultBanner
            title="PDF split complete"
            subtitle={resultNote}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="split-pdf"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 px-2">
        <div className="lg:col-span-4 space-y-4">
          <SectionCard title="Split Mode">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["ranges", "Ranges"],
                  ["fixed", "Fixed N"],
                  ["every-page", "Every Page"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSplitMode(m)}
                  className={`text-xs font-semibold py-2 px-2 rounded-xl border transition-all cursor-pointer ${
                    splitMode === m
                      ? "bg-quantum/15 border-quantum/45 text-quantum"
                      : "border-foreground/12 dark:border-white/10 text-foreground/65 hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {splitMode === "ranges" && (
              <div className="space-y-3 pt-1">
                <InputField
                  label="Page ranges (comma-separated)"
                  value={rangesText}
                  onChange={(e) => setRangesText(e.target.value)}
                  placeholder="e.g. 1-3, 4-6, 7-end"
                />
                <ToggleSwitch
                  label="Merge all ranges into one PDF"
                  checked={mergeRanges}
                  onChange={setMergeRanges}
                  hint="When unchecked, each range becomes its own PDF in a ZIP."
                />
              </div>
            )}

            {splitMode === "fixed" && (
              <InputField
                label="Pages per split file"
                type="number"
                min={1}
                max={Math.max(1, pages.length)}
                value={everyN}
                onChange={(e) => setEveryN(Math.max(1, Number(e.target.value) || 1))}
              />
            )}

            {splitMode === "every-page" && (
              <p className="text-xs text-foreground/60">
                Every single page ({pages.length} pages) will be exported as an independent PDF inside a ZIP archive.
              </p>
            )}
          </SectionCard>

          <SectionCard title={`Preview Groups (${parsedGroups.length})`}>
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {parsedGroups.map((grp, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-foreground/[0.04] dark:bg-white/5 border border-foreground/10 dark:border-white/8"
                >
                  <span className="font-mono font-semibold text-quantum">
                    Part {idx + 1}
                  </span>
                  <span className="text-foreground/65 font-mono">
                    {grp.length === 1
                      ? `Page ${grp[0] + 1}`
                      : `Pages ${grp[0] + 1}–${grp[grp.length - 1] + 1} (${grp.length})`}
                  </span>
                </div>
              ))}
              {parsedGroups.length === 0 && (
                <p className="text-xs text-crimson">No valid ranges specified.</p>
              )}
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-8">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-2.5">
            {pages.map((p) => (
              <PageThumbnail
                key={p.id}
                page={p}
                isSelected={highlightedSet.has(p.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
