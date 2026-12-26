"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Paintbrush,
  Plus,
  Square,
  Trash2,
  Type,
  Undo2,
  Download,
} from "lucide-react";
import { exportCanvasAsFormat, loadImageFromFile, type ImageExportFormat } from "../lib/imageEngine";
import { blobToFile, downloadBlob, stripExtension } from "../lib/mediaUtils";
import {
  ColorPickerField,
  InputField,
  MediaDropZone,
  MediaResultBanner,
  RangeSlider,
  SectionCard,
  SelectField,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

type LayerKind = "image" | "text" | "shape" | "draw";

interface CanvasLayer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  opacity: number; // 0..100
  blendMode: GlobalCompositeOperation;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  filter: string;
  // Image
  img?: HTMLImageElement;
  // Text
  text?: string;
  fontSize?: number;
  color?: string;
  // Shape
  shapeKind?: "rect" | "circle";
  w?: number;
  h?: number;
  // Freehand strokes
  strokes?: Array<{ color: string; size: number; pts: Array<{ x: number; y: number }> }>;
}

export function ImageLayerEditor({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [canvasW, setCanvasW] = useState(1280);
  const [canvasH, setCanvasH] = useState(720);
  const [layers, setLayers] = useState<CanvasLayer[]>([]);
  const [history, setHistory] = useState<CanvasLayer[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [brushColor, setBrushColor] = useState("#00e5ff");
  const [brushSize, setBrushSize] = useState(8);
  const [exportFmt, setExportFmt] = useState<ImageExportFormat>("png");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const pushLayers = (updater: (prev: CanvasLayer[]) => CanvasLayer[]) => {
    setLayers((prev) => {
      setHistory((h) => [...h.slice(-15), prev]);
      return updater(prev);
    });
  };

  const addImageLayer = async (file: File) => {
    const loaded = await loadImageFromFile(file);
    const id = `img-${Date.now()}`;
    if (layers.length === 0) {
      setCanvasW(loaded.width);
      setCanvasH(loaded.height);
    }
    pushLayers((prev) => [
      ...prev,
      {
        id,
        name: stripExtension(file.name),
        kind: "image",
        visible: true,
        opacity: 100,
        blendMode: "source-over",
        x: loaded.width / 2,
        y: loaded.height / 2,
        scale: 1,
        rotation: 0,
        filter: "none",
        img: loaded.image,
      },
    ]);
    setSelectedId(id);
  };

  useInitialFile(initialFile, addImageLayer);

  const addTextLayer = () => {
    const id = `txt-${Date.now()}`;
    pushLayers((prev) => [
      ...prev,
      {
        id,
        name: "Headline Text",
        kind: "text",
        visible: true,
        opacity: 100,
        blendMode: "source-over",
        x: canvasW / 2,
        y: canvasH / 2,
        scale: 1,
        rotation: 0,
        filter: "none",
        text: "MEDIAFORGE LAYER",
        fontSize: Math.max(28, Math.round(canvasW * 0.05)),
        color: "#ffffff",
      },
    ]);
    setSelectedId(id);
    setDrawMode(false);
  };

  const addShapeLayer = () => {
    const id = `shp-${Date.now()}`;
    pushLayers((prev) => [
      ...prev,
      {
        id,
        name: "Accent Card",
        kind: "shape",
        visible: true,
        opacity: 80,
        blendMode: "source-over",
        x: canvasW / 2,
        y: canvasH / 2,
        scale: 1,
        rotation: 0,
        filter: "none",
        shapeKind: "rect",
        w: Math.round(canvasW * 0.3),
        h: Math.round(canvasH * 0.2),
        color: "#00c3f5",
      },
    ]);
    setSelectedId(id);
    setDrawMode(false);
  };

  // Track rendered container size for DPR-clamped crisp display canvas
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r || r.width < 10 || r.height < 10) return;
      setDisplaySize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(c);
    return () => ro.disconnect();
  }, [layers.length]);

  // Render composite canvas (full-res offscreen export buffer + DPR-clamped preview)
  useEffect(() => {
    const display = canvasRef.current;
    if (!display) return;

    if (!exportCanvasRef.current) {
      exportCanvasRef.current = document.createElement("canvas");
    }
    const off = exportCanvasRef.current;
    off.width = canvasW;
    off.height = canvasH;
    const ctx = off.getContext("2d")!;
    ctx.clearRect(0, 0, canvasW, canvasH);

    // Checkerboard background
    ctx.fillStyle = "#0b0f1e";
    ctx.fillRect(0, 0, canvasW, canvasH);

    for (const l of layers) {
      if (!l.visible) continue;
      ctx.save();
      ctx.globalAlpha = l.opacity / 100;
      ctx.globalCompositeOperation = l.blendMode;
      ctx.filter = l.filter || "none";
      ctx.translate(l.x, l.y);
      ctx.rotate((l.rotation * Math.PI) / 180);
      ctx.scale(l.scale, l.scale);

      if (l.kind === "image" && l.img) {
        ctx.drawImage(l.img, -l.img.naturalWidth / 2, -l.img.naturalHeight / 2);
      } else if (l.kind === "text" && l.text) {
        ctx.font = `bold ${l.fontSize ?? 48}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = l.color ?? "#ffffff";
        ctx.fillText(l.text, 0, 0);
      } else if (l.kind === "shape") {
        ctx.fillStyle = l.color ?? "#00c3f5";
        const w = l.w ?? 200;
        const h = l.h ?? 120;
        if (l.shapeKind === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.roundRect(-w / 2, -h / 2, w, h, 16);
          ctx.fill();
        }
      } else if (l.kind === "draw" && l.strokes) {
        ctx.translate(-l.x, -l.y);
        for (const s of l.strokes) {
          if (s.pts.length < 2) continue;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.size;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(s.pts[0].x, s.pts[0].y);
          for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = displaySize.w > 0 ? Math.min(canvasW * dpr, Math.round(displaySize.w * dpr)) : canvasW;
    const targetH = Math.max(1, Math.round((targetW / Math.max(1, canvasW)) * canvasH));
    if (display.width !== targetW || display.height !== targetH) {
      display.width = targetW;
      display.height = targetH;
    }
    const dCtx = display.getContext("2d")!;
    dCtx.clearRect(0, 0, display.width, display.height);
    dCtx.imageSmoothingEnabled = true;
    dCtx.imageSmoothingQuality = "high";
    dCtx.drawImage(off, 0, 0, display.width, display.height);
  }, [layers, canvasW, canvasH, displaySize]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasW,
      y: ((e.clientY - rect.top) / rect.height) * canvasH,
    };
  };

  const selectedLayer = layers.find((l) => l.id === selectedId) ?? null;

  const updateSelected = (patch: Partial<CanvasLayer>) => {
    if (!selectedLayer) return;
    setLayers((prev) =>
      prev.map((l) => (l.id === selectedLayer.id ? { ...l, ...patch } : l))
    );
  };

  const handleExport = async () => {
    const c = exportCanvasRef.current ?? canvasRef.current;
    if (!c) return;
    const res = await exportCanvasAsFormat(c, exportFmt, 0.92);
    setOutputFile(blobToFile(res.blob, `layered-artwork.${res.ext}`));
  };

  return (
    <div className="space-y-5">
      {layers.length === 0 ? (
        <MediaDropZone
          accept="image/*"
          multiple
          demoKind="image"
          label="Drop one or more images to start the Multi-Layer Canvas Editor"
          onFiles={async (fs) => {
            for (const f of fs) await addImageLayer(f);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          {/* Layer Stack Sidebar */}
          <SectionCard title="Layers Stack" className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <label className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-quantum/35 bg-quantum/10 text-quantum cursor-pointer">
                <Plus size={12} /> Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void addImageLayer(f);
                  }}
                />
              </label>
              <ToolbarBtn variant="secondary" onClick={addTextLayer}>
                <Type size={12} /> Text
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={addShapeLayer}>
                <Square size={12} /> Shape
              </ToolbarBtn>
              <ToolbarBtn
                variant={drawMode ? "primary" : "secondary"}
                onClick={() => setDrawMode((d) => !d)}
              >
                <Paintbrush size={12} /> Brush
              </ToolbarBtn>
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pt-1">
              {[...layers].reverse().map((l) => (
                <div
                  key={l.id}
                  onClick={() => setSelectedId(l.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs cursor-pointer ${
                    l.id === selectedId
                      ? "border-quantum bg-quantum/12 text-quantum"
                      : "border-foreground/10 hover:border-quantum/40"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers size={12} className="shrink-0" />
                    <span className="truncate">{l.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() =>
                        setLayers((prev) =>
                          prev.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x))
                        )
                      }
                      className="p-1 hover:text-quantum cursor-pointer"
                    >
                      {l.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushLayers((prev) => prev.filter((x) => x.id !== l.id))
                      }
                      className="p-1 text-crimson/80 hover:text-crimson cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-foreground/10">
              <ToolbarBtn
                variant="secondary"
                disabled={history.length === 0}
                onClick={() => {
                  const last = history[history.length - 1];
                  if (last) {
                    setHistory((h) => h.slice(0, -1));
                    setLayers(last);
                  }
                }}
              >
                <Undo2 size={12} /> Undo
              </ToolbarBtn>
              {selectedLayer && (
                <>
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() => {
                      const idx = layers.findIndex((l) => l.id === selectedLayer.id);
                      if (idx < layers.length - 1) {
                        pushLayers((prev) => {
                          const c = [...prev];
                          [c[idx], c[idx + 1]] = [c[idx + 1], c[idx]];
                          return c;
                        });
                      }
                    }}
                  >
                    <ArrowUp size={12} />
                  </ToolbarBtn>
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() => {
                      const idx = layers.findIndex((l) => l.id === selectedLayer.id);
                      if (idx > 0) {
                        pushLayers((prev) => {
                          const c = [...prev];
                          [c[idx], c[idx - 1]] = [c[idx - 1], c[idx]];
                          return c;
                        });
                      }
                    }}
                  >
                    <ArrowDown size={12} />
                  </ToolbarBtn>
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() => {
                      const copy = {
                        ...selectedLayer,
                        id: `${selectedLayer.id}-copy-${Date.now()}`,
                        name: `${selectedLayer.name} copy`,
                        x: selectedLayer.x + 24,
                        y: selectedLayer.y + 24,
                      };
                      pushLayers((prev) => [...prev, copy]);
                      setSelectedId(copy.id);
                    }}
                  >
                    <Copy size={12} />
                  </ToolbarBtn>
                </>
              )}
            </div>
          </SectionCard>

          {/* Main Interactive Canvas */}
          <SectionCard title={`Canvas (${canvasW}×${canvasH})`} className="xl:col-span-2">
            <div className="rounded-xl overflow-hidden border border-white/10 bg-black/50 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => {
                  const pt = getCanvasPoint(e);
                  if (drawMode) {
                    drawingRef.current = true;
                    const drawId = `draw-${Date.now()}`;
                    pushLayers((prev) => [
                      ...prev,
                      {
                        id: drawId,
                        name: "Brush Stroke",
                        kind: "draw",
                        visible: true,
                        opacity: 100,
                        blendMode: "source-over",
                        x: 0,
                        y: 0,
                        scale: 1,
                        rotation: 0,
                        filter: "none",
                        strokes: [{ color: brushColor, size: brushSize, pts: [pt] }],
                      },
                    ]);
                    setSelectedId(drawId);
                  } else if (selectedLayer) {
                    drawingRef.current = true;
                    updateSelected({ x: Math.round(pt.x), y: Math.round(pt.y) });
                  }
                }}
                onPointerMove={(e) => {
                  if (!drawingRef.current) return;
                  const pt = getCanvasPoint(e);
                  if (drawMode && selectedLayer?.kind === "draw") {
                    setLayers((prev) =>
                      prev.map((l) =>
                        l.id === selectedLayer.id && l.strokes
                          ? {
                              ...l,
                              strokes: [
                                {
                                  ...l.strokes[0],
                                  pts: [...l.strokes[0].pts, pt],
                                },
                              ],
                            }
                          : l
                      )
                    );
                  } else if (!drawMode && selectedLayer) {
                    updateSelected({ x: Math.round(pt.x), y: Math.round(pt.y) });
                  }
                }}
                onPointerUp={() => {
                  drawingRef.current = false;
                }}
                className={`max-w-full max-h-[420px] w-auto h-auto touch-none ${
                  drawMode ? "cursor-crosshair" : "cursor-move"
                }`}
              />
            </div>
            <p className="text-[11px] font-mono text-foreground/50">
              {drawMode
                ? "Brush mode active — drag on canvas to paint freehand."
                : "Select a layer and drag on canvas to reposition it."}
            </p>
          </SectionCard>

          {/* Layer Properties & Export */}
          <SectionCard title="Layer Properties">
            {drawMode && (
              <div className="space-y-3 pb-3 border-b border-foreground/10">
                <ColorPickerField label="Brush Color" value={brushColor} onChange={setBrushColor} />
                <RangeSlider label="Brush Size" value={brushSize} min={2} max={48} unit="px" onChange={setBrushSize} />
              </div>
            )}

            {selectedLayer && (
              <div className="space-y-3">
                <RangeSlider label="Opacity" value={selectedLayer.opacity} min={0} max={100} unit="%" onChange={(v) => updateSelected({ opacity: v })} />
                <RangeSlider label="Scale" value={Math.round(selectedLayer.scale * 100)} min={15} max={250} unit="%" onChange={(v) => updateSelected({ scale: v / 100 })} />
                <RangeSlider label="Rotation" value={selectedLayer.rotation} min={-180} max={180} unit="°" onChange={(v) => updateSelected({ rotation: v })} />
                <SelectField label="Blend Mode" value={selectedLayer.blendMode} onChange={(e) => updateSelected({ blendMode: e.target.value as GlobalCompositeOperation })}>
                  <option value="source-over">Normal</option>
                  <option value="multiply">Multiply</option>
                  <option value="screen">Screen</option>
                  <option value="overlay">Overlay</option>
                  <option value="darken">Darken</option>
                  <option value="lighten">Lighten</option>
                  <option value="difference">Difference</option>
                </SelectField>
                <SelectField label="Quick Layer Filter" value={selectedLayer.filter} onChange={(e) => updateSelected({ filter: e.target.value })}>
                  <option value="none">None</option>
                  <option value="contrast(1.2) saturate(1.25)">Vivid Pop</option>
                  <option value="grayscale(1)">Black &amp; White</option>
                  <option value="sepia(0.75)">Vintage Sepia</option>
                  <option value="blur(4px)">Soft Blur</option>
                </SelectField>
                {selectedLayer.kind === "text" && (
                  <>
                    <InputField label="Text Content" value={selectedLayer.text ?? ""} onChange={(e) => updateSelected({ text: e.target.value })} />
                    <RangeSlider label="Font Size" value={selectedLayer.fontSize ?? 48} min={14} max={140} unit="px" onChange={(v) => updateSelected({ fontSize: v })} />
                    <ColorPickerField label="Text Color" value={selectedLayer.color ?? "#ffffff"} onChange={(v) => updateSelected({ color: v })} />
                  </>
                )}
                {selectedLayer.kind === "shape" && (
                  <ColorPickerField label="Fill Color" value={selectedLayer.color ?? "#00c3f5"} onChange={(v) => updateSelected({ color: v })} />
                )}
              </div>
            )}

            <div className="pt-3 border-t border-foreground/10 space-y-2">
              <SelectField label="Export Format" value={exportFmt} onChange={(e) => setExportFmt(e.target.value as ImageExportFormat)}>
                <option value="png">PNG (Lossless + Alpha)</option>
                <option value="jpeg">JPEG</option>
                <option value="webp">WebP</option>
              </SelectField>
              <ToolbarBtn variant="success" className="w-full" onClick={handleExport}>
                <Download size={13} /> Export Composite
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {outputFile && (
        <MediaResultBanner
          title="Layered Composition Exported"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
