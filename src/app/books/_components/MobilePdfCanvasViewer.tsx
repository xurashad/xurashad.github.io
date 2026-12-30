"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Loader2, RotateCcw } from "lucide-react";
import {
  evictPdfDocument,
  loadPdfDocument,
  type PdfDocumentLike,
  type PdfRenderTaskLike,
} from "../_lib/localPdfJs";

interface MobilePdfCanvasViewerProps {
  pdfUrl: string;
  downloadName: string;
  page: number;
  pageCount: number;
  isDarkEdition: boolean;
  zoom: number;
  onPageChange: (nextPage: number) => void;
}

const MAX_DPR = 2.25;
const SWIPE_MIN_X = 55;
const SWIPE_RATIO = 1.5;

export function MobilePdfCanvasViewer({
  pdfUrl,
  downloadName,
  page,
  pageCount,
  isDarkEdition,
  zoom,
  onPageChange,
}: MobilePdfCanvasViewerProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<PdfRenderTaskLike | null>(null);
  const renderSeqRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [docState, setDocState] = useState<{
    url: string;
    doc: PdfDocumentLike;
  } | null>(null);
  const [errorState, setErrorState] = useState<{
    url: string;
    message: string;
  } | null>(null);
  const [progress, setProgress] = useState(0);
  const [retryToken, setRetryToken] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [renderingPage, setRenderingPage] = useState<number | null>(null);
  const [renderedKey, setRenderedKey] = useState<string | null>(null);

  const activeDoc = docState?.url === pdfUrl ? docState.doc : null;
  const activeError = errorState?.url === pdfUrl ? errorState.message : null;
  const isDocLoading = !activeDoc && !activeError;
  const isTurning =
    renderingPage !== null &&
    renderedKey !== null &&
    renderedKey !== `${pdfUrl}:${page}:${zoom}`;

  // Observe container width for crisp responsive page fitting
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateWidth = (width: number) => {
      const rounded = Math.floor(width);
      if (rounded > 0) {
        setContainerWidth((prev) => (prev === rounded ? prev : rounded));
      }
    };

    const initTimer = window.setTimeout(() => {
      updateWidth(el.clientWidth);
    }, 0);

    if (typeof ResizeObserver === "undefined") {
      const onResize = () => updateWidth(el.clientWidth);
      window.addEventListener("resize", onResize);
      return () => {
        window.clearTimeout(initTimer);
        window.removeEventListener("resize", onResize);
      };
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        updateWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);

    return () => {
      window.clearTimeout(initTimer);
      observer.disconnect();
    };
  }, []);

  // Load (and cache) the PDF document via same-origin PDF.js
  useEffect(() => {
    let cancelled = false;
    const { promise, unsubscribe } = loadPdfDocument(pdfUrl, (loaded, total) => {
      if (cancelled) return;
      if (total > 0) {
        setProgress(Math.min(99, Math.round((loaded / total) * 100)));
      }
    });

    promise
      .then((loadedDoc) => {
        if (cancelled) return;
        setErrorState((prev) => (prev?.url === pdfUrl ? null : prev));
        setProgress(100);
        setDocState({ url: pdfUrl, doc: loadedDoc });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error
            ? err.message
            : "Could not render PDF on this device.";
        setErrorState({ url: pdfUrl, message });
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [pdfUrl, retryToken]);

  // Render the active page onto the Retina-scaled Canvas
  useEffect(() => {
    if (!activeDoc || containerWidth <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const seq = ++renderSeqRef.current;
    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // Ignore cancel failures from already-finished tasks
      }
      renderTaskRef.current = null;
    }

    const targetPage = Math.max(1, Math.min(activeDoc.numPages || pageCount, page));
    const currentKey = `${pdfUrl}:${targetPage}:${zoom}`;

    const startTimer = window.setTimeout(() => {
      if (seq !== renderSeqRef.current) return;
      setRenderingPage(targetPage);
    }, 0);

    activeDoc
      .getPage(targetPage)
      .then((pdfPage) => {
        if (seq !== renderSeqRef.current) return null;

        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const availableWidth = Math.max(240, containerWidth - 16);
        const cssScale = (availableWidth / baseViewport.width) * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

        const cssViewport = pdfPage.getViewport({ scale: cssScale });
        const renderViewport = pdfPage.getViewport({ scale: cssScale * dpr });

        const targetCanvas = canvasRef.current;
        if (!targetCanvas) return null;

        const ctx = targetCanvas.getContext("2d", { alpha: false });
        if (!ctx) return null;

        targetCanvas.width = Math.max(1, Math.floor(renderViewport.width));
        targetCanvas.height = Math.max(1, Math.floor(renderViewport.height));
        targetCanvas.style.width = `${Math.floor(cssViewport.width)}px`;
        targetCanvas.style.height = `${Math.floor(cssViewport.height)}px`;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = isDarkEdition ? "#070b1e" : "#ffffff";
        ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

        const task = pdfPage.render({
          canvasContext: ctx,
          viewport: renderViewport,
        });
        renderTaskRef.current = task;
        return task.promise;
      })
      .then(() => {
        if (seq !== renderSeqRef.current) return;
        window.clearTimeout(startTimer);
        renderTaskRef.current = null;
        setRenderingPage(null);
        setRenderedKey(currentKey);
        if (scrollRef.current && zoom <= 1.05) {
          scrollRef.current.scrollTop = 0;
        }
        // Background prefetch the next page for instant mobile paging
        if (targetPage < activeDoc.numPages) {
          activeDoc.getPage(targetPage + 1).catch(() => {});
        }
      })
      .catch((err: unknown) => {
        if (seq !== renderSeqRef.current) return;
        window.clearTimeout(startTimer);
        renderTaskRef.current = null;
        const name = (err as { name?: string } | null)?.name;
        if (name === "RenderingCancelledException") return;
        setRenderingPage(null);
        setErrorState({
          url: pdfUrl,
          message:
            err instanceof Error
              ? err.message
              : "Failed to render the selected PDF page.",
        });
      });

    return () => {
      window.clearTimeout(startTimer);
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore cancel error on unmount
        }
        renderTaskRef.current = null;
      }
    };
  }, [activeDoc, containerWidth, isDarkEdition, page, pageCount, pdfUrl, zoom]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoom > 1.05 || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoom > 1.05 || !touchStartRef.current || e.changedTouches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const end = e.changedTouches[0];
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;

    if (Math.abs(dx) > SWIPE_MIN_X && Math.abs(dx) > Math.abs(dy) * SWIPE_RATIO) {
      if (dx < 0 && page < pageCount) {
        onPageChange(page + 1);
      } else if (dx > 0 && page > 1) {
        onPageChange(page - 1);
      }
    }
  };

  const handleRetry = () => {
    evictPdfDocument(pdfUrl);
    setErrorState(null);
    setProgress(0);
    setRetryToken((n) => n + 1);
  };

  const surfaceBg = isDarkEdition ? "#070b1e" : "#e5e9f2";
  const progressLabel = progress > 0 && progress < 100 ? `${progress}%` : "";

  return (
    <div
      ref={scrollRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-full overflow-auto overscroll-contain flex flex-col items-center justify-start px-2 py-2 sm:py-3"
      style={{
        background: surfaceBg,
        touchAction: "pan-x pan-y pinch-zoom",
        WebkitOverflowScrolling: "touch",
      }}
    >
      {/* Loading Edition Cosmic Progress Overlay */}
      {isDocLoading && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center gap-3"
          style={{ background: surfaceBg }}
        >
          <Loader2
            size={28}
            className="animate-spin"
            style={{ color: isDarkEdition ? "#38bdf8" : "#4f46e5" }}
          />
          <div className="space-y-1">
            <p
              className="text-sm font-semibold"
              style={{ color: isDarkEdition ? "#e2e8f0" : "#0f172a" }}
            >
              {`Loading ${isDarkEdition ? "Dark" : "Light"} Edition…${progressLabel ? ` ${progressLabel}` : ""}`}
            </p>
            <p
              className="text-[11px] sci-mono"
              style={{ color: isDarkEdition ? "#94a3b8" : "#475569" }}
            >
              Streaming pages for smooth mobile reading
            </p>
          </div>
          <div
            className="w-56 h-1.5 rounded-full overflow-hidden"
            style={{
              background: isDarkEdition
                ? "rgba(148,163,184,0.2)"
                : "rgba(79,70,229,0.16)",
            }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(8, progress)}%`,
                background:
                  "linear-gradient(90deg, #0ea5e9 0%, #6366f1 55%, #9333ea 100%)",
              }}
            />
          </div>
        </div>
      )}

      {/* Error Fallback Card */}
      {activeError && (
        <div className="m-auto max-w-sm w-full rounded-2xl border p-5 text-center space-y-4 shadow-xl"
          style={{
            background: "var(--sci-surface)",
            borderColor: "var(--sci-border-strong)",
            color: "var(--sci-ink)",
          }}
        >
          <div className="space-y-1.5">
            <h2 className="text-sm font-bold">Unable to display PDF inline</h2>
            <p
              className="text-xs leading-relaxed"
              style={{ color: "var(--sci-ink-soft)" }}
            >
              {activeError}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
              style={{
                background: "var(--sci-surface-alt)",
                borderColor: "var(--sci-border-strong)",
                color: "var(--sci-ink)",
              }}
            >
              <RotateCcw size={13} />
              Retry Reader
            </button>
            <a
              href={`${pdfUrl}#page=${page}&view=FitH`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              style={{
                background: "var(--sci-surface-alt)",
                borderColor: "var(--sci-border)",
                color: "var(--sci-cyan)",
              }}
            >
              <ExternalLink size={13} />
              Open PDF
            </a>
            <a
              href={pdfUrl}
              download={downloadName}
              className="inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white"
              style={{
                background:
                  "linear-gradient(135deg, #0ea5e9 0%, #6366f1 55%, #9333ea 100%)",
              }}
            >
              <Download size={13} />
              Download PDF
            </a>
          </div>
        </div>
      )}

      {/* Subtle Page-Turn Indicator */}
      {!isDocLoading && !activeError && isTurning && (
        <div
          className="fixed top-24 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] sci-mono shadow-lg pointer-events-none"
          style={{
            background: isDarkEdition
              ? "rgba(10,16,40,0.88)"
              : "rgba(255,255,255,0.92)",
            borderColor: isDarkEdition
              ? "rgba(56,189,248,0.4)"
              : "rgba(99,102,241,0.35)",
            color: isDarkEdition ? "#e2e8f0" : "#1e293b",
          }}
        >
          <Loader2 size={12} className="animate-spin" />
          <span>{`p. ${renderingPage}`}</span>
        </div>
      )}

      {/* Active Page Canvas */}
      <canvas
        ref={canvasRef}
        className={`block rounded-md shadow-xl transition-opacity duration-150 ${
          isDocLoading || activeError ? "opacity-0" : "opacity-100"
        } ${zoom > 1.05 ? "mx-0" : "mx-auto"}`}
        style={{
          background: isDarkEdition ? "#070b1e" : "#ffffff",
        }}
        aria-label={`PDF page ${page} of ${pageCount}`}
      />
    </div>
  );
}
