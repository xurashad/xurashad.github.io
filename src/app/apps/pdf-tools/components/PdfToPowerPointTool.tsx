"use client";

import { useState, useCallback } from "react";
import { Loader2, Presentation, Plus } from "lucide-react";
import {
  DropZone,
  PageThumbnail,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { pdfToPptx } from "../lib/officeConverters";
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { PdfPage } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PdfToPowerPointTool({ onBack, initialFile }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [mode, setMode] = useState<"editable-text" | "visual-slides">("editable-text");
  const [aspect, setAspect] = useState<"auto" | "16x9" | "4x3">("auto");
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
      setPages(await renderPdfThumbnails(f, { scale: 0.35 }));
      setPhase("ready");
    } catch {
      setError("Failed to read PDF pages.");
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
      const blob = await pdfToPptx(file, mode, aspect, setProgress);
      const outName = file.name.replace(/\.pdf$/i, "") + ".pptx";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to generate PPTX presentation.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Converts PDF pages into editable PowerPoint (.pptx) slides"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Preparing slide previews…</p>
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
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Presentation size={20} className="text-amber-500" />
          <div>
            <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
            <p className="text-xs font-mono text-foreground/50">{pages.length} slides → .PPTX</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SelectField
            label="Slide Mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as "editable-text" | "visual-slides")}
          >
            <option value="editable-text">Editable Text Slides</option>
            <option value="visual-slides">Visual Slides (Exact Layout)</option>
          </SelectField>
          <SelectField
            label="Aspect Ratio"
            value={aspect}
            onChange={(e) => setAspect(e.target.value as "auto" | "16x9" | "4x3")}
          >
            <option value="auto">Match PDF</option>
            <option value="16x9">Widescreen 16:9</option>
            <option value="4x3">Standard 4:3</option>
          </SelectField>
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
                <Loader2 size={13} className="animate-spin" /> Building…
              </>
            ) : (
              "Download .PPTX"
            )}
          </ToolbarBtn>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Generating PowerPoint (.pptx)" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="PowerPoint deck ready"
          subtitle={`${pages.length} slide(s)`}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
        />
      )}

      <SectionCard title="Pages to Export as Slides">
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
          {pages.map((p) => (
            <PageThumbnail key={p.id} page={p} />
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
