"use client";

import { useState, useCallback } from "react";
import { Loader2, Presentation, Plus, AlertTriangle } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import {
  parsePptxFile,
  pptxSlidesToPdf,
  type ParsedSlidePreview,
} from "../lib/officeConverters";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

export function PowerPointToPdfTool({ onBack, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [slides, setSlides] = useState<ParsedSlidePreview[]>([]);
  const [slideDims, setSlideDims] = useState({ w: 960, h: 540 });
  const [isLegacy, setIsLegacy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !/\.(pptx|ppt)$/i.test(f.name)) {
      setError("Please upload a .pptx or .ppt presentation file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setPhase("loading");
    setProgress(0);
    try {
      const parsed = await parsePptxFile(f, setProgress);
      setSlides(parsed.slides);
      setSlideDims({ w: parsed.slideWidthPt, h: parsed.slideHeightPt });
      setIsLegacy(parsed.isLegacyPpt);
      setPhase("ready");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not parse presentation slides."
      );
      setPhase("error");
    }
  }, []);

  const handleConvert = async () => {
    if (!file || !slides.length) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await pptxSlidesToPdf(
        slides,
        slideDims.w,
        slideDims.h,
        setProgress
      );
      const outName = file.name.replace(/\.(pptx|ppt)$/i, "") + ".pdf";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to convert presentation to PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept=".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          label="PowerPoint presentations (.pptx, .ppt)"
          hint="Parses slide geometry, text boxes, colors, and embedded media into PDF"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <ProgressBar pct={progress} label="Rendering presentation slides" />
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
            <p className="text-xs font-mono text-foreground/50">
              {slides.length} slide{slides.length !== 1 ? "s" : ""} · {slideDims.w}×{slideDims.h} pt
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change File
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
                <Loader2 size={13} className="animate-spin" /> Exporting…
              </>
            ) : (
              "Convert Slides to PDF"
            )}
          </ToolbarBtn>
        </div>
      </div>

      {isLegacy && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-foreground/80 flex items-center gap-2">
          <AlertTriangle size={15} className="text-amber-500 shrink-0" />
          Legacy binary .ppt detected — extracted text summary. Save as .pptx for full slide rendering.
        </div>
      )}

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Building slide PDF" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="Presentation converted to PDF"
          subtitle={`${slides.length} slide(s)`}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="powerpoint-to-pdf"
        />
      )}

      <SectionCard title="Slide Gallery Preview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {slides.map((s) => (
            <div
              key={s.index}
              className="rounded-xl overflow-hidden border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-900 shadow-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.dataUrl} alt={`Slide ${s.index + 1}`} className="w-full h-auto block" />
              <div className="px-3 py-2 border-t border-foreground/10 dark:border-white/10 flex items-center justify-between text-xs">
                <span className="font-medium truncate text-foreground/80">{s.title}</span>
                <span className="font-mono text-foreground/45 shrink-0 ml-2">#{s.index + 1}</span>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
