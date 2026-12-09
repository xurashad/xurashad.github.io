"use client";

import { useState, useCallback } from "react";
import { Loader2, Minimize2, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  compressPdf,
  formatFileSize,
  downloadBlob,
  blobToFile,
  type CompressionLevel,
} from "../lib/pdfOperations";
import { getPdfPageCount } from "../lib/pdfRenderer";

type Phase = "upload" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

const PRESETS: Array<{
  id: CompressionLevel;
  title: string;
  desc: string;
  badge: string;
}> = [
  {
    id: "lossless",
    title: "Lossless Structure",
    desc: "Recompresses PDF streams without rasterizing text or vector graphics.",
    badge: "Sharpest",
  },
  {
    id: "recommended",
    title: "Recommended",
    desc: "150 DPI balanced downsampling. Great readability and strong size savings.",
    badge: "Balanced",
  },
  {
    id: "high",
    title: "High Compression",
    desc: "115 DPI optimization ideal for email attachments and web sharing.",
    badge: "Smaller",
  },
  {
    id: "extreme",
    title: "Extreme Compression",
    desc: "82 DPI compact compression for maximum size reduction.",
    badge: "Smallest",
  },
];

export function CompressTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [level, setLevel] = useState<CompressionLevel>("recommended");
  const [grayscale, setGrayscale] = useState(false);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<{
    originalSize: number;
    compressedSize: number;
    savingsPct: number;
    note: string;
  } | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setStats(null);
    setOutputFile(null);
    setPhase("ready");
    try {
      setPageCount(await getPdfPageCount(f));
    } catch {
      setPageCount(null);
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleCompress = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const res = await compressPdf(
        file,
        { level, grayscale, stripMetadata },
        setProgress
      );
      const outName = `${file.name.replace(/\.pdf$/i, "")}_compressed.pdf`;
      downloadBlob(res.blob, outName);
      setStats({
        originalSize: res.originalSize,
        compressedSize: res.compressedSize,
        savingsPct: res.savingsPct,
        note: res.note,
      });
      setOutputFile(blobToFile(res.blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to compress PDF. Ensure it is not password-protected.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Choose lossless stream compaction or calibrated DPI compression"
          onFiles={handleFiles}
        />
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
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90 truncate max-w-xs">
            {file?.name}
          </p>
          <p className="text-xs font-mono text-foreground/50">
            Original size: {file ? formatFileSize(file.size) : "—"}
            {pageCount !== null ? ` · ${pageCount} pages` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
        </div>
      </div>

      <SectionCard title="Compression Preset">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setLevel(p.id)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                level === p.id
                  ? "border-quantum bg-quantum/12 shadow-[0_0_16px_rgba(0,195,245,0.14)]"
                  : "border-foreground/12 dark:border-white/10 hover:border-quantum/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-foreground/90">
                  {p.title}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-quantum/12 text-quantum border border-quantum/25">
                  {p.badge}
                </span>
              </div>
              <p className="text-[11px] text-foreground/55 leading-relaxed">
                {p.desc}
              </p>
            </button>
          ))}
        </div>

        <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ToggleSwitch
            label="Convert pages to grayscale"
            checked={grayscale}
            onChange={setGrayscale}
            hint={
              level === "lossless"
                ? "Grayscale automatically uses calibrated page rendering."
                : "Reduces color image payload further."
            }
          />
          <ToggleSwitch
            label="Strip document metadata"
            checked={stripMetadata}
            onChange={setStripMetadata}
            hint="Removes author, keywords, and producer tags."
          />
        </div>
      </SectionCard>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Optimizing PDF" />
        </div>
      )}

      {stats && outputFile && (
        <div className="space-y-3">
          <div className="glass-card p-4 border border-foreground/10 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span>Before: {formatFileSize(stats.originalSize)}</span>
              <span
                className={`font-bold ${
                  stats.savingsPct > 0
                    ? "text-olive-600 dark:text-olive-400"
                    : "text-amber-600 dark:text-solar-300"
                }`}
              >
                {stats.savingsPct > 0
                  ? `${stats.savingsPct}% smaller`
                  : `${Math.abs(stats.savingsPct)}% larger`}
              </span>
              <span>After: {formatFileSize(stats.compressedSize)}</span>
            </div>
            <p className="text-xs text-foreground/60">{stats.note}</p>
          </div>

          <ResultBanner
            title="Compression finished"
            subtitle={
              stats.savingsPct > 0
                ? `Saved ${stats.savingsPct}%`
                : "Completed"
            }
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="compress-pdf"
          />
        </div>
      )}

      <div className="flex justify-end">
        <ToolbarBtn
          variant="primary"
          onClick={handleCompress}
          disabled={phase === "processing"}
          className="px-5 py-2.5 text-sm"
        >
          {phase === "processing" ? (
            <>
              <Loader2 size={15} className="animate-spin" /> Compressing…
            </>
          ) : (
            <>
              <Minimize2 size={15} /> Compress PDF
            </>
          )}
        </ToolbarBtn>
      </div>
    </div>
  );
}
