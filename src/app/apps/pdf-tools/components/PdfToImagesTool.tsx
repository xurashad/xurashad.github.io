"use client";

import { useState, useCallback, useEffect } from "react";
import { Loader2, Archive, Images, Download, Plus } from "lucide-react";
import {
  DropZone,
  PageThumbnail,
  ToolbarBtn,
  SelectField,
  RangeSlider,
  ErrorBox,
  ProgressBar,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import {
  renderPdfThumbnails,
  exportPagesToZip,
  renderPdfPageToCanvas,
  extractEmbeddedImages,
  type ExtractedEmbeddedImage,
} from "../lib/pdfRenderer";
import {
  parsePageRanges,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { PdfPage, ImageFormat } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PdfToImagesTool({
  onBack,
  initialFile,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [tab, setTab] = useState<"pages" | "embedded">("pages");
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [embeddedImages, setEmbeddedImages] = useState<ExtractedEmbeddedImage[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState("");
  const [format, setFormat] = useState<ImageFormat>("jpeg");
  const [dpi, setDpi] = useState<72 | 150 | 300>(150);
  const [quality, setQuality] = useState(92);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setEmbeddedImages([]);
    setPhase("loading");
    try {
      setPages(await renderPdfThumbnails(f));
      setSelected(new Set());
      setPhase("loaded");
    } catch {
      setError("Failed to render the PDF. It may be corrupted or password-protected.");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    if (initialFile) void handleFiles([initialFile]);
  }, [initialFile, handleFiles]);

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const applyRange = () => {
    setSelected(new Set(parsePageRanges(rangeInput, pages.length)));
  };

  const handleDownloadPages = async () => {
    if (!file) return;
    const indices =
      selected.size > 0
        ? Array.from(selected).sort((a, b) => a - b)
        : pages.map((p) => p.id);
    setPhase("processing");
    setProgress(0);
    try {
      const scale = dpi / 72;
      const q = quality / 100;
      if (indices.length === 1) {
        const { canvas } = await renderPdfPageToCanvas(file, indices[0], scale);
        const mime = `image/${format}`;
        const ext = format === "jpeg" ? "jpg" : format;
        const blob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, mime, q)
        );
        if (blob) {
          const outName = `${file.name.replace(/\.pdf$/i, "")}_page_${indices[0] + 1}.${ext}`;
          downloadBlob(blob, outName);
          setOutputFile(blobToFile(blob, outName));
        }
      } else {
        const blob = await exportPagesToZip(file, indices, format, setProgress, {
          scale,
          quality: q,
        });
        const suffix = selected.size > 0 ? "_selected" : "_all";
        const outName = `${file.name.replace(/\.pdf$/i, "")}${suffix}_images.zip`;
        downloadBlob(blob, outName);
        setOutputFile(blobToFile(blob, outName));
      }
      setPhase("loaded");
    } catch {
      setError("Failed to export images. Try again.");
      setPhase("error");
    }
  };

  const handleExtractEmbedded = async () => {
    if (!file) return;
    setTab("embedded");
    setPhase("processing");
    setProgress(0);
    try {
      const found = await extractEmbeddedImages(file, setProgress);
      setEmbeddedImages(found);
      setPhase("loaded");
    } catch {
      setError("Failed to scan embedded images.");
      setPhase("error");
    }
  };

  const downloadAllEmbedded = async () => {
    if (!file || !embeddedImages.length) return;
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    embeddedImages.forEach((img, idx) => {
      zip.file(
        `embedded_p${img.pageIndex + 1}_${idx + 1}.${img.ext}`,
        img.blob
      );
    });
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const outName = `${file.name.replace(/\.pdf$/i, "")}_embedded_images.zip`;
    downloadBlob(zipBlob, outName);
    setOutputFile(blobToFile(zipBlob, outName));
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Convert pages to JPG/PNG/WEBP or extract embedded bitmap images"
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
          setFile(null);
        }}
      />
    );
  }

  const isProcessing = phase === "processing";

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("pages")}
              className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                tab === "pages"
                  ? "bg-quantum/15 border-quantum/45 text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              Pages → Images ({pages.length})
            </button>
            <button
              type="button"
              onClick={handleExtractEmbedded}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                tab === "embedded"
                  ? "bg-quantum/15 border-quantum/45 text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              <Images size={13} /> Extract Embedded Images
            </button>
          </div>

          {tab === "pages" && (
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <ToolbarBtn
                variant="secondary"
                onClick={() => setSelected(new Set(pages.map((p) => p.id)))}
              >
                All
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => setSelected(new Set())}>
                None
              </ToolbarBtn>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applyRange();
                }}
                className="flex gap-1"
              >
                <input
                  type="text"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  placeholder="e.g. 1-5, 8"
                  className="text-xs px-2 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-foreground/85 focus:outline-none focus:border-quantum/45 w-24"
                />
                <ToolbarBtn variant="secondary" type="submit">
                  Apply
                </ToolbarBtn>
              </form>
              <SelectField
                label="Format"
                value={format}
                onChange={(e) => setFormat(e.target.value as ImageFormat)}
              >
                <option value="jpeg">JPG</option>
                <option value="png">PNG</option>
                <option value="webp">WEBP</option>
              </SelectField>
              <SelectField
                label="DPI"
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value) as 72 | 150 | 300)}
              >
                <option value={72}>72 DPI</option>
                <option value={150}>150 DPI</option>
                <option value={300}>300 DPI</option>
              </SelectField>
              {format !== "png" && (
                <div className="w-28">
                  <RangeSlider
                    label="Quality"
                    min={40}
                    max={100}
                    value={quality}
                    unit="%"
                    onChange={setQuality}
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
              <Plus size={13} /> New
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            {tab === "pages" ? (
              <ToolbarBtn
                variant="primary"
                onClick={handleDownloadPages}
                disabled={isProcessing || !pages.length}
              >
                {isProcessing ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Exporting…
                  </>
                ) : (
                  <>
                    <Archive size={13} />{" "}
                    {selected.size === 1 ? "Download Image" : "Export ZIP"}
                  </>
                )}
              </ToolbarBtn>
            ) : (
              <ToolbarBtn
                variant="primary"
                onClick={downloadAllEmbedded}
                disabled={isProcessing || embeddedImages.length === 0}
              >
                <Archive size={13} /> Download All ({embeddedImages.length})
              </ToolbarBtn>
            )}
          </div>
        </div>
      </div>

      {isProcessing && (
        <div className="flex justify-center">
          <ProgressBar
            pct={progress}
            label={tab === "embedded" ? "Scanning embedded images" : "Rendering images"}
          />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto w-full px-4">
          <ResultBanner
            title="Images exported successfully"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
          />
        </div>
      )}

      <div className="p-4 sm:p-6">
        {tab === "pages" ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2.5">
            {pages.map((p) => (
              <PageThumbnail
                key={p.id}
                page={p}
                isSelected={selected.has(p.id)}
                onSelect={toggle}
              />
            ))}
          </div>
        ) : embeddedImages.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {embeddedImages.map((img, idx) => (
              <div
                key={img.id}
                className="rounded-xl overflow-hidden border border-foreground/12 dark:border-white/10 bg-white dark:bg-slate-900 flex flex-col"
              >
                <div className="aspect-square bg-slate-100 dark:bg-black/40 p-2 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.dataUrl}
                    alt={`Embedded ${idx + 1}`}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="px-2.5 py-2 flex items-center justify-between text-[11px] border-t border-foreground/10 dark:border-white/10">
                  <span className="font-mono text-foreground/60">
                    p{img.pageIndex + 1} · {img.width}×{img.height}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        img.blob,
                        `embedded_p${img.pageIndex + 1}_${idx + 1}.${img.ext}`
                      )
                    }
                    className="text-quantum hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={11} /> Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          !isProcessing && (
            <div className="glass-card p-8 text-center text-xs text-foreground/55 max-w-lg mx-auto">
              No standalone embedded raster images were found in this PDF. Use the{" "}
              <strong>Pages → Images</strong> tab to render full pages as images instead.
            </div>
          )
        )}
      </div>
    </div>
  );
}
