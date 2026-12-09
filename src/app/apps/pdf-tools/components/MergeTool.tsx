"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  GripVertical,
  Trash2,
  FileText,
  Loader2,
  ChevronRight,
  Plus,
  ArrowUp,
  ArrowDown,
  ArrowDownAZ,
} from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import {
  mergePdfs,
  downloadBlob,
  blobToFile,
  formatFileSize,
} from "../lib/pdfOperations";
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import type { MergePdfItem } from "../lib/types";

type Phase = "upload" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function MergeTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [pdfFiles, setPdfFiles] = useState<MergePdfItem[]>([]);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const dragIdx = useRef<number | null>(null);
  const overIdx = useRef<number | null>(null);

  const addFiles = useCallback(async (files: File[]) => {
    const valid = files.filter(isPdf);
    if (!valid.length) {
      setError("No valid PDF files found.");
      setPhase("error");
      return;
    }

    const newItems: MergePdfItem[] = valid.map((f) => ({
      id: crypto.randomUUID(),
      file: f,
    }));

    setPdfFiles((prev) => [...prev, ...newItems]);
    setOutputFile(null);
    setPhase("ready");

    // Populate page count + first-page thumbnail asynchronously
    for (const item of newItems) {
      try {
        const thumbs = await renderPdfThumbnails(item.file, { scale: 0.25, maxPages: 1 });
        const { getPdfPageCount } = await import("../lib/pdfRenderer");
        const count = await getPdfPageCount(item.file);
        setPdfFiles((prev) =>
          prev.map((p) =>
            p.id === item.id
              ? {
                  ...p,
                  pageCount: count,
                  thumbnailUrl: thumbs[0]?.imageUrl,
                }
              : p
          )
        );
      } catch {
        // leave thumbnail blank if passworded or slow
      }
    }
  }, []);

  useEffect(() => {
    if (initialFile) {
      void addFiles([initialFile]);
    }
  }, [initialFile, addFiles]);

  const removeFile = (id: string) =>
    setPdfFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (!next.length) setPhase("upload");
      return next;
    });

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    setPdfFiles((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const arr = [...prev];
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return arr;
    });
  };

  const sortByName = () => {
    setPdfFiles((prev) =>
      [...prev].sort((a, b) => a.file.name.localeCompare(b.file.name))
    );
  };

  const handleSort = () => {
    if (dragIdx.current === null || overIdx.current === null) return;
    setPdfFiles((prev) => {
      const arr = [...prev];
      const [item] = arr.splice(dragIdx.current!, 1);
      arr.splice(overIdx.current!, 0, item);
      return arr;
    });
    dragIdx.current = null;
    overIdx.current = null;
  };

  const handleMerge = async () => {
    if (pdfFiles.length < 2) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await mergePdfs(
        pdfFiles.map((f) => f.file),
        setProgress
      );
      const outName = "merged_document.pdf";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to merge PDFs. Ensure none of the files are password-protected.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          multiple
          label="PDF files only · select 2 or more files"
          hint="Drag to reorder or add files one by one"
          onFiles={addFiles}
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
          setPdfFiles([]);
          setOutputFile(null);
        }}
      />
    );
  }

  const isProcessing = phase === "processing";
  const totalPagesKnown = pdfFiles.reduce((acc, f) => acc + (f.pageCount ?? 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-sm font-bold text-quantum">
              {pdfFiles.length} PDF{pdfFiles.length !== 1 ? "s" : ""} queued
            </p>
            <p className="text-[11px] font-mono text-foreground/45">
              {totalPagesKnown > 0 ? `${totalPagesKnown} total pages · ` : ""}Drag or use arrows to reorder
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <ToolbarBtn variant="secondary" onClick={sortByName} disabled={pdfFiles.length < 2}>
              <ArrowDownAZ size={13} /> Sort A–Z
            </ToolbarBtn>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:bg-foreground/[0.08] dark:hover:bg-white/10 cursor-pointer transition-all">
              <Plus size={13} /> Add PDFs
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  const f = Array.from(e.target.files ?? []);
                  if (f.length) void addFiles(f);
                  e.target.value = "";
                }}
              />
            </label>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleMerge}
              disabled={pdfFiles.length < 2 || isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Merging…
                </>
              ) : (
                <>
                  <ChevronRight size={13} /> Merge {pdfFiles.length} PDFs
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {isProcessing && (
        <div className="flex justify-center py-2">
          <ProgressBar pct={progress} label="Merging documents" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-3xl w-full mx-auto px-4">
          <ResultBanner
            title="PDFs merged successfully"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="merge-pdf"
          />
        </div>
      )}

      <div className="p-2 sm:p-4">
        <div className="flex flex-col gap-2.5 max-w-3xl mx-auto">
          {pdfFiles.map((pdf, idx) => (
            <div
              key={pdf.id}
              draggable
              onDragStart={() => {
                dragIdx.current = idx;
              }}
              onDragEnter={() => {
                overIdx.current = idx;
              }}
              onDragEnd={handleSort}
              onDragOver={(e) => e.preventDefault()}
              className="glass-card flex items-center gap-3 p-3 cursor-move hover:border-quantum/35 transition-colors group"
            >
              <GripVertical size={16} className="text-foreground/30 shrink-0" />
              <span className="text-xs font-mono font-bold text-quantum w-5 shrink-0 text-center">
                {idx + 1}
              </span>

              {pdf.thumbnailUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={pdf.thumbnailUrl}
                  alt=""
                  className="w-9 h-12 object-cover rounded border border-foreground/12 dark:border-white/10 bg-white shrink-0"
                />
              ) : (
                <div className="w-9 h-12 rounded border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] flex items-center justify-center shrink-0">
                  <FileText size={16} className="text-crimson/75" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground/85 truncate" title={pdf.file.name}>
                  {pdf.file.name}
                </p>
                <p className="text-[11px] font-mono text-foreground/45">
                  {formatFileSize(pdf.file.size)}
                  {pdf.pageCount !== undefined ? ` · ${pdf.pageCount} page${pdf.pageCount !== 1 ? "s" : ""}` : ""}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveItem(idx, -1)}
                  disabled={idx === 0}
                  title="Move up"
                  className="p-1.5 rounded-lg border border-foreground/10 dark:border-white/10 text-foreground/55 hover:text-quantum disabled:opacity-25 cursor-pointer"
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, 1)}
                  disabled={idx === pdfFiles.length - 1}
                  title="Move down"
                  className="p-1.5 rounded-lg border border-foreground/10 dark:border-white/10 text-foreground/55 hover:text-quantum disabled:opacity-25 cursor-pointer"
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => removeFile(pdf.id)}
                  title="Remove"
                  className="p-1.5 rounded-lg border border-foreground/10 dark:border-white/10 text-foreground/45 hover:text-crimson cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {pdfFiles.length < 2 && (
          <p className="text-center text-xs text-foreground/45 mt-4">
            Add at least one more PDF file to enable merging.
          </p>
        )}
      </div>
    </div>
  );
}
