"use client";

import { useState, useCallback, useRef, useEffect, memo } from "react";
import {
  Loader2,
  RotateCw,
  Copy,
  Trash2,
  FilePlus2,
  Plus,
  Check,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
} from "lucide-react";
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
  getPdfPageCount,
  renderPdfPageThumbnailUrl,
  enqueueThumbnailTask,
  evictCachedPdfDocument,
  revokeBlobUrl,
} from "../lib/pdfRenderer";
import { organizePdf, downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { OrganizerPageItem } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

const LazyOrganizerCard = memo(function LazyOrganizerCard({
  item,
  idx,
  total,
  thumbnailUrl,
  requestThumbnail,
  onDragStart,
  onDragEnter,
  onDragEnd,
  onMove,
  onRotate,
  onDuplicate,
  onRemove,
}: {
  item: OrganizerPageItem;
  idx: number;
  total: number;
  thumbnailUrl: string;
  requestThumbnail: (sourceFileId: string, sourcePageIndex: number) => void;
  onDragStart: () => void;
  onDragEnter: () => void;
  onDragEnd: () => void;
  onMove: (delta: -1 | 1) => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (item.isBlank || thumbnailUrl) return;
    const el = cardRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      requestThumbnail(item.sourceFileId, item.sourcePageIndex);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          requestThumbnail(item.sourceFileId, item.sourcePageIndex);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [item.isBlank, item.sourceFileId, item.sourcePageIndex, thumbnailUrl, requestThumbnail]);

  return (
    <div
      ref={cardRef}
      draggable
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()}
      className="rounded-xl overflow-hidden border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-quantum/50 transition-all cursor-move flex flex-col"
    >
      <div className="relative aspect-[3/4] flex items-center justify-center bg-slate-100 dark:bg-black/40 p-1.5 overflow-hidden">
        {item.isBlank ? (
          <div className="w-full h-full border border-dashed border-slate-400/50 rounded flex flex-col items-center justify-center text-[11px] font-mono text-slate-500">
            <span>Blank A4</span>
          </div>
        ) : thumbnailUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={thumbnailUrl}
            alt={`Page ${idx + 1}`}
            loading="lazy"
            decoding="async"
            style={{
              transform: `rotate(${item.rotationDelta}deg)`,
              transition: "transform 180ms ease",
            }}
            className="max-w-full max-h-full object-contain shadow-sm"
          />
        ) : (
          <div className="w-full h-full rounded bg-foreground/[0.05] dark:bg-white/[0.04] animate-pulse flex flex-col items-center justify-center gap-1.5 text-[10px] font-mono text-foreground/40">
            <Loader2 size={14} className="animate-spin opacity-60" />
            <span>P{item.sourcePageIndex + 1}</span>
          </div>
        )}
        <span className="absolute top-1.5 right-1.5 bg-black/70 text-white text-[10px] font-mono font-bold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center">
          {idx + 1}
        </span>
        {item.rotationDelta !== 0 && (
          <span className="absolute top-1.5 left-1.5 bg-quantum text-white text-[9px] font-mono font-bold rounded-full px-1.5 py-0.5">
            {item.rotationDelta}°
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-0.5 px-1 py-1 border-t border-foreground/10 dark:border-white/10 bg-background/95">
        <button
          type="button"
          onClick={() => onMove(-1)}
          disabled={idx === 0}
          title="Move left"
          aria-label={`Move page ${idx + 1} left`}
          className="min-h-9 min-w-7 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum disabled:opacity-25 cursor-pointer"
        >
          <ArrowLeft size={12} />
        </button>
        <button
          type="button"
          onClick={onRotate}
          title="Rotate 90°"
          aria-label={`Rotate page ${idx + 1} 90 degrees`}
          className="min-h-9 min-w-7 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum cursor-pointer"
        >
          <RotateCw size={12} />
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          title="Duplicate"
          aria-label={`Duplicate page ${idx + 1}`}
          className="min-h-9 min-w-7 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum cursor-pointer"
        >
          <Copy size={12} />
        </button>
        <button
          type="button"
          onClick={() => onMove(1)}
          disabled={idx === total - 1}
          title="Move right"
          aria-label={`Move page ${idx + 1} right`}
          className="min-h-9 min-w-7 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum disabled:opacity-25 cursor-pointer"
        >
          <ArrowRight size={12} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          title="Delete page"
          aria-label={`Delete page ${idx + 1}`}
          className="min-h-9 min-w-7 sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded hover:bg-crimson/15 text-foreground/50 hover:text-crimson cursor-pointer"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
});

export function OrganizeTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [items, setItems] = useState<OrganizerPageItem[]>([]);
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});
  const [primaryName, setPrimaryName] = useState("organized.pdf");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const sourceFilesRef = useRef<Map<string, File>>(new Map());
  const requestedThumbsRef = useRef<Set<string>>(new Set());
  const thumbUrlsRef = useRef<Map<string, string>>(new Map());
  const mountedRef = useRef(true);
  const dragIdx = useRef<number | null>(null);
  const overIdx = useRef<number | null>(null);

  const cleanupResources = useCallback(() => {
    thumbUrlsRef.current.forEach((url) => revokeBlobUrl(url));
    thumbUrlsRef.current.clear();
    requestedThumbsRef.current.clear();
    sourceFilesRef.current.forEach((f) => evictCachedPdfDocument(f));
    sourceFilesRef.current.clear();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupResources();
    };
  }, [cleanupResources]);

  const requestThumbnail = useCallback((sourceFileId: string, sourcePageIndex: number) => {
    const key = `${sourceFileId}:${sourcePageIndex}`;
    if (requestedThumbsRef.current.has(key) || thumbUrlsRef.current.has(key)) return;
    const f = sourceFilesRef.current.get(sourceFileId);
    if (!f) return;

    requestedThumbsRef.current.add(key);
    void enqueueThumbnailTask(async () => {
      if (!mountedRef.current || !sourceFilesRef.current.has(sourceFileId)) return;
      const { url } = await renderPdfPageThumbnailUrl(f, sourcePageIndex, 0.4);
      if (!mountedRef.current || !sourceFilesRef.current.has(sourceFileId)) {
        revokeBlobUrl(url);
        return;
      }
      thumbUrlsRef.current.set(key, url);
      setThumbMap((prev) => (prev[key] ? prev : { ...prev, [key]: url }));
    }).catch(() => {
      requestedThumbsRef.current.delete(key);
    });
  }, []);

  const appendPdf = useCallback(async (f: File, isInitial = false) => {
    if (!isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    if (isInitial) {
      setPrimaryName(f.name.replace(/\.pdf$/i, "") + "_organized.pdf");
      setPhase("loading");
    }
    try {
      const fileId = crypto.randomUUID();
      sourceFilesRef.current.set(fileId, f);
      const count = await getPdfPageCount(f);
      const newItems: OrganizerPageItem[] = Array.from({ length: count }, (_, i) => ({
        uid: crypto.randomUUID(),
        sourceFileId: fileId,
        sourcePageIndex: i,
        thumbnailUrl: "",
        rotationDelta: 0,
      }));
      setItems((prev) => [...prev, ...newItems]);
      setOutputFile(null);
      setPhase("loaded");
    } catch {
      setError("Failed to open PDF pages.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback(
    (f: File) => {
      cleanupResources();
      setThumbMap({});
      setItems([]);
      void appendPdf(f, true);
    },
    [appendPdf, cleanupResources]
  );
  useInitialFile(initialFile, onInitialFile);

  const handleSort = () => {
    if (dragIdx.current === null || overIdx.current === null) return;
    setItems((prev) => {
      const arr = [...prev];
      const [moved] = arr.splice(dragIdx.current!, 1);
      arr.splice(overIdx.current!, 0, moved);
      return arr;
    });
    dragIdx.current = null;
    overIdx.current = null;
  };

  const moveItem = useCallback((idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    setItems((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const arr = [...prev];
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return arr;
    });
  }, []);

  const rotateItem = useCallback((uid: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.uid === uid
          ? { ...it, rotationDelta: (it.rotationDelta + 90) % 360 }
          : it
      )
    );
  }, []);

  const duplicateItem = useCallback((idx: number) => {
    setItems((prev) => {
      const arr = [...prev];
      const clone: OrganizerPageItem = {
        ...arr[idx],
        uid: crypto.randomUUID(),
      };
      arr.splice(idx + 1, 0, clone);
      return arr;
    });
  }, []);

  const removeItem = useCallback((uid: string) => {
    setItems((prev) => prev.filter((it) => it.uid !== uid));
  }, []);

  const insertBlankPage = (atIndex?: number) => {
    const blank: OrganizerPageItem = {
      uid: crypto.randomUUID(),
      sourceFileId: "BLANK",
      sourcePageIndex: -1,
      thumbnailUrl: "",
      rotationDelta: 0,
      isBlank: true,
    };
    setItems((prev) => {
      if (atIndex === undefined) return [...prev, blank];
      const arr = [...prev];
      arr.splice(atIndex, 0, blank);
      return arr;
    });
  };

  const reverseOrder = () => setItems((prev) => [...prev].reverse());

  const handleSave = async () => {
    if (!items.length) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await organizePdf(sourceFilesRef.current, items, setProgress);
      downloadBlob(blob, primaryName);
      setOutputFile(blobToFile(blob, primaryName));
      setPhase("loaded");
    } catch {
      setError("Failed to organize PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Reorder, rotate, duplicate, delete, insert blank pages or merge more PDFs"
          onFiles={(files) => {
            if (files[0]) void appendPdf(files[0], true);
          }}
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
          cleanupResources();
          setThumbMap({});
          setItems([]);
          setPhase("upload");
        }}
      />
    );
  }

  const renderedCount = Object.keys(thumbMap).length;
  const uniquePdfPages = new Set(
    items.filter((i) => !i.isBlank).map((i) => `${i.sourceFileId}:${i.sourcePageIndex}`)
  ).size;

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-3 sm:px-4 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-quantum">
              {items.length} page{items.length !== 1 ? "s" : ""} in workspace
            </p>
            <p className="text-[11px] font-mono text-foreground/45">
              Drag or tap arrows to reorder · Lazy-rendered ({renderedCount}/{uniquePdfPages} previews)
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn variant="secondary" onClick={() => insertBlankPage()}>
              <FilePlus2 size={13} /> + Blank Page
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={reverseOrder}>
              <ArrowUpDown size={13} /> Reverse
            </ToolbarBtn>
            <label className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-0 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:bg-foreground/[0.08] dark:hover:bg-white/10 cursor-pointer transition-all">
              <Plus size={13} /> Insert PDF
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  files.forEach((f) => void appendPdf(f, false));
                  e.target.value = "";
                }}
              />
            </label>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleSave}
              disabled={!items.length || phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Building…
                </>
              ) : (
                <>
                  <Check size={13} /> Save PDF
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Assembling organized PDF" />
        </div>
      )}

      {outputFile && (
        <div className="w-full px-2 sm:px-4">
          <ResultBanner
            title="Organized PDF ready"
            subtitle={`${items.length} pages`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="organize-pdf"
          />
        </div>
      )}

      <div className="p-2 sm:p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-3">
          {items.map((item, idx) => {
            const key = `${item.sourceFileId}:${item.sourcePageIndex}`;
            return (
              <LazyOrganizerCard
                key={item.uid}
                item={item}
                idx={idx}
                total={items.length}
                thumbnailUrl={item.isBlank ? "" : thumbMap[key] ?? ""}
                requestThumbnail={requestThumbnail}
                onDragStart={() => {
                  dragIdx.current = idx;
                }}
                onDragEnter={() => {
                  overIdx.current = idx;
                }}
                onDragEnd={handleSort}
                onMove={(delta) => moveItem(idx, delta)}
                onRotate={() => rotateItem(item.uid)}
                onDuplicate={() => duplicateItem(idx)}
                onRemove={() => removeItem(item.uid)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
