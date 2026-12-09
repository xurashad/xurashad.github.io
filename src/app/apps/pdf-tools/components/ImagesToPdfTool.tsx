"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  Loader2,
  GripVertical,
  Trash2,
  ChevronRight,
  Plus,
  RotateCw,
} from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  SelectField,
  ErrorBox,
  ProgressBar,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import { imagesToPdf, downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { ImageFileItem, PageSize, Orientation, MarginSize } from "../lib/types";

type Phase = "upload" | "ready" | "processing" | "error";

export function ImagesToPdfTool({ onBack, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [images, setImages] = useState<ImageFileItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [margin, setMargin] = useState<MarginSize>("small");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const dragIdx = useRef<number | null>(null);
  const overIdx = useRef<number | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const addFiles = useCallback((files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith("image/"));
    if (!valid.length) {
      setError("No valid image files found.");
      setPhase("error");
      return;
    }
    const items: ImageFileItem[] = valid.map((f) => {
      const previewUrl = URL.createObjectURL(f);
      previewUrlsRef.current.add(previewUrl);
      return {
        id: crypto.randomUUID(),
        file: f,
        previewUrl,
        rotation: 0,
      };
    });
    setImages((prev) => [...prev, ...items]);
    setOutputFile(null);
    setPhase("ready");
  }, []);

  const removeImage = (id: string) =>
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      const next = prev.filter((img) => img.id !== id);
      if (!next.length) setPhase("upload");
      return next;
    });

  const rotateImage = (id: string) =>
    setImages((prev) =>
      prev.map((img) =>
        img.id === id
          ? { ...img, rotation: ((img.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
          : img
      )
    );

  const handleSort = () => {
    if (dragIdx.current === null || overIdx.current === null) return;
    setImages((prev) => {
      const arr = [...prev];
      const [item] = arr.splice(dragIdx.current!, 1);
      arr.splice(overIdx.current!, 0, item);
      return arr;
    });
    dragIdx.current = null;
    overIdx.current = null;
  };

  const handleCreate = async () => {
    if (!images.length) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await imagesToPdf(
        images,
        pageSize,
        orientation,
        margin,
        setProgress
      );
      const outName = "converted_images.pdf";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to create PDF from images.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <DropZone
          accept="image/*"
          multiple
          label="JPG, PNG, WEBP, GIF, BMP, and other image formats"
          hint="Multiple images supported — drag to reorder, rotate, and adjust margins"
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
          setImages([]);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 flex-wrap">
          <div className="text-sm font-bold text-quantum shrink-0">
            {images.length} image{images.length !== 1 ? "s" : ""} — drag to reorder
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-center">
            <SelectField
              label="Page size"
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as PageSize)}
            >
              <option value="a4">A4</option>
              <option value="letter">US Letter</option>
              <option value="legal">US Legal</option>
              <option value="fit">Fit image</option>
            </SelectField>
            <SelectField
              label="Orientation"
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as Orientation)}
              disabled={pageSize === "fit"}
            >
              <option value="auto">Auto</option>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </SelectField>
            <SelectField
              label="Margin"
              value={margin}
              onChange={(e) => setMargin(e.target.value as MarginSize)}
              disabled={pageSize === "fit"}
            >
              <option value="none">None</option>
              <option value="small">Small</option>
              <option value="big">Large</option>
            </SelectField>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-center">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:bg-foreground/[0.08] dark:hover:bg-white/10 cursor-pointer transition-all">
              <Plus size={13} /> Add more
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const f = Array.from(e.target.files ?? []);
                  if (f.length) addFiles(f);
                  e.target.value = "";
                }}
              />
            </label>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleCreate}
              disabled={!images.length || phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Creating…
                </>
              ) : (
                <>
                  <ChevronRight size={13} /> Convert to PDF
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Embedding images into PDF" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto w-full px-4">
          <ResultBanner
            title="Images converted to PDF"
            subtitle={`${images.length} image(s)`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="jpg-to-pdf"
          />
        </div>
      )}

      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
          {images.map((img, idx) => (
            <div
              key={img.id}
              draggable
              onDragStart={() => {
                dragIdx.current = idx;
              }}
              onDragEnter={() => {
                overIdx.current = idx;
              }}
              onDragEnd={handleSort}
              onDragOver={(e) => e.preventDefault()}
              className="relative rounded-xl overflow-hidden border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-quantum/50 cursor-move group transition-all flex flex-col"
            >
              <div className="aspect-[3/4] w-full flex items-center justify-center bg-slate-100 dark:bg-black/40 p-1 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.previewUrl}
                  alt={img.file.name}
                  style={{
                    transform: `rotate(${img.rotation}deg)`,
                    transition: "transform 180ms ease",
                  }}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="absolute top-1.5 right-1.5 bg-black/70 text-white text-[10px] font-mono font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {idx + 1}
              </div>
              <div className="flex items-center justify-between px-2 py-1.5 border-t border-foreground/10 dark:border-white/10 bg-background/95">
                <GripVertical size={12} className="text-foreground/35" />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => rotateImage(img.id)}
                    title="Rotate 90°"
                    className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-quantum cursor-pointer"
                  >
                    <RotateCw size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    title="Remove"
                    className="p-1 rounded hover:bg-crimson/15 text-foreground/50 hover:text-crimson cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
