"use client";

import { useState, useCallback } from "react";
import { Loader2, Stamp, Plus } from "lucide-react";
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
  addWatermark,
  downloadBlob,
  blobToFile,
  type WatermarkPosition,
} from "../lib/pdfOperations";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

const GRID_POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: "top-left", label: "↖" },
  { id: "top-center", label: "↑" },
  { id: "top-right", label: "↗" },
  { id: "middle-left", label: "←" },
  { id: "center", label: "●" },
  { id: "middle-right", label: "→" },
  { id: "bottom-left", label: "↙" },
  { id: "bottom-center", label: "↓" },
  { id: "bottom-right", label: "↘" },
];

export function WatermarkTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [previewUrl, setPreviewUrl] = useState("");

  const [kind, setKind] = useState<"text" | "image">("text");
  const [text, setText] = useState("CONFIDENTIAL");
  const [fontFamily, setFontFamily] = useState<"Helvetica" | "TimesRoman" | "Courier">("Helvetica");
  const [bold, setBold] = useState(true);
  const [fontSize, setFontSize] = useState(42);
  const [color, setColor] = useState("#dc143c");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [imageScale, setImageScale] = useState(35);
  const [position, setPosition] = useState<WatermarkPosition>("center");
  const [rotation, setRotation] = useState(-35);
  const [opacity, setOpacity] = useState(30);
  const [rangeInput, setRangeInput] = useState("");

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
      setPhase("ready");
    } catch {
      setError("Failed to render PDF preview.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleWatermarkImage = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => setImageDataUrl(String(reader.result));
    reader.readAsDataURL(f);
  };

  const handleApply = async () => {
    if (!file) return;
    if (kind === "image" && !imageDataUrl) {
      setError("Please upload a watermark image first.");
      return;
    }
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await addWatermark(
        file,
        {
          kind,
          text,
          fontFamily,
          bold,
          fontSize,
          color,
          imageDataUrl,
          imageScale: imageScale / 100,
          position,
          rotation,
          opacity: opacity / 100,
          rangeInput,
        },
        setProgress
      );
      const outName = `${file.name.replace(/\.pdf$/i, "")}_watermarked.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to apply watermark.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Stamp text or logo watermarks with live preview, transparency, rotation, and tiled mosaic"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Loading PDF preview…</p>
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

  const getOverlayPosition = (): React.CSSProperties => {
    if (position === "tiled") {
      return { inset: 0 };
    }
    return {
      top: position.startsWith("top") ? "8%" : position.startsWith("bottom") ? undefined : "50%",
      bottom: position.startsWith("bottom") ? "8%" : undefined,
      left: position.includes("left") ? "8%" : position.includes("right") ? undefined : "50%",
      right: position.includes("right") ? "8%" : undefined,
      transform: `translate(${
        position.includes("left") || position.includes("right") ? "0" : "-50%"
      }, ${position.startsWith("top") || position.startsWith("bottom") ? "0" : "-50%"}) rotate(${-rotation}deg)`,
    };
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
                <Loader2 size={13} className="animate-spin" /> Stamping…
              </>
            ) : (
              <>
                <Stamp size={13} /> Apply Watermark
              </>
            )}
          </ToolbarBtn>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Stamping watermark across pages" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="Watermark applied"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="add-watermark"
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <SectionCard title="Watermark Type">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setKind("text")}
                className={`text-xs font-semibold py-2 rounded-xl border cursor-pointer ${
                  kind === "text"
                    ? "bg-quantum/15 border-quantum text-quantum"
                    : "border-foreground/12 dark:border-white/10 text-foreground/65"
                }`}
              >
                Text Watermark
              </button>
              <button
                type="button"
                onClick={() => setKind("image")}
                className={`text-xs font-semibold py-2 rounded-xl border cursor-pointer ${
                  kind === "image"
                    ? "bg-quantum/15 border-quantum text-quantum"
                    : "border-foreground/12 dark:border-white/10 text-foreground/65"
                }`}
              >
                Image / Logo
              </button>
            </div>

            {kind === "text" ? (
              <div className="space-y-3 pt-1">
                <InputField
                  label="Watermark Text (supports Unicode / Arabic / Emoji)"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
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
                      className="h-8 w-full rounded-lg border border-foreground/15 dark:border-white/12 cursor-pointer"
                    />
                  </label>
                </div>
                <RangeSlider label="Font Size" min={14} max={96} unit="pt" value={fontSize} onChange={setFontSize} />
                <ToggleSwitch label="Bold typography" checked={bold} onChange={setBold} />
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <label className="block text-center p-4 rounded-xl border border-dashed border-foreground/20 dark:border-white/15 cursor-pointer hover:border-quantum/50 text-xs text-foreground/70">
                  {imageDataUrl ? "Replace Watermark Image" : "Upload PNG / JPG Logo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleWatermarkImage(f);
                    }}
                  />
                </label>
                <RangeSlider label="Logo Scale" min={10} max={85} unit="%" value={imageScale} onChange={setImageScale} />
              </div>
            )}
          </SectionCard>

          <SectionCard title="Placement & Opacity">
            <div className="grid grid-cols-3 gap-1.5 max-w-[180px]">
              {GRID_POSITIONS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setPosition(g.id)}
                  className={`h-8 rounded-lg border text-xs font-bold cursor-pointer ${
                    position === g.id
                      ? "bg-quantum/15 border-quantum text-quantum"
                      : "border-foreground/12 dark:border-white/10 text-foreground/60"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPosition("tiled")}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
                position === "tiled"
                  ? "bg-quantum/15 border-quantum text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              Tiled Mosaic Pattern
            </button>

            <div className="grid grid-cols-2 gap-3">
              <RangeSlider label="Rotation" min={-180} max={180} unit="°" value={rotation} onChange={setRotation} />
              <RangeSlider label="Transparency" min={5} max={100} unit="%" value={opacity} onChange={setOpacity} />
            </div>

            <InputField
              label="Page Range (blank = all)"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder={`1-${pageCount}`}
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-7">
          <SectionCard title="Live Page 1 Preview">
            <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-4 rounded-xl">
              <div className="relative inline-block shadow-xl rounded overflow-hidden bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="Preview" className="max-h-[540px] w-auto block" />
                {position === "tiled" ? (
                  <div
                    style={{ opacity: opacity / 100 }}
                    className="absolute inset-0 pointer-events-none grid grid-cols-2 gap-6 place-items-center overflow-hidden p-4"
                  >
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        style={{
                          transform: `rotate(${-rotation}deg)`,
                          color,
                          fontWeight: bold ? 700 : 400,
                          fontSize: `${Math.max(12, Math.round(fontSize * 0.55))}px`,
                        }}
                      >
                        {kind === "text" ? (
                          text
                        ) : imageDataUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={imageDataUrl} alt="" className="w-20 h-auto" />
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      position: "absolute",
                      opacity: opacity / 100,
                      pointerEvents: "none",
                      ...getOverlayPosition(),
                    }}
                  >
                    {kind === "text" ? (
                      <span
                        style={{
                          color,
                          fontSize: `${Math.max(14, Math.round(fontSize * 0.72))}px`,
                          fontWeight: bold ? 700 : 400,
                          fontFamily:
                            fontFamily === "TimesRoman"
                              ? "Georgia, serif"
                              : fontFamily === "Courier"
                                ? "monospace"
                                : "sans-serif",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {text}
                      </span>
                    ) : imageDataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={imageDataUrl}
                        alt="Watermark"
                        style={{ width: `${Math.max(40, imageScale * 3)}px` }}
                      />
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
