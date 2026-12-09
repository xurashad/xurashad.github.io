"use client";

import { useState, useCallback, useRef } from "react";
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
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import { organizePdf, downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { OrganizerPageItem } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function OrganizeTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [items, setItems] = useState<OrganizerPageItem[]>([]);
  const [primaryName, setPrimaryName] = useState("organized.pdf");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const sourceFilesRef = useRef<Map<string, File>>(new Map());
  const dragIdx = useRef<number | null>(null);
  const overIdx = useRef<number | null>(null);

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
      const rendered = await renderPdfThumbnails(f, { scale: 0.4 });
      const newItems: OrganizerPageItem[] = rendered.map((p) => ({
        uid: crypto.randomUUID(),
        sourceFileId: fileId,
        sourcePageIndex: p.id,
        thumbnailUrl: p.imageUrl,
        rotationDelta: 0,
      }));
      setItems((prev) => [...prev, ...newItems]);
      setOutputFile(null);
      setPhase("loaded");
    } catch {
      setError("Failed to render PDF pages.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback(
    (f: File) => {
      sourceFilesRef.current.clear();
      setItems([]);
      void appendPdf(f, true);
    },
    [appendPdf]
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

  const moveItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    setItems((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const arr = [...prev];
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return arr;
    });
  };

  const rotateItem = (uid: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.uid === uid
          ? { ...it, rotationDelta: (it.rotationDelta + 90) % 360 }
          : it
      )
    );
  };

  const duplicateItem = (idx: number) => {
    setItems((prev) => {
      const arr = [...prev];
      const clone: OrganizerPageItem = {
        ...arr[idx],
        uid: crypto.randomUUID(),
      };
      arr.splice(idx + 1, 0, clone);
      return arr;
    });
  };

  const removeItem = (uid: string) => {
    setItems((prev) => prev.filter((it) => it.uid !== uid));
  };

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
        <p className="text-sm text-foreground/60">Loading PDF pages…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          sourceFilesRef.current.clear();
          setItems([]);
          setPhase("upload");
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
              {items.length} page{items.length !== 1 ? "s" : ""} in workspace
            </p>
            <p className="text-[11px] font-mono text-foreground/45">
              Drag cards to reorder · Rotate, duplicate, or insert pages
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn variant="secondary" onClick={() => insertBlankPage()}>
              <FilePlus2 size={13} /> + Blank Page
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={reverseOrder}>
              <ArrowUpDown size={13} /> Reverse Order
            </ToolbarBtn>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:bg-foreground/[0.08] dark:hover:bg-white/10 cursor-pointer transition-all">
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
                  <Check size={13} /> Save Organized PDF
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
        <div className="max-w-7xl mx-auto px-4">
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

      <div className="p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-3">
          {items.map((item, idx) => (
            <div
              key={item.uid}
              draggable
              onDragStart={() => {
                dragIdx.current = idx;
              }}
              onDragEnter={() => {
                overIdx.current = idx;
              }}
              onDragEnd={handleSort}
              onDragOver={(e) => e.preventDefault()}
              className="rounded-xl overflow-hidden border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-quantum/50 transition-all cursor-move flex flex-col"
            >
              <div className="relative aspect-[3/4] flex items-center justify-center bg-slate-100 dark:bg-black/40 p-1.5 overflow-hidden">
                {item.isBlank ? (
                  <div className="w-full h-full border border-dashed border-slate-400/50 rounded flex flex-col items-center justify-center text-[11px] font-mono text-slate-500">
                    <span>Blank A4</span>
                  </div>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={item.thumbnailUrl}
                    alt={`Page ${idx + 1}`}
                    style={{
                      transform: `rotate(${item.rotationDelta}deg)`,
                      transition: "transform 180ms ease",
                    }}
                    className="max-w-full max-h-full object-contain shadow-sm"
                  />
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

              <div className="flex items-center justify-between gap-0.5 px-1.5 py-1.5 border-t border-foreground/10 dark:border-white/10 bg-background/95">
                <button
                  type="button"
                  onClick={() => moveItem(idx, -1)}
                  disabled={idx === 0}
                  title="Move left"
                  className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum disabled:opacity-25 cursor-pointer"
                >
                  <ArrowLeft size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => rotateItem(item.uid)}
                  title="Rotate 90°"
                  className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum cursor-pointer"
                >
                  <RotateCw size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateItem(idx)}
                  title="Duplicate"
                  className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum cursor-pointer"
                >
                  <Copy size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, 1)}
                  disabled={idx === items.length - 1}
                  title="Move right"
                  className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum disabled:opacity-25 cursor-pointer"
                >
                  <ArrowRight size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(item.uid)}
                  title="Delete page"
                  className="p-1 rounded hover:bg-crimson/15 text-foreground/50 hover:text-crimson cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
