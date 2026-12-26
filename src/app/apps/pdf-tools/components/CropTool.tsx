"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Loader2, Crop, Sparkles, RotateCcw, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  InputField,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  getPdfPageCount,
  renderPdfPageToCanvas,
  evictCachedPdfDocument,
} from "../lib/pdfRenderer";
import {
  cropPdf,
  detectWhitespaceCrop,
  parsePageRanges,
  downloadBlob,
  blobToFile,
  type NormalizedCropMargins,
} from "../lib/pdfOperations";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function CropTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pageDims, setPageDims] = useState({ w: 595, h: 842 });
  const [margins, setMargins] = useState<NormalizedCropMargins>({
    top: 0.05,
    right: 0.05,
    bottom: 0.05,
    left: 0.05,
  });
  const [applyScope, setApplyScope] = useState<"all" | "current" | "range">("all");
  const [rangeInput, setRangeInput] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragEdgeRef = useRef<"top" | "right" | "bottom" | "left" | null>(null);
  const fileRef = useRef<File | null>(null);

  useEffect(() => {
    fileRef.current = file;
  }, [file]);

  useEffect(() => {
    return () => {
      evictCachedPdfDocument(fileRef.current);
    };
  }, []);

  const loadPagePreview = useCallback(async (f: File, pageIdx: number) => {
    const rendered = await renderPdfPageToCanvas(f, pageIdx, 1.35);
    canvasRef.current = rendered.canvas;
    setPreviewUrl(rendered.canvas.toDataURL("image/png"));
    setPageDims({ w: rendered.baseWidth, h: rendered.baseHeight });
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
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
        const count = await getPdfPageCount(f);
        setPageCount(count);
        setActivePage(0);
        await loadPagePreview(f, 0);
        setPhase("ready");
      } catch {
        setError("Failed to render PDF page for cropping.");
        setPhase("error");
      }
    },
    [loadPagePreview]
  );

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const changePage = async (next: number) => {
    if (!file || next < 0 || next >= pageCount) return;
    setActivePage(next);
    await loadPagePreview(file, next);
  };

  const handleAutoTrim = () => {
    if (!canvasRef.current) return;
    setMargins(detectWhitespaceCrop(canvasRef.current));
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const edge = dragEdgeRef.current;
      const box = containerRef.current?.getBoundingClientRect();
      if (!edge || !box) return;
      const nx = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
      setMargins((prev) => {
        if (edge === "left") return { ...prev, left: Math.min(0.45, Math.min(1 - prev.right - 0.1, nx)) };
        if (edge === "right") return { ...prev, right: Math.min(0.45, Math.min(1 - prev.left - 0.1, 1 - nx)) };
        if (edge === "top") return { ...prev, top: Math.min(0.45, Math.min(1 - prev.bottom - 0.1, ny)) };
        return { ...prev, bottom: Math.min(0.45, Math.min(1 - prev.top - 0.1, 1 - ny)) };
      });
    };
    const onUp = () => {
      dragEdgeRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const startHandleDrag = (
    edge: "top" | "right" | "bottom" | "left",
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    dragEdgeRef.current = edge;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handleApplyCrop = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const map: Record<number, NormalizedCropMargins> = {};
      if (applyScope === "current") {
        map[activePage] = margins;
      } else if (applyScope === "range") {
        parsePageRanges(rangeInput, pageCount).forEach((i) => {
          map[i] = margins;
        });
      } else {
        for (let i = 0; i < pageCount; i++) map[i] = margins;
      }

      const blob = await cropPdf(file, map, setProgress);
      const outName = `${file.name.replace(/\.pdf$/i, "")}_cropped.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to crop PDF pages.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Drag crop handles visually or auto-trim white margins across pages"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Rendering crop canvas…</p>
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
    <div className="w-full space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
          <p className="text-xs font-mono text-foreground/50">
            Page {activePage + 1} of {pageCount} · {Math.round(pageDims.w)}×{Math.round(pageDims.h)} pt
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ToolbarBtn variant="secondary" onClick={handleAutoTrim}>
            <Sparkles size={13} /> Auto-Trim Whitespace
          </ToolbarBtn>
          <ToolbarBtn
            variant="secondary"
            onClick={() => setMargins({ top: 0, right: 0, bottom: 0, left: 0 })}
          >
            <RotateCcw size={13} /> Reset
          </ToolbarBtn>
          <ToolbarBtn
            variant="secondary"
            onClick={() => {
              evictCachedPdfDocument(file);
              setPhase("upload");
              setFile(null);
            }}
          >
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
          <ToolbarBtn
            variant="primary"
            onClick={handleApplyCrop}
            disabled={phase === "processing"}
          >
            {phase === "processing" ? (
              <>
                <Loader2 size={13} className="animate-spin" /> Cropping…
              </>
            ) : (
              <>
                <Crop size={13} /> Crop PDF
              </>
            )}
          </ToolbarBtn>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Updating page CropBox & MediaBox" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="PDF cropped successfully"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="crop-pdf"
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-4">
          <SectionCard title="Margins (% of page)">
            <div className="grid grid-cols-2 gap-3">
              {(["top", "bottom", "left", "right"] as const).map((side) => (
                <InputField
                  key={side}
                  label={side}
                  type="number"
                  min={0}
                  max={45}
                  step={0.5}
                  value={Number((margins[side] * 100).toFixed(1))}
                  onChange={(e) =>
                    setMargins((prev) => ({
                      ...prev,
                      [side]: Math.max(0, Math.min(0.45, (Number(e.target.value) || 0) / 100)),
                    }))
                  }
                />
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Scope">
            <SelectField
              label="Apply crop to"
              value={applyScope}
              onChange={(e) => setApplyScope(e.target.value as "all" | "current" | "range")}
            >
              <option value="all">All pages ({pageCount})</option>
              <option value="current">Current page only (#{activePage + 1})</option>
              <option value="range">Custom page range</option>
            </SelectField>
            {applyScope === "range" && (
              <InputField
                label="Page range"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                placeholder={`e.g. 1-${pageCount}`}
              />
            )}
            <div className="flex items-center justify-between pt-2">
              <ToolbarBtn
                variant="secondary"
                disabled={activePage === 0}
                onClick={() => void changePage(activePage - 1)}
              >
                ← Prev Page
              </ToolbarBtn>
              <span className="text-xs font-mono text-foreground/60">
                {activePage + 1} / {pageCount}
              </span>
              <ToolbarBtn
                variant="secondary"
                disabled={activePage >= pageCount - 1}
                onClick={() => void changePage(activePage + 1)}
              >
                Next Page →
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-8">
          <SectionCard title="Drag dashed handles to set crop area">
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-2 sm:p-4 rounded-xl select-none">
              <div
                ref={containerRef}
                className="relative inline-block shadow-xl rounded overflow-visible bg-white touch-none max-w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Crop preview"
                  draggable={false}
                  className="max-h-[62dvh] w-auto max-w-full block pointer-events-none rounded"
                />

                {/* Dimmed outside regions */}
                <div
                  className="absolute inset-x-0 top-0 bg-black/45 pointer-events-none rounded-t"
                  style={{ height: `${margins.top * 100}%` }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/45 pointer-events-none rounded-b"
                  style={{ height: `${margins.bottom * 100}%` }}
                />
                <div
                  className="absolute left-0 bg-black/45 pointer-events-none"
                  style={{
                    top: `${margins.top * 100}%`,
                    bottom: `${margins.bottom * 100}%`,
                    width: `${margins.left * 100}%`,
                  }}
                />
                <div
                  className="absolute right-0 bg-black/45 pointer-events-none"
                  style={{
                    top: `${margins.top * 100}%`,
                    bottom: `${margins.bottom * 100}%`,
                    width: `${margins.right * 100}%`,
                  }}
                />

                {/* Active crop frame + draggable handles with ≥44px touch hitboxes */}
                <div
                  className="absolute border-2 border-dashed border-quantum pointer-events-none"
                  style={{
                    top: `${margins.top * 100}%`,
                    right: `${margins.right * 100}%`,
                    bottom: `${margins.bottom * 100}%`,
                    left: `${margins.left * 100}%`,
                  }}
                >
                  <div
                    role="slider"
                    aria-label="Top crop margin handle"
                    aria-valuemin={0}
                    aria-valuemax={45}
                    aria-valuenow={Math.round(margins.top * 100)}
                    onPointerDown={(e) => startHandleDrag("top", e)}
                    className="pointer-events-auto touch-none absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3.5 rounded-full bg-quantum border border-white cursor-ns-resize shadow after:content-[''] after:absolute after:-inset-4"
                  />
                  <div
                    role="slider"
                    aria-label="Bottom crop margin handle"
                    aria-valuemin={0}
                    aria-valuemax={45}
                    aria-valuenow={Math.round(margins.bottom * 100)}
                    onPointerDown={(e) => startHandleDrag("bottom", e)}
                    className="pointer-events-auto touch-none absolute -bottom-2 left-1/2 -translate-x-1/2 w-12 h-3.5 rounded-full bg-quantum border border-white cursor-ns-resize shadow after:content-[''] after:absolute after:-inset-4"
                  />
                  <div
                    role="slider"
                    aria-label="Left crop margin handle"
                    aria-valuemin={0}
                    aria-valuemax={45}
                    aria-valuenow={Math.round(margins.left * 100)}
                    onPointerDown={(e) => startHandleDrag("left", e)}
                    className="pointer-events-auto touch-none absolute top-1/2 -left-2 -translate-y-1/2 w-3.5 h-12 rounded-full bg-quantum border border-white cursor-ew-resize shadow after:content-[''] after:absolute after:-inset-4"
                  />
                  <div
                    role="slider"
                    aria-label="Right crop margin handle"
                    aria-valuemin={0}
                    aria-valuemax={45}
                    aria-valuenow={Math.round(margins.right * 100)}
                    onPointerDown={(e) => startHandleDrag("right", e)}
                    className="pointer-events-auto touch-none absolute top-1/2 -right-2 -translate-y-1/2 w-3.5 h-12 rounded-full bg-quantum border border-white cursor-ew-resize shadow after:content-[''] after:absolute after:-inset-4"
                  />
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
