"use client";

import { useState, useCallback } from "react";
import { Loader2, RotateCw, RotateCcw, RefreshCw, Plus, Check } from "lucide-react";
import {
  DropZone,
  PageThumbnail,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import {
  rotatePdf,
  rotateMultiplePdfs,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { PdfPage } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function RotateTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [batchDelta, setBatchDelta] = useState(90);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (incoming: File[]) => {
    const valid = incoming.filter(isPdf);
    if (!valid.length) {
      setError("Please upload one or more valid PDF files.");
      setPhase("error");
      return;
    }
    setFiles(valid);
    setOutputFile(null);
    setRotations({});
    if (valid.length === 1) {
      setPhase("loading");
      try {
        const rendered = await renderPdfThumbnails(valid[0], { scale: 0.4 });
        setPages(rendered);
        setPhase("loaded");
      } catch {
        setError("Failed to load PDF pages.");
        setPhase("error");
      }
    } else {
      setPages([]);
      setPhase("loaded");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const rotateOne = (id: number, delta: number) =>
    setRotations((prev) => ({
      ...prev,
      [id]: (((prev[id] ?? 0) + delta) % 360 + 360) % 360,
    }));

  const rotateSubset = (predicate: (p: PdfPage, idx: number) => boolean, delta: number) =>
    setRotations((prev) => {
      const next = { ...prev };
      pages.forEach((p, idx) => {
        if (predicate(p, idx)) {
          next[p.id] = (((next[p.id] ?? 0) + delta) % 360 + 360) % 360;
        }
      });
      return next;
    });

  const handleSave = async () => {
    if (!files.length) return;
    setPhase("processing");
    setProgress(0);
    try {
      if (files.length === 1) {
        const blob = await rotatePdf(files[0], rotations);
        const outName = `${files[0].name.replace(/\.pdf$/i, "")}_rotated.pdf`;
        downloadBlob(blob, outName);
        setOutputFile(blobToFile(blob, outName));
      } else {
        const blob = await rotateMultiplePdfs(
          files.map((f) => ({ file: f, delta: batchDelta })),
          setProgress
        );
        const outName = "rotated_pdfs.zip";
        downloadBlob(blob, outName);
        setOutputFile(blobToFile(blob, outName));
      }
      setPhase("loaded");
    } catch {
      setError("Failed to rotate PDF(s).");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          multiple
          label="Single or multiple PDF files"
          hint="Rotate individual pages, odd/even pages, portrait/landscape, or batch-rotate multiple PDFs"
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
          setFiles([]);
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-quantum">
              {files.length === 1
                ? `${files[0].name} (${pages.length} pages)`
                : `${files.length} PDF files selected (Batch Mode)`}
            </p>
          </div>

          {files.length === 1 ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              <ToolbarBtn variant="secondary" onClick={() => rotateSubset(() => true, 90)}>
                <RotateCw size={12} /> All +90°
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => rotateSubset(() => true, -90)}>
                <RotateCcw size={12} /> All -90°
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => rotateSubset((_, i) => i % 2 === 0, 90)}>
                Odd +90°
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => rotateSubset((_, i) => i % 2 === 1, 90)}>
                Even +90°
              </ToolbarBtn>
              <ToolbarBtn
                variant="secondary"
                onClick={() =>
                  rotateSubset((p) => (p.height ?? 1) >= (p.width ?? 1), 90)
                }
              >
                Portrait +90°
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => setRotations({})}>
                <RefreshCw size={12} /> Reset
              </ToolbarBtn>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {([90, 180, 270] as const).map((deg) => (
                <ToolbarBtn
                  key={deg}
                  variant={batchDelta === deg ? "primary" : "secondary"}
                  onClick={() => setBatchDelta(deg)}
                >
                  Rotate {deg}°
                </ToolbarBtn>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFiles([]); }}>
              <Plus size={13} /> New
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleSave}
              disabled={phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Check size={13} /> Apply Rotation
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && files.length > 1 && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Rotating PDFs" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto px-4">
          <ResultBanner
            title="Rotation applied"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="rotate-pdf"
          />
        </div>
      )}

      {files.length === 1 ? (
        <div className="p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
            {pages.map((p) => {
              const deg = rotations[p.id] ?? 0;
              return (
                <PageThumbnail
                  key={p.id}
                  page={p}
                  rotationDeg={deg}
                  badge={deg ? `${deg}°` : undefined}
                  footer={
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => rotateOne(p.id, -90)}
                        title="Rotate 90° CCW"
                        className="p-1 rounded hover:bg-foreground/10 text-foreground/65 hover:text-quantum cursor-pointer"
                      >
                        <RotateCcw size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateOne(p.id, 180)}
                        className="text-[10px] font-mono text-foreground/55 hover:text-quantum cursor-pointer"
                      >
                        180°
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateOne(p.id, 90)}
                        title="Rotate 90° CW"
                        className="p-1 rounded hover:bg-foreground/10 text-foreground/65 hover:text-quantum cursor-pointer"
                      >
                        <RotateCw size={12} />
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto space-y-2 p-4">
          {files.map((f, i) => (
            <div key={i} className="glass-card p-3 flex items-center justify-between text-xs">
              <span className="font-medium truncate">{f.name}</span>
              <span className="font-mono text-quantum">+{batchDelta}°</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
