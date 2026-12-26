"use client";

import { useState, useCallback, useRef, useEffect, memo } from "react";
import { Loader2, RotateCw, RotateCcw, RefreshCw, Plus, Check } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  getPdfPagesMetadata,
  renderPdfPageThumbnailUrl,
  enqueueThumbnailTask,
  evictCachedPdfDocument,
  revokeBlobUrl,
} from "../lib/pdfRenderer";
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

const LazyRotateCard = memo(function LazyRotateCard({
  page,
  deg,
  thumbnailUrl,
  requestThumbnail,
  onRotate,
}: {
  page: PdfPage;
  deg: number;
  thumbnailUrl: string;
  requestThumbnail: (pageId: number) => void;
  onRotate: (pageId: number, delta: number) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (thumbnailUrl) return;
    const el = cardRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      requestThumbnail(page.id);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          requestThumbnail(page.id);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [page.id, thumbnailUrl, requestThumbnail]);

  return (
    <div
      ref={cardRef}
      className="relative rounded-xl overflow-hidden bg-white dark:bg-slate-900 ring-1 ring-foreground/12 dark:ring-white/10 hover:ring-quantum/50 transition-all duration-150"
    >
      <div className="aspect-[3/4] w-full flex items-center justify-center overflow-hidden bg-slate-100 dark:bg-black/40 p-1">
        {thumbnailUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={thumbnailUrl}
            alt={`Page ${page.id + 1}`}
            loading="lazy"
            decoding="async"
            style={
              deg
                ? { transform: `rotate(${deg}deg)`, transition: "transform 180ms ease" }
                : undefined
            }
            className="max-w-full max-h-full object-contain shadow-sm"
          />
        ) : (
          <div className="w-full h-full rounded bg-foreground/[0.05] dark:bg-white/[0.04] animate-pulse flex flex-col items-center justify-center gap-1.5 text-[10px] font-mono text-foreground/40">
            <Loader2 size={14} className="animate-spin opacity-60" />
            <span>P{page.id + 1}</span>
          </div>
        )}
      </div>

      <div className="absolute top-1.5 right-1.5 bg-black/70 text-white text-[10px] font-mono font-bold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center">
        {page.id + 1}
      </div>

      {deg !== 0 && (
        <div className="absolute top-1.5 left-1.5 bg-quantum/90 text-white text-[9px] font-mono font-semibold rounded-full px-1.5 py-0.5">
          {deg}°
        </div>
      )}

      <div className="border-t border-foreground/10 dark:border-white/10 bg-background/95 px-1 py-1 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onRotate(page.id, -90)}
          title="Rotate 90° CCW"
          aria-label={`Rotate page ${page.id + 1} counter-clockwise`}
          className="min-h-9 min-w-9 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-foreground/10 text-foreground/65 hover:text-quantum cursor-pointer"
        >
          <RotateCcw size={13} />
        </button>
        <button
          type="button"
          onClick={() => onRotate(page.id, 180)}
          aria-label={`Rotate page ${page.id + 1} 180 degrees`}
          className="min-h-9 px-1.5 sm:min-h-0 text-[10px] font-mono text-foreground/60 hover:text-quantum cursor-pointer"
        >
          180°
        </button>
        <button
          type="button"
          onClick={() => onRotate(page.id, 90)}
          title="Rotate 90° CW"
          aria-label={`Rotate page ${page.id + 1} clockwise`}
          className="min-h-9 min-w-9 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-foreground/10 text-foreground/65 hover:text-quantum cursor-pointer"
        >
          <RotateCw size={13} />
        </button>
      </div>
    </div>
  );
});

export function RotateTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [thumbMap, setThumbMap] = useState<Record<number, string>>({});
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [batchDelta, setBatchDelta] = useState(90);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const activeFileRef = useRef<File | null>(null);
  const thumbUrlsRef = useRef<Map<number, string>>(new Map());
  const requestedRef = useRef<Set<number>>(new Set());
  const mountedRef = useRef(true);

  const cleanupThumbnails = useCallback(() => {
    thumbUrlsRef.current.forEach((url) => revokeBlobUrl(url));
    thumbUrlsRef.current.clear();
    requestedRef.current.clear();
    if (activeFileRef.current) {
      evictCachedPdfDocument(activeFileRef.current);
      activeFileRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupThumbnails();
    };
  }, [cleanupThumbnails]);

  const requestThumbnail = useCallback((pageId: number) => {
    const file = activeFileRef.current;
    if (!file || requestedRef.current.has(pageId) || thumbUrlsRef.current.has(pageId)) return;

    requestedRef.current.add(pageId);
    void enqueueThumbnailTask(async () => {
      if (!mountedRef.current || activeFileRef.current !== file) return;
      const { url } = await renderPdfPageThumbnailUrl(file, pageId, 0.4);
      if (!mountedRef.current || activeFileRef.current !== file) {
        revokeBlobUrl(url);
        return;
      }
      thumbUrlsRef.current.set(pageId, url);
      setThumbMap((prev) => (prev[pageId] ? prev : { ...prev, [pageId]: url }));
    }).catch(() => {
      requestedRef.current.delete(pageId);
    });
  }, []);

  const handleFiles = useCallback(
    async (incoming: File[]) => {
      const valid = incoming.filter(isPdf);
      if (!valid.length) {
        setError("Please upload one or more valid PDF files.");
        setPhase("error");
        return;
      }
      cleanupThumbnails();
      setThumbMap({});
      setFiles(valid);
      setOutputFile(null);
      setRotations({});
      if (valid.length === 1) {
        activeFileRef.current = valid[0];
        setPhase("loading");
        try {
          const metas = await getPdfPagesMetadata(valid[0]);
          if (!mountedRef.current || activeFileRef.current !== valid[0]) return;
          setPages(
            metas.map((m) => ({
              id: m.id,
              imageUrl: "",
              width: m.width,
              height: m.height,
              rotation: m.rotation,
            }))
          );
          setPhase("loaded");
        } catch {
          setError("Failed to load PDF pages.");
          setPhase("error");
        }
      } else {
        setPages([]);
        setPhase("loaded");
      }
    },
    [cleanupThumbnails]
  );

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const rotateOne = useCallback(
    (id: number, delta: number) =>
      setRotations((prev) => ({
        ...prev,
        [id]: (((prev[id] ?? 0) + delta) % 360 + 360) % 360,
      })),
    []
  );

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
        <p className="text-sm text-foreground/60">Indexing PDF pages…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          cleanupThumbnails();
          setThumbMap({});
          setPhase("upload");
          setFiles([]);
        }}
      />
    );
  }

  const renderedCount = Object.keys(thumbMap).length;

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-3 sm:px-4 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-quantum truncate max-w-[260px] sm:max-w-none">
              {files.length === 1
                ? `${files[0].name} (${pages.length} pages)`
                : `${files.length} PDF files selected (Batch Mode)`}
            </p>
            {files.length === 1 && (
              <p className="text-[11px] font-mono text-foreground/45">
                Lazy-rendered previews ({renderedCount}/{pages.length})
              </p>
            )}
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

          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                cleanupThumbnails();
                setThumbMap({});
                setPhase("upload");
                setFiles([]);
              }}
            >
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
        <div className="w-full px-2 sm:px-4">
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
        <div className="p-2 sm:p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
            {pages.map((p) => (
              <LazyRotateCard
                key={p.id}
                page={p}
                deg={rotations[p.id] ?? 0}
                thumbnailUrl={thumbMap[p.id] ?? ""}
                requestThumbnail={requestThumbnail}
                onRotate={rotateOne}
              />
            ))}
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
