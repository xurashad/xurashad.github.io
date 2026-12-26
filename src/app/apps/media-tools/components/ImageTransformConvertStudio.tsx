"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw, Sparkles } from "lucide-react";
import {
  compressImageToTargetSize,
  exportCanvasAsFormat,
  generateFaviconPwaPack,
  imagesToPdfBlob,
  loadImageFromFile,
  pdfToImageZip,
  type ImageExportFormat,
} from "../lib/imageEngine";
import {
  blobToFile,
  downloadBlob,
  SOCIAL_PRESETS,
  stripExtension,
  zipFiles,
} from "../lib/mediaUtils";
import {
  CompareSlider,
  ErrorBox,
  InputField,
  MediaDropZone,
  MediaResultBanner,
  ProgressBar,
  RangeSlider,
  SectionCard,
  SelectField,
  ToggleSwitch,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function ImageTransformConvertStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const afterUrlRef = useRef<string | null>(null);

  const replaceAfterUrl = (next: string | null) => {
    if (afterUrlRef.current) URL.revokeObjectURL(afterUrlRef.current);
    afterUrlRef.current = next;
    setAfterUrl(next);
  };

  useEffect(() => {
    return () => {
      if (afterUrlRef.current) URL.revokeObjectURL(afterUrlRef.current);
    };
  }, []);
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);

  // Crop
  const [cropX, setCropX] = useState(5);
  const [cropY, setCropY] = useState(5);
  const [cropW, setCropW] = useState(90);
  const [cropH, setCropH] = useState(90);

  // Resize
  const [resizeW, setResizeW] = useState(1080);
  const [resizeH, setResizeH] = useState(1080);
  const [lockAspect, setLockAspect] = useState(true);

  // Compress
  const [compMode, setCompMode] = useState<"quality" | "target-kb">("quality");
  const [quality, setQuality] = useState(80);
  const [targetKb, setTargetKb] = useState(150);
  const [compFmt, setCompFmt] = useState<"image/jpeg" | "image/webp">("image/webp");

  // Rotate / Flip
  const [rotateDeg, setRotateDeg] = useState(0);
  const [autoCropStraighten, setAutoCropStraighten] = useState(true);
  const [flipH, setFlipH] = useState(true);
  const [flipV, setFlipV] = useState(false);

  // Convert / Batch / Favicon
  const [targetFmt, setTargetFmt] = useState<ImageExportFormat>("webp");
  const [batchTextWatermark, setBatchTextWatermark] = useState("");
  const [appName, setAppName] = useState("MediaForge");
  const [pdfPageSize, setPdfPageSize] = useState<"a4" | "letter" | "fit">("a4");
  const [pdfScale, setPdfScale] = useState(2);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const primary = files[0] ?? null;

  const loadFiles = async (incoming: File[]) => {
    setError(null);
    setOutputFile(null);
    replaceAfterUrl(null);
    setFiles(incoming);
    const first = incoming[0];
    if (!first) return;
    if (first.type === "application/pdf" || first.name.toLowerCase().endsWith(".pdf")) {
      setPreviewUrl(null);
      return;
    }
    try {
      const loaded = await loadImageFromFile(first);
      setOrigW(loaded.width);
      setOrigH(loaded.height);
      setResizeW(loaded.width);
      setResizeH(loaded.height);
      setPreviewUrl(loaded.canvas.toDataURL("image/png"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not decode image.");
    }
  };

  useInitialFile(initialFile, (f) => loadFiles([f]));

  const handleRun = async () => {
    if (files.length === 0) return;
    setError(null);
    setOutputFile(null);
    setPct(15);

    try {
      if (toolId === "image-pdf-bridge") {
        const isPdf =
          primary.type === "application/pdf" ||
          primary.name.toLowerCase().endsWith(".pdf");
        if (isPdf) {
          const res = await pdfToImageZip(
            primary,
            targetFmt === "jpeg" || targetFmt === "webp" ? targetFmt : "png",
            pdfScale,
            setPct
          );
          setOutputFile(blobToFile(res.zipBlob, `${stripExtension(primary.name)}-pages.zip`));
        } else {
          const pdf = await imagesToPdfBlob(files, pdfPageSize);
          setOutputFile(blobToFile(pdf, `${stripExtension(primary.name)}-bundle.pdf`));
        }
        setPct(100);
        return;
      }

      if (toolId === "batch-image-studio") {
        const entries: Array<{ name: string; data: Blob }> = [];
        for (let i = 0; i < files.length; i++) {
          const loaded = await loadImageFromFile(files[i]);
          const ratio = loaded.height / Math.max(1, loaded.width);
          const outW = resizeW > 0 ? resizeW : loaded.width;
          const outH = Math.max(1, Math.round(outW * ratio));
          const c = document.createElement("canvas");
          c.width = outW;
          c.height = outH;
          const ctx = c.getContext("2d")!;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(loaded.canvas, 0, 0, outW, outH);
          if (batchTextWatermark.trim()) {
            ctx.font = `bold ${Math.max(16, Math.round(outW * 0.035))}px system-ui, sans-serif`;
            ctx.fillStyle = "rgba(255,255,255,0.55)";
            ctx.textAlign = "right";
            ctx.fillText(batchTextWatermark, outW - 20, outH - 20);
          }
          const exp = await exportCanvasAsFormat(c, targetFmt, quality / 100);
          entries.push({
            name: `${stripExtension(files[i].name)}.${exp.ext}`,
            data: exp.blob,
          });
          setPct(Math.round(((i + 1) / files.length) * 100));
        }
        const zip = await zipFiles(entries);
        setOutputFile(blobToFile(zip, "batch-images.zip"));
        return;
      }

      const loaded = await loadImageFromFile(primary);
      const stem = stripExtension(primary.name);

      if (toolId === "favicon-icon-pack") {
        const zip = await generateFaviconPwaPack(loaded.canvas, appName);
        setOutputFile(blobToFile(zip, `${stem}-favicon-pwa-pack.zip`));
      } else if (toolId === "crop-image") {
        const sx = Math.round((cropX / 100) * loaded.width);
        const sy = Math.round((cropY / 100) * loaded.height);
        const sw = Math.max(4, Math.round((cropW / 100) * loaded.width));
        const sh = Math.max(4, Math.round((cropH / 100) * loaded.height));
        const c = document.createElement("canvas");
        c.width = sw;
        c.height = sh;
        c.getContext("2d")!.drawImage(loaded.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
        const exp = await exportCanvasAsFormat(c, "png", 1);
        setOutputFile(blobToFile(exp.blob, `${stem}-cropped.png`));
      } else if (toolId === "resize-image") {
        const c = document.createElement("canvas");
        c.width = Math.max(8, resizeW);
        c.height = Math.max(8, resizeH);
        const ctx = c.getContext("2d")!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(loaded.canvas, 0, 0, c.width, c.height);
        const exp = await exportCanvasAsFormat(c, "png", 1);
        setOutputFile(blobToFile(exp.blob, `${stem}-${c.width}x${c.height}.png`));
      } else if (toolId === "compress-image") {
        let blob: Blob;
        if (compMode === "target-kb") {
          const res = await compressImageToTargetSize(loaded.canvas, compFmt, targetKb);
          blob = res.blob;
        } else {
          blob = await new Promise<Blob>((res) =>
            loaded.canvas.toBlob((b) => res(b!), compFmt, quality / 100)
          );
        }
        const ext = compFmt === "image/jpeg" ? "jpg" : "webp";
        replaceAfterUrl(URL.createObjectURL(blob));
        setOutputFile(blobToFile(blob, `${stem}-compressed.${ext}`));
      } else if (toolId === "rotate-image") {
        const rad = (rotateDeg * Math.PI) / 180;
        const absCos = Math.abs(Math.cos(rad));
        const absSin = Math.abs(Math.sin(rad));
        const w = loaded.width;
        const h = loaded.height;
        const outW = Math.round(w * absCos + h * absSin);
        const outH = Math.round(w * absSin + h * absCos);
        const c = document.createElement("canvas");
        c.width = outW;
        c.height = outH;
        const ctx = c.getContext("2d")!;
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(rad);
        const scale =
          autoCropStraighten && rotateDeg % 90 !== 0
            ? Math.max(outW / w, outH / h)
            : 1;
        ctx.scale(scale, scale);
        ctx.drawImage(loaded.canvas, -w / 2, -h / 2);
        const exp = await exportCanvasAsFormat(c, "png", 1);
        setOutputFile(blobToFile(exp.blob, `${stem}-rotated.png`));
      } else if (toolId === "flip-image") {
        const c = document.createElement("canvas");
        c.width = loaded.width;
        c.height = loaded.height;
        const ctx = c.getContext("2d")!;
        ctx.translate(flipH ? c.width : 0, flipV ? c.height : 0);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(loaded.canvas, 0, 0);
        const exp = await exportCanvasAsFormat(c, "png", 1);
        setOutputFile(blobToFile(exp.blob, `${stem}-flipped.png`));
      } else if (toolId === "convert-image") {
        const exp = await exportCanvasAsFormat(loaded.canvas, targetFmt, quality / 100);
        setOutputFile(blobToFile(exp.blob, `${stem}.${exp.ext}`));
      }
      setPct(100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Image operation failed.");
    } finally {
      window.setTimeout(() => setPct(null), 150);
    }
  };

  return (
    <div className="space-y-5">
      {files.length === 0 ? (
        <MediaDropZone
          accept={
            toolId === "image-pdf-bridge"
              ? "image/*,.pdf,application/pdf"
              : "image/*,.heic,.heif"
          }
          multiple={toolId === "batch-image-studio" || toolId === "image-pdf-bridge"}
          demoKind="image"
          label={
            toolId === "image-pdf-bridge"
              ? "Drop Images (to create PDF) or a PDF (to export PNG/JPG pages)"
              : toolId === "batch-image-studio"
              ? "Drop multiple images to resize, watermark & convert in bulk"
              : "Drop an image (JPG, PNG, WEBP, AVIF, HEIC, SVG)"
          }
          onFiles={(fs) => void loadFiles(fs)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard
            title={
              origW > 0
                ? `${primary.name} (${origW}×${origH})`
                : `${files.length} file(s) ready`
            }
            className="lg:col-span-2"
          >
            {previewUrl && afterUrl && toolId === "compress-image" ? (
              <CompareSlider
                beforeUrl={previewUrl}
                afterUrl={afterUrl}
                beforeLabel="Original"
                afterLabel="Compressed"
              />
            ) : previewUrl ? (
              <div className="relative rounded-xl overflow-hidden bg-black/35 border border-white/10 flex items-center justify-center p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={primary.name}
                  style={
                    toolId === "rotate-image"
                      ? { transform: `rotate(${rotateDeg}deg)` }
                      : toolId === "flip-image"
                      ? { transform: `scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})` }
                      : undefined
                  }
                  className="max-h-80 w-auto object-contain transition-transform"
                />
                {toolId === "crop-image" && (
                  <div
                    className="absolute border-2 border-quantum bg-quantum/12 pointer-events-none"
                    style={{
                      left: `${cropX}%`,
                      top: `${cropY}%`,
                      width: `${cropW}%`,
                      height: `${cropH}%`,
                    }}
                  />
                )}
              </div>
            ) : (
              <p className="text-xs font-mono text-foreground/65">
                Ready: {files.map((f) => f.name).join(", ")}
              </p>
            )}
          </SectionCard>

          <SectionCard title="Tool Options">
            {toolId === "crop-image" && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Free", w: 90, h: 90 },
                    { label: "1:1", w: 65, h: 65 },
                    { label: "16:9", w: 90, h: 51 },
                    { label: "4:5", w: 60, h: 75 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setCropX(Math.round((100 - p.w) / 2));
                        setCropY(Math.round((100 - p.h) / 2));
                        setCropW(p.w);
                        setCropH(p.h);
                      }}
                      className="text-[11px] font-mono px-2.5 py-1 rounded-lg border border-foreground/15 hover:border-quantum cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <RangeSlider label="Left X" value={cropX} min={0} max={85} unit="%" onChange={(v) => { setCropX(v); setCropW((w) => Math.min(w, 100 - v)); }} />
                <RangeSlider label="Top Y" value={cropY} min={0} max={85} unit="%" onChange={(v) => { setCropY(v); setCropH((h) => Math.min(h, 100 - v)); }} />
                <RangeSlider label="Width" value={cropW} min={5} max={100 - cropX} unit="%" onChange={setCropW} />
                <RangeSlider label="Height" value={cropH} min={5} max={100 - cropY} unit="%" onChange={setCropH} />
              </>
            )}

            {toolId === "resize-image" && (
              <>
                <SelectField
                  label="Social Size Preset"
                  onChange={(e) => {
                    const p = SOCIAL_PRESETS.find((x) => x.id === e.target.value);
                    if (p) {
                      setResizeW(p.width);
                      setResizeH(p.height);
                    }
                  }}
                >
                  <option value="">Custom Dimensions</option>
                  {SOCIAL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.width}×{p.height})
                    </option>
                  ))}
                </SelectField>
                <div className="grid grid-cols-2 gap-2">
                  <InputField
                    label="Width (px)"
                    type="number"
                    value={resizeW}
                    onChange={(e) => {
                      const w = Math.max(1, Number(e.target.value));
                      setResizeW(w);
                      if (lockAspect && origW > 0) setResizeH(Math.round((w * origH) / origW));
                    }}
                  />
                  <InputField
                    label="Height (px)"
                    type="number"
                    value={resizeH}
                    onChange={(e) => {
                      const h = Math.max(1, Number(e.target.value));
                      setResizeH(h);
                      if (lockAspect && origH > 0) setResizeW(Math.round((h * origW) / origH));
                    }}
                  />
                </div>
                <ToggleSwitch label="Lock Aspect Ratio" checked={lockAspect} onChange={setLockAspect} />
              </>
            )}

            {toolId === "compress-image" && (
              <>
                <SelectField label="Compression Mode" value={compMode} onChange={(e) => setCompMode(e.target.value as "quality" | "target-kb")}>
                  <option value="quality">Quality Slider</option>
                  <option value="target-kb">Exact Target File Size (KB)</option>
                </SelectField>
                <SelectField label="Format" value={compFmt} onChange={(e) => setCompFmt(e.target.value as "image/jpeg" | "image/webp")}>
                  <option value="image/webp">WebP (Smallest)</option>
                  <option value="image/jpeg">JPEG (Universal)</option>
                </SelectField>
                {compMode === "quality" ? (
                  <RangeSlider label="Quality" value={quality} min={10} max={100} unit="%" onChange={setQuality} />
                ) : (
                  <RangeSlider label="Target Size" value={targetKb} min={15} max={1500} step={5} unit=" KB" onChange={setTargetKb} />
                )}
              </>
            )}

            {toolId === "rotate-image" && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {[0, 90, 180, 270].map((d) => (
                    <ToolbarBtn key={d} variant={rotateDeg === d ? "primary" : "secondary"} onClick={() => setRotateDeg(d)}>
                      <RotateCw size={12} /> {d}°
                    </ToolbarBtn>
                  ))}
                </div>
                <RangeSlider label="Straighten Horizon" value={rotateDeg} min={-45} max={45} step={0.5} unit="°" onChange={setRotateDeg} />
                <ToggleSwitch label="Auto-Crop Straightened Corners" checked={autoCropStraighten} onChange={setAutoCropStraighten} />
              </>
            )}

            {toolId === "flip-image" && (
              <>
                <ToggleSwitch label="Flip Horizontal (Mirror)" checked={flipH} onChange={setFlipH} />
                <ToggleSwitch label="Flip Vertical" checked={flipV} onChange={setFlipV} />
              </>
            )}

            {(toolId === "convert-image" || toolId === "batch-image-studio") && (
              <>
                <SelectField label="Output Format" value={targetFmt} onChange={(e) => setTargetFmt(e.target.value as ImageExportFormat)}>
                  <option value="png">PNG</option>
                  <option value="jpeg">JPG / JPEG</option>
                  <option value="webp">WEBP</option>
                  <option value="avif">AVIF (Browser Dependent)</option>
                  <option value="svg">SVG (Quantized Vector)</option>
                  <option value="ico">ICO (Multi-Size Windows Icon)</option>
                </SelectField>
                <RangeSlider label="Quality" value={quality} min={30} max={100} unit="%" onChange={setQuality} />
                {toolId === "batch-image-studio" && (
                  <>
                    <InputField label="Target Width (px, 0=keep)" type="number" value={resizeW} onChange={(e) => setResizeW(Number(e.target.value))} />
                    <InputField label="Optional Watermark Text" value={batchTextWatermark} onChange={(e) => setBatchTextWatermark(e.target.value)} />
                  </>
                )}
              </>
            )}

            {toolId === "image-pdf-bridge" && (
              <>
                {primary.type === "application/pdf" || primary.name.toLowerCase().endsWith(".pdf") ? (
                  <>
                    <SelectField label="Image Format" value={targetFmt} onChange={(e) => setTargetFmt(e.target.value as ImageExportFormat)}>
                      <option value="png">PNG (Crisp)</option>
                      <option value="jpeg">JPG</option>
                      <option value="webp">WebP</option>
                    </SelectField>
                    <RangeSlider label="Render Scale (DPI)" value={pdfScale} min={1} max={3} step={0.5} unit="×" onChange={setPdfScale} />
                  </>
                ) : (
                  <SelectField label="PDF Page Size" value={pdfPageSize} onChange={(e) => setPdfPageSize(e.target.value as "a4" | "letter" | "fit")}>
                    <option value="a4">A4 Portrait/Landscape</option>
                    <option value="letter">US Letter</option>
                    <option value="fit">Fit Exact Image Size</option>
                  </SelectField>
                )}
              </>
            )}

            {toolId === "favicon-icon-pack" && (
              <InputField label="Web App Name (Manifest)" value={appName} onChange={(e) => setAppName(e.target.value)} />
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                <Sparkles size={13} /> Process &amp; Export
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { replaceAfterUrl(null); setFiles([]); setOutputFile(null); setPreviewUrl(null); }}>
                Reset
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Processing image" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Export Complete"
          originalSize={files.length === 1 ? primary.size : undefined}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
