"use client";

import { useState, useCallback } from "react";
import { Loader2, FileText, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { pdfToWord } from "../lib/officeConverters";
import { extractAllPagesText } from "../lib/pdfRenderer";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PdfToWordTool({ onBack, initialFile }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"editable-text" | "visual-pages">("editable-text");
  const [previewText, setPreviewText] = useState("");
  const [pageCount, setPageCount] = useState(0);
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
      const pages = await extractAllPagesText(f);
      setPageCount(pages.length);
      setPreviewText(
        pages
          .slice(0, 3)
          .map((p) => `--- Page ${p.pageIndex + 1} ---\n${p.text || "(No text layer detected)"}`)
          .join("\n\n")
      );
      setPhase("ready");
    } catch {
      setError("Failed to inspect PDF text.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleConvert = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await pdfToWord(file, mode, setProgress);
      const outName = file.name.replace(/\.pdf$/i, "") + ".docx";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to convert PDF to DOCX.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Export to editable Word (.docx) with structured headings or visual page layout"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Analyzing PDF text &amp; structure…</p>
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
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileText size={20} className="text-quantum" />
          <div>
            <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
            <p className="text-xs font-mono text-foreground/50">{pageCount} pages → .DOCX</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
          <ToolbarBtn
            variant="primary"
            onClick={handleConvert}
            disabled={phase === "processing"}
          >
            {phase === "processing" ? (
              <>
                <Loader2 size={13} className="animate-spin" /> Converting…
              </>
            ) : (
              "Download .DOCX"
            )}
          </ToolbarBtn>
        </div>
      </div>

      <SectionCard title="Conversion Mode">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              [
                "editable-text",
                "Editable Text & Structure",
                "Extracts paragraphs and headings into native editable Word text blocks.",
              ],
              [
                "visual-pages",
                "Exact Visual Layout",
                "Embeds high-resolution page snapshots into Word pages for 100% visual fidelity.",
              ],
            ] as const
          ).map(([id, title, desc]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                mode === id
                  ? "border-quantum bg-quantum/12"
                  : "border-foreground/12 dark:border-white/10 hover:border-quantum/40"
              }`}
            >
              <div className="text-xs font-bold text-foreground/90 mb-1">{title}</div>
              <div className="text-[11px] text-foreground/55">{desc}</div>
            </button>
          ))}
        </div>
      </SectionCard>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Generating Word (.docx) document" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="Word document ready"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
        />
      )}

      <SectionCard title="Extracted Content Preview (First 3 Pages)">
        <textarea
          readOnly
          value={previewText}
          rows={10}
          className="w-full rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/30 p-3 text-xs font-mono text-foreground/80 focus:outline-none"
        />
      </SectionCard>
    </div>
  );
}
