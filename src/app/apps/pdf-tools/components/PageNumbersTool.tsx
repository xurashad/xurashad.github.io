"use client";

import { useState, useCallback } from "react";
import { Loader2, Hash, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  InputField,
  RangeSlider,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { renderPdfPageToDataUrl, getPdfPageCount } from "../lib/pdfRenderer";
import {
  addPageNumbers,
  formatPageNumberLabel,
  downloadBlob,
  blobToFile,
  type PageNumberFormat,
  type PageNumberPosition,
} from "../lib/pdfOperations";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

const POSITIONS: Array<{ id: PageNumberPosition; label: string }> = [
  { id: "top-left", label: "Top Left" },
  { id: "top-center", label: "Top Center" },
  { id: "top-right", label: "Top Right" },
  { id: "bottom-left", label: "Bottom Left" },
  { id: "bottom-center", label: "Bottom Center" },
  { id: "bottom-right", label: "Bottom Right" },
];

export function PageNumbersTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pageDims, setPageDims] = useState({ w: 595, h: 842 });

  const [position, setPosition] = useState<PageNumberPosition>("bottom-center");
  const [facingMirror, setFacingMirror] = useState(false);
  const [format, setFormat] = useState<PageNumberFormat>("n-of-total");
  const [startNumber, setStartNumber] = useState(1);
  const [rangeInput, setRangeInput] = useState("");
  const [fontFamily, setFontFamily] = useState<"Helvetica" | "TimesRoman" | "Courier">("Helvetica");
  const [bold, setBold] = useState(false);
  const [fontSize, setFontSize] = useState(12);
  const [color, setColor] = useState("#0f172a");
  const [opacity, setOpacity] = useState(90);
  const [marginPt, setMarginPt] = useState(24);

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
    setPhase("loading");
    try {
      const count = await getPdfPageCount(f);
      const p1 = await renderPdfPageToDataUrl(f, 0, 1.2);
      setPageCount(count);
      setPreviewUrl(p1.dataUrl);
      setPageDims({ w: p1.baseWidth, h: p1.baseHeight });
      setPhase("ready");
    } catch {
      setError("Failed to render PDF preview.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleApply = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await addPageNumbers(
        file,
        {
          position,
          facingMirror,
          format,
          startNumber,
          rangeInput,
          fontFamily,
          bold,
          fontSize,
          color,
          opacity: opacity / 100,
          marginPt,
        },
        setProgress
      );
      const outName = `${file.name.replace(/\.pdf$/i, "")}_numbered.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to add page numbers.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Live preview with customizable positions, Roman numerals, margins, and fonts"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Rendering page preview…</p>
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

  const sampleText = formatPageNumberLabel(
    startNumber,
    startNumber + pageCount - 1,
    format
  );

  const previewPosStyle: React.CSSProperties = {
    position: "absolute",
    top: position.startsWith("top") ? `${(marginPt / pageDims.h) * 100}%` : undefined,
    bottom: position.startsWith("bottom") ? `${(marginPt / pageDims.h) * 100}%` : undefined,
    left: position.endsWith("-left")
      ? `${(marginPt / pageDims.w) * 100}%`
      : position.endsWith("-center")
        ? "50%"
        : undefined,
    right: position.endsWith("-right")
      ? `${(marginPt / pageDims.w) * 100}%`
      : undefined,
    transform: position.endsWith("-center") ? "translateX(-50%)" : undefined,
    color,
    opacity: opacity / 100,
    fontSize: `${Math.max(10, fontSize)}px`,
    fontWeight: bold ? 700 : 400,
    fontFamily:
      fontFamily === "TimesRoman"
        ? "Georgia, serif"
        : fontFamily === "Courier"
          ? "monospace"
          : "sans-serif",
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
          <p className="text-xs font-mono text-foreground/50">{pageCount} pages</p>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
          <ToolbarBtn
            variant="primary"
            onClick={handleApply}
            disabled={phase === "processing"}
          >
            {phase === "processing" ? (
              <>
                <Loader2 size={13} className="animate-spin" /> Numbering…
              </>
            ) : (
              <>
                <Hash size={13} /> Add Page Numbers
              </>
            )}
          </ToolbarBtn>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Stamping page numbers" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="Page numbers added"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="add-page-numbers"
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <SectionCard title="Position">
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPosition(p.id)}
                  className={`text-[11px] font-medium py-2 px-2 rounded-lg border cursor-pointer transition-all ${
                    position === p.id
                      ? "bg-quantum/15 border-quantum text-quantum font-bold"
                      : "border-foreground/12 dark:border-white/10 text-foreground/70"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <ToggleSwitch
              label="Mirror on facing pages"
              checked={facingMirror}
              onChange={setFacingMirror}
              hint="Swaps Left/Right on even-numbered pages for book printing."
            />
          </SectionCard>

          <SectionCard title="Format & Typography">
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Format"
                value={format}
                onChange={(e) => setFormat(e.target.value as PageNumberFormat)}
              >
                <option value="n">1, 2, 3</option>
                <option value="page-n">Page 1, Page 2</option>
                <option value="n-of-total">1 / {pageCount}</option>
                <option value="page-n-of-total">Page 1 of {pageCount}</option>
                <option value="dash-n-dash">- 1 -</option>
                <option value="roman">Roman (i, ii, iii)</option>
              </SelectField>
              <InputField
                label="Start Number"
                type="number"
                value={startNumber}
                onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value) || 1))}
              />
              <SelectField
                label="Font"
                value={fontFamily}
                onChange={(e) =>
                  setFontFamily(e.target.value as "Helvetica" | "TimesRoman" | "Courier")
                }
              >
                <option value="Helvetica">Helvetica</option>
                <option value="TimesRoman">Times Roman</option>
                <option value="Courier">Courier</option>
              </SelectField>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                  Color
                </span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-full rounded-lg border border-foreground/15 dark:border-white/12 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            <InputField
              label="Pages to number (blank = all, e.g. 2-end)"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder={`1-${pageCount}`}
            />

            <div className="grid grid-cols-3 gap-3 pt-1">
              <RangeSlider label="Size" min={8} max={28} unit="pt" value={fontSize} onChange={setFontSize} />
              <RangeSlider label="Margin" min={8} max={72} unit="pt" value={marginPt} onChange={setMarginPt} />
              <RangeSlider label="Opacity" min={20} max={100} unit="%" value={opacity} onChange={setOpacity} />
            </div>

            <ToggleSwitch label="Bold text" checked={bold} onChange={setBold} />
          </SectionCard>
        </div>

        <div className="lg:col-span-7">
          <SectionCard title="Live Page 1 Preview">
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-4 rounded-xl">
              <div className="relative inline-block shadow-xl rounded overflow-hidden bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Page 1 preview"
                  className="max-h-[540px] w-auto block"
                />
                <span style={previewPosStyle} className="pointer-events-none select-none">
                  {sampleText}
                </span>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
