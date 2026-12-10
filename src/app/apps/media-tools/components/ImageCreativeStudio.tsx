"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Sparkles, Undo2 } from "lucide-react";
import {
  exportCanvasAsFormat,
  extractDominantPalette,
  loadImageFromFile,
  type ExtractedColor,
  type LoadedImage,
} from "../lib/imageEngine";
import {
  blobToFile,
  downloadBlob,
  stripExtension,
  zipFiles,
} from "../lib/mediaUtils";
import {
  inspectMediaFile,
  stripImageMetadata,
  type MetadataEntry,
} from "../lib/metadataInspector";
import {
  ColorPickerField,
  ErrorBox,
  InputField,
  MediaDropZone,
  MediaResultBanner,
  RangeSlider,
  SectionCard,
  SelectField,
  ToggleSwitch,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function ImageCreativeStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [history, setHistory] = useState<ImageData[]>([]);

  // Censor & Annotate
  const [censorMode, setCensorMode] = useState<"pixelate" | "blur" | "blackout">("pixelate");
  const [annTool, setAnnTool] = useState<"arrow" | "rect" | "highlight" | "freehand" | "badge">("arrow");
  const [annColor, setAnnColor] = useState("#00e5ff");
  const [strokeSize, setStrokeSize] = useState(6);
  const [badgeNum, setBadgeNum] = useState(1);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);

  // Text Templates & Meme & Watermark
  const [headline, setHeadline] = useState("WHEN YOUR CODE COMPILES");
  const [subline, setSubline] = useState("ON THE FIRST TRY");
  const [textColor, setTextColor] = useState("#ffffff");
  const [wmTiled, setWmTiled] = useState(false);
  const [wmOpacity, setWmOpacity] = useState(45);

  // Collage & Grid Splitter
  const [gridCols, setGridCols] = useState(3);
  const [gridRows, setGridRows] = useState(3);
  const [collageGap, setCollageGap] = useState(12);

  // Mockups & Frames
  const [mockupKind, setMockupKind] = useState<"rounded" | "circle" | "browser" | "polaroid" | "phone">("browser");
  const [cornerRadius, setCornerRadius] = useState(28);
  const [bgGradA, setBgGradA] = useState("#090d22");
  const [bgGradB, setBgGradB] = useState("#4f46e5");

  // Palette & EXIF
  const [palette, setPalette] = useState<ExtractedColor[]>([]);
  const [pickedHex, setPickedHex] = useState<string | null>(null);
  const [exifEntries, setExifEntries] = useState<MetadataEntry[]>([]);
  const [hasGps, setHasGps] = useState(false);

  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const primary = files[0] ?? null;

  const loadFiles = async (incoming: File[]) => {
    setFiles(incoming);
    setError(null);
    setOutputFile(null);
    setHistory([]);
    const f = incoming[0];
    if (!f) return;
    try {
      const img = await loadImageFromFile(f);
      setLoaded(img);
      if (toolId === "image-color-palette") {
        setPalette(extractDominantPalette(img.canvas, 6));
      }
      if (toolId === "image-exif-stripper") {
        const rep = await inspectMediaFile(f);
        setExifEntries(rep.entries);
        setHasGps(rep.hasGps);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not decode image.");
    }
  };

  useInitialFile(initialFile, (f) => loadFiles([f]));

  useEffect(() => {
    const c = workCanvasRef.current;
    if (!c || !loaded) return;
    c.width = loaded.width;
    c.height = loaded.height;
    c.getContext("2d", { willReadFrequently: true })!.drawImage(loaded.canvas, 0, 0);
  }, [loaded]);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = workCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = workCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const pt = getPt(e);

    if (toolId === "image-color-palette") {
      const px = ctx.getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
      setPickedHex(
        `#${[px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`
      );
      return;
    }

    if (toolId !== "image-censor-blur" && toolId !== "image-annotate") return;

    const snap = ctx.getImageData(0, 0, c.width, c.height);
    setHistory((h) => [...h.slice(-12), snap]);
    snapshotRef.current = snap;
    dragStartRef.current = pt;

    if (toolId === "image-annotate" && annTool === "badge") {
      ctx.fillStyle = annColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#050714";
      ctx.font = "bold 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(badgeNum), pt.x, pt.y);
      setBadgeNum((n) => n + 1);
      dragStartRef.current = null;
    } else if (toolId === "image-annotate" && annTool === "freehand") {
      ctx.strokeStyle = annColor;
      ctx.lineWidth = strokeSize;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
    }
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    const c = workCanvasRef.current;
    if (!start || !c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const pt = getPt(e);

    if (toolId === "image-annotate" && annTool === "freehand") {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      return;
    }

    if (snapshotRef.current) ctx.putImageData(snapshotRef.current, 0, 0);

    const rx = Math.min(start.x, pt.x);
    const ry = Math.min(start.y, pt.y);
    const rw = Math.max(4, Math.abs(pt.x - start.x));
    const rh = Math.max(4, Math.abs(pt.y - start.y));

    if (toolId === "image-censor-blur") {
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
    } else if (toolId === "image-annotate") {
      ctx.save();
      ctx.strokeStyle = annColor;
      ctx.fillStyle = annColor;
      ctx.lineWidth = strokeSize;
      if (annTool === "rect") {
        ctx.strokeRect(rx, ry, rw, rh);
      } else if (annTool === "highlight") {
        ctx.globalAlpha = 0.35;
        ctx.fillRect(rx, ry, rw, rh);
      } else if (annTool === "arrow") {
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        const angle = Math.atan2(pt.y - start.y, pt.x - start.x);
        const head = 16 + strokeSize;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - head * Math.cos(angle - Math.PI / 6), pt.y - head * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(pt.x - head * Math.cos(angle + Math.PI / 6), pt.y - head * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const handleCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    const c = workCanvasRef.current;
    if (!start || !c) return;
    dragStartRef.current = null;

    if (toolId === "image-censor-blur" && snapshotRef.current) {
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.putImageData(snapshotRef.current, 0, 0);
      const pt = getPt(e);
      const rx = Math.round(Math.min(start.x, pt.x));
      const ry = Math.round(Math.min(start.y, pt.y));
      const rw = Math.max(8, Math.round(Math.abs(pt.x - start.x)));
      const rh = Math.max(8, Math.round(Math.abs(pt.y - start.y)));

      if (censorMode === "blackout") {
        ctx.fillStyle = "#000000";
        ctx.fillRect(rx, ry, rw, rh);
      } else if (censorMode === "pixelate") {
        const px = 16;
        const tmp = document.createElement("canvas");
        tmp.width = Math.max(1, Math.round(rw / px));
        tmp.height = Math.max(1, Math.round(rh / px));
        tmp.getContext("2d")!.drawImage(c, rx, ry, rw, rh, 0, 0, tmp.width, tmp.height);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, 0, 0, tmp.width, tmp.height, rx, ry, rw, rh);
        ctx.restore();
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.filter = "blur(14px)";
        ctx.drawImage(c, 0, 0);
        ctx.restore();
      }
    }
  };

  const handleExport = async () => {
    if (!primary || !loaded) return;
    setError(null);
    const stem = stripExtension(primary.name);

    try {
      if (toolId === "image-exif-stripper") {
        const cleanBlob = await stripImageMetadata(primary, "image/jpeg", 0.94);
        setOutputFile(blobToFile(cleanBlob, `${stem}-privacy-clean.jpg`));
        return;
      }

      if (toolId === "image-collage-grid") {
        if (files.length >= 2) {
          // Collage Maker
          const loadedImgs = await Promise.all(files.slice(0, 9).map((f) => loadImageFromFile(f)));
          const cols = loadedImgs.length <= 2 ? loadedImgs.length : loadedImgs.length <= 4 ? 2 : 3;
          const rows = Math.ceil(loadedImgs.length / cols);
          const cell = 540;
          const gap = collageGap;
          const c = document.createElement("canvas");
          c.width = cols * cell + (cols + 1) * gap;
          c.height = rows * cell + (rows + 1) * gap;
          const ctx = c.getContext("2d")!;
          ctx.fillStyle = bgGradA;
          ctx.fillRect(0, 0, c.width, c.height);
          loadedImgs.forEach((im, idx) => {
            const gx = gap + (idx % cols) * (cell + gap);
            const gy = gap + Math.floor(idx / cols) * (cell + gap);
            const scale = Math.max(cell / im.width, cell / im.height);
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(gx, gy, cell, cell, 12);
            ctx.clip();
            ctx.drawImage(
              im.canvas,
              gx + (cell - im.width * scale) / 2,
              gy + (cell - im.height * scale) / 2,
              im.width * scale,
              im.height * scale
            );
            ctx.restore();
          });
          const exp = await exportCanvasAsFormat(c, "png", 1);
          setOutputFile(blobToFile(exp.blob, `collage-${cols}x${rows}.png`));
        } else {
          // Photo Grid Splitter (Instagram Carousel / 3x3)
          const tileW = Math.floor(loaded.width / gridCols);
          const tileH = Math.floor(loaded.height / gridRows);
          const entries: Array<{ name: string; data: Blob }> = [];
          let index = 1;
          for (let r = 0; r < gridRows; r++) {
            for (let cIdx = 0; cIdx < gridCols; cIdx++) {
              const tc = document.createElement("canvas");
              tc.width = tileW;
              tc.height = tileH;
              tc.getContext("2d")!.drawImage(
                loaded.canvas,
                cIdx * tileW,
                r * tileH,
                tileW,
                tileH,
                0,
                0,
                tileW,
                tileH
              );
              const exp = await exportCanvasAsFormat(tc, "png", 1);
              entries.push({
                name: `${stem}_tile_${String(index++).padStart(2, "0")}.png`,
                data: exp.blob,
              });
            }
          }
          const zip = await zipFiles(entries);
          setOutputFile(blobToFile(zip, `${stem}-grid-${gridCols}x${gridRows}.zip`));
        }
        return;
      }

      const outCanvas = document.createElement("canvas");
      const base = workCanvasRef.current ?? loaded.canvas;

      if (toolId === "image-censor-blur" || toolId === "image-annotate") {
        const exp = await exportCanvasAsFormat(base, "png", 1);
        setOutputFile(blobToFile(exp.blob, `${stem}-${toolId}.png`));
        return;
      }

      if (toolId === "meme-generator" || toolId === "image-text-templates") {
        outCanvas.width = loaded.width;
        outCanvas.height = loaded.height;
        const ctx = outCanvas.getContext("2d")!;
        ctx.drawImage(loaded.canvas, 0, 0);
        const fs = Math.max(26, Math.round(loaded.width * 0.065));
        ctx.font = `900 ${fs}px Impact, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(4, Math.round(fs * 0.14));
        ctx.strokeStyle = "#000000";
        ctx.fillStyle = textColor;
        if (headline.trim()) {
          ctx.strokeText(headline, outCanvas.width / 2, fs + 20, outCanvas.width - 40);
          ctx.fillText(headline, outCanvas.width / 2, fs + 20, outCanvas.width - 40);
        }
        if (subline.trim()) {
          ctx.strokeText(subline, outCanvas.width / 2, outCanvas.height - 28, outCanvas.width - 40);
          ctx.fillText(subline, outCanvas.width / 2, outCanvas.height - 28, outCanvas.width - 40);
        }
      } else if (toolId === "image-watermark") {
        outCanvas.width = loaded.width;
        outCanvas.height = loaded.height;
        const ctx = outCanvas.getContext("2d")!;
        ctx.drawImage(loaded.canvas, 0, 0);
        ctx.save();
        ctx.globalAlpha = wmOpacity / 100;
        ctx.fillStyle = textColor;
        const fs = Math.max(20, Math.round(loaded.width * 0.04));
        ctx.font = `bold ${fs}px system-ui, sans-serif`;
        if (wmTiled) {
          ctx.translate(outCanvas.width / 2, outCanvas.height / 2);
          ctx.rotate(-Math.PI / 6);
          for (let y = -outCanvas.height; y < outCanvas.height; y += fs * 4) {
            for (let x = -outCanvas.width; x < outCanvas.width; x += fs * 8) {
              ctx.fillText(headline || "WATERMARK", x, y);
            }
          }
        } else {
          ctx.textAlign = "right";
          ctx.fillText(headline || "WATERMARK", outCanvas.width - 24, outCanvas.height - 24);
        }
        ctx.restore();
      } else if (toolId === "image-mockups-frames") {
        const pad = mockupKind === "rounded" || mockupKind === "circle" ? 0 : 80;
        const topChrome = mockupKind === "browser" ? 44 : 0;
        const bottomPol = mockupKind === "polaroid" ? 90 : 0;
        outCanvas.width = loaded.width + pad * 2;
        outCanvas.height = loaded.height + pad * 2 + topChrome + bottomPol;
        const ctx = outCanvas.getContext("2d")!;

        if (pad > 0) {
          const g = ctx.createLinearGradient(0, 0, outCanvas.width, outCanvas.height);
          g.addColorStop(0, bgGradA);
          g.addColorStop(1, bgGradB);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
        }

        if (mockupKind === "circle") {
          const size = Math.min(loaded.width, loaded.height);
          outCanvas.width = size;
          outCanvas.height = size;
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(
            loaded.canvas,
            (loaded.width - size) / 2,
            (loaded.height - size) / 2,
            size,
            size,
            0,
            0,
            size,
            size
          );
        } else {
          ctx.save();
          ctx.shadowColor = "rgba(0,0,0,0.45)";
          ctx.shadowBlur = 32;
          ctx.shadowOffsetY = 16;
          ctx.fillStyle = mockupKind === "polaroid" ? "#ffffff" : "#111827";
          ctx.beginPath();
          ctx.roundRect(
            pad,
            pad,
            loaded.width + (mockupKind === "polaroid" ? 0 : 0),
            loaded.height + topChrome + bottomPol,
            cornerRadius
          );
          ctx.fill();
          ctx.restore();

          if (mockupKind === "browser") {
            ["#ef4444", "#f59e0b", "#22c55e"].forEach((col, idx) => {
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.arc(pad + 24 + idx * 20, pad + 22, 6, 0, Math.PI * 2);
              ctx.fill();
            });
          }

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(pad, pad + topChrome, loaded.width, loaded.height, mockupKind === "browser" ? 0 : cornerRadius);
          ctx.clip();
          ctx.drawImage(loaded.canvas, pad, pad + topChrome);
          ctx.restore();
        }
      } else if (toolId === "image-color-palette") {
        // Export palette swatch card PNG
        outCanvas.width = 960;
        outCanvas.height = 300;
        const ctx = outCanvas.getContext("2d")!;
        ctx.fillStyle = "#080d22";
        ctx.fillRect(0, 0, 960, 300);
        const colW = 960 / Math.max(1, palette.length);
        palette.forEach((c, i) => {
          ctx.fillStyle = c.hex;
          ctx.fillRect(i * colW, 0, colW, 230);
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 18px monospace";
          ctx.textAlign = "center";
          ctx.fillText(c.hex.toUpperCase(), i * colW + colW / 2, 265);
        });
      }

      const exp = await exportCanvasAsFormat(outCanvas, "png", 1);
      setOutputFile(blobToFile(exp.blob, `${stem}-${toolId}.png`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed.");
    }
  };

  return (
    <div className="space-y-5">
      {!loaded ? (
        <MediaDropZone
          accept="image/*,.heic,.heif"
          multiple={toolId === "image-collage-grid"}
          demoKind="image"
          label={
            toolId === "image-collage-grid"
              ? "Drop 1 image (to split into Instagram Grid) or 2–9 images (to build a Collage)"
              : "Drop an image file"
          }
          onFiles={(fs) => void loadFiles(fs)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Interactive Workspace" className="lg:col-span-2">
            <div className="rounded-xl overflow-hidden border border-white/10 bg-black/35 flex items-center justify-center p-2">
              <canvas
                ref={workCanvasRef}
                onPointerDown={handleCanvasDown}
                onPointerMove={handleCanvasMove}
                onPointerUp={handleCanvasUp}
                className={`max-h-80 w-auto h-auto ${
                  toolId === "image-censor-blur" ||
                  toolId === "image-annotate" ||
                  toolId === "image-color-palette"
                    ? "cursor-crosshair"
                    : ""
                }`}
              />
            </div>

            {toolId === "image-color-palette" && (
              <div className="space-y-2 pt-2">
                {pickedHex && (
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="w-5 h-5 rounded border border-white/20" style={{ background: pickedHex }} />
                    Picked Pixel: <strong className="text-quantum">{pickedHex.toUpperCase()}</strong>
                  </div>
                )}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {palette.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => void navigator.clipboard?.writeText(c.hex)}
                      className="rounded-xl overflow-hidden border border-white/15 text-left cursor-pointer hover:scale-105 transition-transform"
                      title="Click to copy HEX"
                    >
                      <div className="h-12 w-full" style={{ background: c.hex }} />
                      <div className="p-1.5 text-[10px] font-mono bg-black/40">
                        <div>{c.hex.toUpperCase()}</div>
                        <div className="text-foreground/50">{c.percent}%</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {toolId === "image-exif-stripper" && (
              <div className="space-y-2 pt-2 max-h-56 overflow-y-auto">
                <div className={`text-xs font-mono px-3 py-2 rounded-xl border ${hasGps ? "border-crimson/40 bg-crimson/10 text-crimson" : "border-olive/40 bg-olive/10 text-olive-500"}`}>
                  {hasGps
                    ? "Warning: GPS Location coordinates detected in this image!"
                    : "No GPS coordinates detected. Strip will remove all EXIF, software & XMP headers."}
                </div>
                {exifEntries.map((e, i) => (
                  <div key={i} className="flex justify-between gap-2 text-xs border-b border-foreground/8 py-1">
                    <span className="font-mono text-foreground/55">{e.key}</span>
                    <span className={`font-mono truncate ${e.sensitive ? "text-amber-500" : "text-foreground/85"}`}>
                      {e.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Controls">
            {toolId === "image-censor-blur" && (
              <>
                <SelectField label="Redaction Style" value={censorMode} onChange={(e) => setCensorMode(e.target.value as typeof censorMode)}>
                  <option value="pixelate">Mosaic Pixelate</option>
                  <option value="blur">Gaussian Blur</option>
                  <option value="blackout">Solid Blackout Bar</option>
                </SelectField>
                <p className="text-[11px] text-foreground/55">Drag rectangles directly on the image to censor faces or sensitive text.</p>
              </>
            )}

            {toolId === "image-annotate" && (
              <>
                <SelectField label="Annotation Tool" value={annTool} onChange={(e) => setAnnTool(e.target.value as typeof annTool)}>
                  <option value="arrow">Arrow Pointer</option>
                  <option value="rect">Rectangle Outline</option>
                  <option value="highlight">Highlighter Marker</option>
                  <option value="freehand">Freehand Pen</option>
                  <option value="badge">Click Numbered Step Badge ({badgeNum})</option>
                </SelectField>
                <ColorPickerField label="Ink Color" value={annColor} onChange={setAnnColor} />
                <RangeSlider label="Stroke Size" value={strokeSize} min={2} max={24} unit="px" onChange={setStrokeSize} />
              </>
            )}

            {(toolId === "image-censor-blur" || toolId === "image-annotate") && (
              <ToolbarBtn
                variant="secondary"
                disabled={history.length === 0}
                onClick={() => {
                  const last = history[history.length - 1];
                  if (last && workCanvasRef.current) {
                    workCanvasRef.current.getContext("2d")!.putImageData(last, 0, 0);
                    setHistory((h) => h.slice(0, -1));
                  }
                }}
              >
                <Undo2 size={12} /> Undo Last
              </ToolbarBtn>
            )}

            {(toolId === "meme-generator" || toolId === "image-text-templates" || toolId === "image-watermark") && (
              <>
                <InputField label={toolId === "image-watermark" ? "Watermark Text" : "Top Text"} value={headline} onChange={(e) => setHeadline(e.target.value)} />
                {toolId !== "image-watermark" && (
                  <InputField label="Bottom Text" value={subline} onChange={(e) => setSubline(e.target.value)} />
                )}
                <ColorPickerField label="Text Color" value={textColor} onChange={setTextColor} />
                {toolId === "image-watermark" && (
                  <>
                    <RangeSlider label="Opacity" value={wmOpacity} min={10} max={100} unit="%" onChange={setWmOpacity} />
                    <ToggleSwitch label="Diagonal Tiled Security Grid" checked={wmTiled} onChange={setWmTiled} />
                  </>
                )}
              </>
            )}

            {toolId === "image-collage-grid" && (
              <>
                {files.length >= 2 ? (
                  <>
                    <RangeSlider label="Collage Spacing" value={collageGap} min={0} max={40} unit="px" onChange={setCollageGap} />
                    <ColorPickerField label="Background" value={bgGradA} onChange={setBgGradA} />
                  </>
                ) : (
                  <>
                    <RangeSlider label="Grid Columns" value={gridCols} min={1} max={5} onChange={setGridCols} />
                    <RangeSlider label="Grid Rows" value={gridRows} min={1} max={5} onChange={setGridRows} />
                  </>
                )}
              </>
            )}

            {toolId === "image-mockups-frames" && (
              <>
                <SelectField label="Frame / Mask Style" value={mockupKind} onChange={(e) => setMockupKind(e.target.value as typeof mockupKind)}>
                  <option value="browser">macOS Browser Window</option>
                  <option value="polaroid">Polaroid Photo Card</option>
                  <option value="rounded">Rounded Corners Only</option>
                  <option value="circle">Circle Avatar Crop</option>
                </SelectField>
                <RangeSlider label="Corner Radius" value={cornerRadius} min={0} max={80} unit="px" onChange={setCornerRadius} />
                <ColorPickerField label="Backdrop Start" value={bgGradA} onChange={setBgGradA} />
                <ColorPickerField label="Backdrop End" value={bgGradB} onChange={setBgGradB} />
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn onClick={handleExport}>
                {toolId === "image-exif-stripper" ? <ShieldCheck size={13} /> : <Sparkles size={13} />}
                {toolId === "image-exif-stripper" ? "Strip Metadata & Save" : "Export Result"}
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { setFiles([]); setLoaded(null); setOutputFile(null); }}>
                Reset
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {error && <ErrorBox message={error} onRetry={handleExport} />}
      {outputFile && (
        <MediaResultBanner
          title="Export Complete"
          originalSize={primary?.size}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
