"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  Loader2,
  MousePointer2,
  Type,
  Image as ImageIcon,
  Square,
  Circle,
  Minus,
  ArrowUpRight,
  Highlighter,
  PenTool,
  Undo2,
  Redo2,
  Trash2,
  Check,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";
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
  CanvasZoomBar,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  getPdfPageCount,
  renderPdfPageToDataUrl,
  evictCachedPdfDocument,
} from "../lib/pdfRenderer";
import {
  applyEditAnnotations,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { AnnotationKind, EditAnnotation } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";
type ActiveTool = "select" | AnnotationKind;

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function EditPdfTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");

  const [tool, setTool] = useState<ActiveTool>("text");
  const [annotations, setAnnotations] = useState<EditAnnotation[]>([]);
  const [undoStack, setUndoStack] = useState<EditAnnotation[][]>([]);
  const [redoStack, setRedoStack] = useState<EditAnnotation[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Default tool styles
  const [color, setColor] = useState("#0088b3");
  const [fillColor, setFillColor] = useState("");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [opacity, setOpacity] = useState(100);
  const [fontSize, setFontSize] = useState(18);
  const [fontFamily, setFontFamily] = useState<"Helvetica" | "TimesRoman" | "Courier">("Helvetica");
  const [bold, setBold] = useState(false);

  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<File | null>(null);

  useEffect(() => {
    fileRef.current = file;
  }, [file]);

  useEffect(() => {
    return () => {
      evictCachedPdfDocument(fileRef.current);
    };
  }, []);
  const drawState = useRef<{
    mode: "draw" | "move" | null;
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ mode: null, id: "", startX: 0, startY: 0, origX: 0, origY: 0 });
  const pendingImageRef = useRef<string | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const loadPage = useCallback(async (f: File, idx: number) => {
    const rendered = await renderPdfPageToDataUrl(f, idx, 1.45);
    setPreviewUrl(rendered.dataUrl);
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f || !isPdf(f)) {
        setError("Please upload a valid PDF file.");
        setPhase("error");
        return;
      }
      setFile(f);
      setAnnotations([]);
      setUndoStack([]);
      setRedoStack([]);
      setOutputFile(null);
      setPhase("loading");
      try {
        const count = await getPdfPageCount(f);
        setPageCount(count);
        setActivePage(0);
        await loadPage(f, 0);
        setPhase("ready");
      } catch {
        setError("Failed to open PDF for editing.");
        setPhase("error");
      }
    },
    [loadPage]
  );

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const commitChange = useCallback(
    (next: EditAnnotation[]) => {
      setUndoStack((u) => [...u.slice(-24), annotations]);
      setRedoStack([]);
      setAnnotations(next);
    },
    [annotations]
  );

  const undo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, annotations]);
    setUndoStack((u) => u.slice(0, -1));
    setAnnotations(prev);
  };

  const redo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, annotations]);
    setRedoStack((r) => r.slice(0, -1));
    setAnnotations(next);
  };

  const getNormCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool === "select") {
      setSelectedId(null);
      return;
    }
    const { x, y } = getNormCoords(e.clientX, e.clientY);
    const id = crypto.randomUUID();

    if (tool === "text") {
      const item: EditAnnotation = {
        id,
        pageIndex: activePage,
        kind: "text",
        x: Math.min(0.75, x),
        y: Math.min(0.9, y),
        width: 0.25,
        height: 0.05,
        text: "Double-click or edit text",
        fontFamily,
        fontSize,
        bold,
        color,
        strokeWidth,
        opacity: opacity / 100,
      };
      commitChange([...annotations, item]);
      setSelectedId(id);
      setTool("select");
      return;
    }

    if (tool === "image") {
      if (!pendingImageRef.current) {
        imgInputRef.current?.click();
        return;
      }
      const item: EditAnnotation = {
        id,
        pageIndex: activePage,
        kind: "image",
        x: Math.max(0, x - 0.12),
        y: Math.max(0, y - 0.08),
        width: 0.24,
        height: 0.16,
        imageDataUrl: pendingImageRef.current,
        color,
        strokeWidth,
        opacity: opacity / 100,
      };
      commitChange([...annotations, item]);
      setSelectedId(id);
      setTool("select");
      return;
    }

    const base: EditAnnotation = {
      id,
      pageIndex: activePage,
      kind: tool,
      x,
      y,
      width: 0.01,
      height: 0.01,
      x2: tool === "line" || tool === "arrow" ? x : undefined,
      y2: tool === "line" || tool === "arrow" ? y : undefined,
      points: tool === "freehand" ? [{ x, y }] : undefined,
      color: tool === "highlight" ? "#fde047" : color,
      fillColor: fillColor || undefined,
      strokeWidth,
      opacity: tool === "highlight" ? 0.38 : opacity / 100,
    };

    setUndoStack((u) => [...u.slice(-24), annotations]);
    setRedoStack([]);
    setAnnotations((prev) => [...prev, base]);
    setSelectedId(id);
    drawState.current = {
      mode: "draw",
      id,
      startX: x,
      startY: y,
      origX: x,
      origY: y,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = drawState.current;
    if (!st.mode) return;
    const { x, y } = getNormCoords(e.clientX, e.clientY);

    setAnnotations((prev) =>
      prev.map((ann) => {
        if (ann.id !== st.id) return ann;
        if (st.mode === "move") {
          const dx = x - st.startX;
          const dy = y - st.startY;
          return {
            ...ann,
            x: Math.max(0, Math.min(0.95, st.origX + dx)),
            y: Math.max(0, Math.min(0.95, st.origY + dy)),
          };
        }
        if (ann.kind === "freehand") {
          return { ...ann, points: [...(ann.points ?? []), { x, y }] };
        }
        if (ann.kind === "line" || ann.kind === "arrow") {
          return { ...ann, x2: x, y2: y };
        }
        return {
          ...ann,
          x: Math.min(st.startX, x),
          y: Math.min(st.startY, y),
          width: Math.max(0.015, Math.abs(x - st.startX)),
          height: Math.max(0.015, Math.abs(y - st.startY)),
        };
      })
    );
  };

  const handleStagePointerUp = () => {
    drawState.current.mode = null;
  };

  const updateSelected = (patch: Partial<EditAnnotation>) => {
    if (!selectedId) return;
    setAnnotations((prev) =>
      prev.map((a) => (a.id === selectedId ? { ...a, ...patch } : a))
    );
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commitChange(annotations.filter((a) => a.id !== selectedId));
    setSelectedId(null);
  };

  const handleSave = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await applyEditAnnotations(file, annotations, setProgress);
      const outName = `${file.name.replace(/\.pdf$/i, "")}_edited.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to save edited PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Add text boxes, images, shapes, highlights, arrows, and freehand ink directly onto pages"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Opening PDF canvas editor…</p>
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

  const pageAnns = annotations.filter((a) => a.pageIndex === activePage);
  const selected = annotations.find((a) => a.id === selectedId) ?? null;

  const TOOLS: Array<{ id: ActiveTool; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: "select", label: "Select", icon: MousePointer2 },
    { id: "text", label: "Text", icon: Type },
    { id: "image", label: "Image", icon: ImageIcon },
    { id: "rect", label: "Box", icon: Square },
    { id: "ellipse", label: "Circle", icon: Circle },
    { id: "line", label: "Line", icon: Minus },
    { id: "arrow", label: "Arrow", icon: ArrowUpRight },
    { id: "highlight", label: "Highlight", icon: Highlighter },
    { id: "freehand", label: "Draw", icon: PenTool },
  ];

  return (
    <div className="space-y-4">
      <input
        ref={imgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            pendingImageRef.current = String(reader.result);
            setTool("image");
          };
          reader.readAsDataURL(f);
          e.target.value = "";
        }}
      />

      {/* Top Palette */}
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-2 sm:px-3 py-2.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:pb-0 sm:flex-wrap">
            {TOOLS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === "image" && !pendingImageRef.current) {
                    imgInputRef.current?.click();
                  } else {
                    setTool(id);
                  }
                }}
                aria-label={label}
                className={`shrink-0 inline-flex items-center gap-1 min-h-10 min-w-10 justify-center sm:min-h-0 sm:min-w-0 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                  tool === id
                    ? "bg-quantum/18 border-quantum text-quantum"
                    : "border-foreground/12 dark:border-white/10 text-foreground/70 hover:text-foreground"
                }`}
              >
                <Icon size={13} />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <ToolbarBtn variant="secondary" onClick={undo} disabled={!undoStack.length} aria-label="Undo">
              <Undo2 size={13} />
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={redo} disabled={!redoStack.length} aria-label="Redo">
              <Redo2 size={13} />
            </ToolbarBtn>
            {selected && (
              <ToolbarBtn variant="danger" onClick={deleteSelected} aria-label="Delete selected">
                <Trash2 size={13} />
              </ToolbarBtn>
            )}
            <ToolbarBtn
              variant={drawerOpen ? "primary" : "secondary"}
              onClick={() => setDrawerOpen((v) => !v)}
              className="lg:hidden"
            >
              <SlidersHorizontal size={13} /> Style
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                evictCachedPdfDocument(file);
                setPhase("upload");
                setFile(null);
              }}
            >
              <Plus size={13} /> New
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleSave}
              disabled={phase === "processing" || annotations.length === 0}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Check size={13} /> Apply ({annotations.length})
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Embedding annotations into PDF" />
        </div>
      )}

      {outputFile && (
        <div className="w-full px-4">
          <ResultBanner
            title="Edits saved to PDF"
            subtitle={`${annotations.length} annotation(s) applied`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="edit-pdf"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 px-1 sm:px-2">
        {/* Canvas */}
        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <ToolbarBtn
              variant="secondary"
              disabled={activePage === 0}
              onClick={() => void loadPage(file!, activePage - 1).then(() => setActivePage(activePage - 1))}
            >
              ← Prev
            </ToolbarBtn>
            <span className="font-mono text-foreground/65">
              Page {activePage + 1} / {pageCount}
            </span>
            <div className="flex items-center gap-2">
              <CanvasZoomBar zoom={zoom} onChange={setZoom} />
              <ToolbarBtn
                variant="secondary"
                disabled={activePage >= pageCount - 1}
                onClick={() => void loadPage(file!, activePage + 1).then(() => setActivePage(activePage + 1))}
              >
                Next →
              </ToolbarBtn>
            </div>
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-2 sm:p-3 rounded-2xl overflow-auto overscroll-contain max-h-[75dvh]">
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              className="relative inline-block shadow-2xl bg-white select-none touch-none shrink-0"
              style={{
                cursor: tool === "select" ? "default" : "crosshair",
                width: zoom === null ? undefined : `${Math.round(zoom * 100)}%`,
                minWidth: zoom === null ? undefined : `${Math.round(zoom * 320)}px`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="PDF page"
                draggable={false}
                className={`${
                  zoom === null ? "max-h-[68dvh] w-auto max-w-full" : "w-full h-auto"
                } block pointer-events-none`}
              />

              {/* SVG layer for shapes, lines, arrows, freehand */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {pageAnns.map((ann) => {
                  if (ann.kind === "rect" || ann.kind === "highlight") {
                    return (
                      <rect
                        key={ann.id}
                        x={ann.x * 100}
                        y={ann.y * 100}
                        width={ann.width * 100}
                        height={ann.height * 100}
                        fill={
                          ann.kind === "highlight"
                            ? ann.color
                            : ann.fillColor || "transparent"
                        }
                        stroke={ann.kind === "highlight" ? "none" : ann.color}
                        strokeWidth={ann.strokeWidth * 0.25}
                        opacity={ann.opacity}
                      />
                    );
                  }
                  if (ann.kind === "ellipse") {
                    return (
                      <ellipse
                        key={ann.id}
                        cx={(ann.x + ann.width / 2) * 100}
                        cy={(ann.y + ann.height / 2) * 100}
                        rx={(ann.width / 2) * 100}
                        ry={(ann.height / 2) * 100}
                        fill={ann.fillColor || "transparent"}
                        stroke={ann.color}
                        strokeWidth={ann.strokeWidth * 0.25}
                        opacity={ann.opacity}
                      />
                    );
                  }
                  if ((ann.kind === "line" || ann.kind === "arrow") && ann.x2 !== undefined && ann.y2 !== undefined) {
                    const x1 = ann.x * 100;
                    const y1 = ann.y * 100;
                    const x2 = ann.x2 * 100;
                    const y2 = ann.y2 * 100;
                    const angle = Math.atan2(y2 - y1, x2 - x1);
                    const hl = 2.4;
                    return (
                      <g key={ann.id} opacity={ann.opacity}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={ann.color}
                          strokeWidth={ann.strokeWidth * 0.25}
                        />
                        {ann.kind === "arrow" && (
                          <polyline
                            points={`${x2 - hl * Math.cos(angle - Math.PI / 6)},${y2 - hl * Math.sin(angle - Math.PI / 6)} ${x2},${y2} ${x2 - hl * Math.cos(angle + Math.PI / 6)},${y2 - hl * Math.sin(angle + Math.PI / 6)}`}
                            fill="none"
                            stroke={ann.color}
                            strokeWidth={ann.strokeWidth * 0.25}
                          />
                        )}
                      </g>
                    );
                  }
                  if (ann.kind === "freehand" && ann.points && ann.points.length > 1) {
                    const pts = ann.points.map((p) => `${p.x * 100},${p.y * 100}`).join(" ");
                    return (
                      <polyline
                        key={ann.id}
                        points={pts}
                        fill="none"
                        stroke={ann.color}
                        strokeWidth={ann.strokeWidth * 0.25}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={ann.opacity}
                      />
                    );
                  }
                  return null;
                })}
              </svg>

              {/* Interactive boxes for text/image & selection handles */}
              {pageAnns.map((ann) => {
                if (ann.kind === "text") {
                  return (
                    <div
                      key={ann.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(ann.id);
                        const pt = getNormCoords(e.clientX, e.clientY);
                        drawState.current = {
                          mode: "move",
                          id: ann.id,
                          startX: pt.x,
                          startY: pt.y,
                          origX: ann.x,
                          origY: ann.y,
                        };
                      }}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        color: ann.color,
                        fontSize: `${ann.fontSize ?? 16}px`,
                        fontWeight: ann.bold ? 700 : 400,
                        fontFamily:
                          ann.fontFamily === "TimesRoman"
                            ? "Georgia, serif"
                            : ann.fontFamily === "Courier"
                              ? "monospace"
                              : "sans-serif",
                        opacity: ann.opacity,
                      }}
                      className={`absolute px-1 cursor-move whitespace-pre-wrap ${
                        selectedId === ann.id
                          ? "ring-2 ring-quantum bg-quantum/10 rounded"
                          : "hover:ring-1 hover:ring-quantum/50"
                      }`}
                    >
                      {ann.text}
                    </div>
                  );
                }
                if (ann.kind === "image" && ann.imageDataUrl) {
                  return (
                    <div
                      key={ann.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(ann.id);
                        const pt = getNormCoords(e.clientX, e.clientY);
                        drawState.current = {
                          mode: "move",
                          id: ann.id,
                          startX: pt.x,
                          startY: pt.y,
                          origX: ann.x,
                          origY: ann.y,
                        };
                      }}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        width: `${ann.width * 100}%`,
                        height: `${ann.height * 100}%`,
                        opacity: ann.opacity,
                      }}
                      className={`absolute cursor-move ${
                        selectedId === ann.id ? "ring-2 ring-quantum" : ""
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ann.imageDataUrl}
                        alt=""
                        draggable={false}
                        className="w-full h-full object-contain pointer-events-none"
                      />
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        </div>

        {/* Right Inspector (always visible on lg+, collapsible drawer on mobile) */}
        <div
          className={`${
            drawerOpen ? "block order-first lg:order-none" : "hidden lg:block"
          } lg:col-span-4 space-y-4`}
        >
          <div className="flex items-center justify-between lg:hidden px-1">
            <span className="text-xs font-mono uppercase tracking-wider text-quantum">
              Inspector &amp; Layers
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close inspector"
              className="min-w-9 min-h-9 flex items-center justify-center rounded-lg border border-foreground/12 dark:border-white/10 text-foreground/65 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <SectionCard title={selected ? `Selected: ${selected.kind}` : "Tool Style"}>
            {selected?.kind === "text" && (
              <div className="space-y-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                    Text Content
                  </span>
                  <textarea
                    rows={3}
                    value={selected.text ?? ""}
                    onChange={(e) => updateSelected({ text: e.target.value })}
                    className="w-full rounded-lg border border-foreground/15 dark:border-white/12 bg-background p-2 text-xs text-foreground/90 focus:outline-none focus:border-quantum/50"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <SelectField
                    label="Font"
                    value={selected.fontFamily ?? "Helvetica"}
                    onChange={(e) =>
                      updateSelected({
                        fontFamily: e.target.value as "Helvetica" | "TimesRoman" | "Courier",
                      })
                    }
                  >
                    <option value="Helvetica">Helvetica</option>
                    <option value="TimesRoman">Times Roman</option>
                    <option value="Courier">Courier</option>
                  </SelectField>
                  <InputField
                    label="Size (pt)"
                    type="number"
                    min={8}
                    max={72}
                    value={selected.fontSize ?? 16}
                    onChange={(e) =>
                      updateSelected({ fontSize: Math.max(8, Number(e.target.value) || 14) })
                    }
                  />
                </div>
                <ToggleSwitch
                  label="Bold"
                  checked={Boolean(selected.bold)}
                  onChange={(v) => updateSelected({ bold: v })}
                />
              </div>
            )}

            {selected?.kind === "image" && (
              <div className="space-y-2">
                <RangeSlider
                  label="Image Width"
                  min={5}
                  max={80}
                  unit="%"
                  value={Math.round(selected.width * 100)}
                  onChange={(v) => updateSelected({ width: v / 100 })}
                />
                <RangeSlider
                  label="Image Height"
                  min={5}
                  max={80}
                  unit="%"
                  value={Math.round(selected.height * 100)}
                  onChange={(v) => updateSelected({ height: v / 100 })}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                  Stroke / Text Color
                </span>
                <input
                  type="color"
                  value={selected ? selected.color : color}
                  onChange={(e) => {
                    setColor(e.target.value);
                    if (selected) updateSelected({ color: e.target.value });
                  }}
                  className="h-8 w-full rounded-lg border border-foreground/15 dark:border-white/12 cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                  Shape Fill (optional)
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={selected?.fillColor || fillColor || "#ffffff"}
                    onChange={(e) => {
                      setFillColor(e.target.value);
                      if (selected) updateSelected({ fillColor: e.target.value });
                    }}
                    className="h-8 flex-1 rounded-lg border border-foreground/15 dark:border-white/12 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setFillColor("");
                      if (selected) updateSelected({ fillColor: undefined });
                    }}
                    className="text-[10px] px-2 py-1.5 rounded border border-foreground/12 dark:border-white/10 text-foreground/60 cursor-pointer"
                  >
                    None
                  </button>
                </div>
              </label>
            </div>

            {!selected && tool === "text" && (
              <div className="grid grid-cols-2 gap-2">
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
                <InputField
                  label="Size"
                  type="number"
                  min={8}
                  max={72}
                  value={fontSize}
                  onChange={(e) => setFontSize(Math.max(8, Number(e.target.value) || 16))}
                />
                <ToggleSwitch label="Bold" checked={bold} onChange={setBold} />
              </div>
            )}

            <RangeSlider
              label="Stroke Width"
              min={1}
              max={12}
              unit="px"
              value={selected ? selected.strokeWidth : strokeWidth}
              onChange={(v) => {
                setStrokeWidth(v);
                if (selected) updateSelected({ strokeWidth: v });
              }}
            />
            <RangeSlider
              label="Opacity"
              min={10}
              max={100}
              unit="%"
              value={selected ? Math.round(selected.opacity * 100) : opacity}
              onChange={(v) => {
                setOpacity(v);
                if (selected) updateSelected({ opacity: v / 100 });
              }}
            />
          </SectionCard>

          <SectionCard title={`Page ${activePage + 1} Layers (${pageAnns.length})`}>
            {pageAnns.length === 0 ? (
              <p className="text-xs text-foreground/50">
                Select a tool above and click or drag on the page to annotate.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {pageAnns.map((ann, idx) => (
                  <div
                    key={ann.id}
                    onClick={() => setSelectedId(ann.id)}
                    className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                      selectedId === ann.id
                        ? "border-quantum bg-quantum/12 text-quantum"
                        : "border-foreground/10 dark:border-white/8 text-foreground/75"
                    }`}
                  >
                    <span className="truncate font-mono">
                      #{idx + 1} {ann.kind}
                      {ann.text ? `: ${ann.text.slice(0, 18)}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        commitChange(annotations.filter((a) => a.id !== ann.id));
                        if (selectedId === ann.id) setSelectedId(null);
                      }}
                      className="text-foreground/45 hover:text-crimson cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
