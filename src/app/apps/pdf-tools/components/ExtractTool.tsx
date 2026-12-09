"use client";

import { useState, useCallback } from "react";
import { Loader2, ChevronRight, Plus } from "lucide-react";
import {
  DropZone,
  PageThumbnail,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SelectField,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import {
  extractPages,
  parsePageRanges,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { PdfPage } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function ExtractTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState("");
  const [mode, setMode] = useState<"single" | "separate">("single");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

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
      const rendered = await renderPdfThumbnails(f);
      setPages(rendered);
      setSelected(new Set());
      setPhase("loaded");
    } catch {
      setError("Failed to render the PDF. The file may be corrupted or password-protected.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const applyRange = () => {
    setSelected(new Set(parsePageRanges(rangeInput, pages.length)));
  };

  const invertSelection = () => {
    setSelected((prev) => {
      const next = new Set<number>();
      pages.forEach((p) => {
        if (!prev.has(p.id)) next.add(p.id);
      });
      return next;
    });
  };

  const handleExtract = async () => {
    if (!file || selected.size === 0) return;
    setPhase("processing");
    setProgress(0);
    try {
      const { blob, isZip } = await extractPages(
        file,
        Array.from(selected),
        mode,
        setProgress
      );
      const base = file.name.replace(/\.pdf$/i, "");
      const outName = isZip
        ? `${base}_extracted_pages.zip`
        : `${base}_extracted.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("loaded");
    } catch {
      setError("Extraction failed.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Extract specific pages as one PDF or separate ZIP files"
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

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 flex-wrap">
          <div className="shrink-0">
            <p className="text-xs text-foreground/45 font-mono truncate max-w-xs">
              {file?.name}
            </p>
            <p className="text-sm font-bold text-quantum">
              {selected.size} / {pages.length} pages selected
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            <ToolbarBtn
              variant="secondary"
              onClick={() => setSelected(new Set(pages.map((p) => p.id)))}
            >
              All
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={() => setSelected(new Set())}>
              None
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() =>
                setSelected(
                  new Set(pages.filter((_, i) => i % 2 === 0).map((p) => p.id))
                )
              }
            >
              Odd
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() =>
                setSelected(
                  new Set(pages.filter((_, i) => i % 2 === 1).map((p) => p.id))
                )
              }
            >
              Even
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={invertSelection}>
              Invert
            </ToolbarBtn>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyRange();
              }}
              className="flex gap-1"
            >
              <input
                type="text"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                placeholder="e.g. 1-5, 8"
                className="text-xs px-2.5 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-foreground/85 focus:outline-none focus:border-quantum/45 w-28"
              />
              <ToolbarBtn variant="secondary" type="submit">
                Apply
              </ToolbarBtn>
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-center">
            <SelectField
              label="Output"
              value={mode}
              onChange={(e) => setMode(e.target.value as "single" | "separate")}
            >
              <option value="single">Single PDF</option>
              <option value="separate">Separate PDFs (ZIP)</option>
            </SelectField>
            <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
              <Plus size={13} /> New
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleExtract}
              disabled={selected.size === 0 || phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Extracting…
                </>
              ) : (
                <>
                  <ChevronRight size={13} /> Extract {selected.size} page
                  {selected.size !== 1 ? "s" : ""}
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Extracting pages" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto w-full px-4">
          <ResultBanner
            title="Pages extracted successfully"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="extract-pages"
          />
        </div>
      )}

      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2.5">
          {pages.map((p) => (
            <PageThumbnail
              key={p.id}
              page={p}
              isSelected={selected.has(p.id)}
              onSelect={toggle}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
