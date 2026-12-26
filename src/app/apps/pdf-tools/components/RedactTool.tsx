"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  Loader2,
  EyeOff,
  Search,
  ShieldAlert,
  Trash2,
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
  InputField,
  ToggleSwitch,
  ResultBanner,
  CanvasZoomBar,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  getPdfPageCount,
  renderPdfPageToDataUrl,
  extractAllPagesText,
  evictCachedPdfDocument,
} from "../lib/pdfRenderer";
import {
  applyPermanentRedactions,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { RedactionRect } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

const PII_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Emails", regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { label: "Phones", regex: /(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/ },
  { label: "SSNs", regex: /\b\d{3}-\d{2}-\d{4}\b/ },
  { label: "Cards", regex: /\b(?:\d[ -]*?){13,16}\b/ },
  { label: "URLs", regex: /https?:\/\/[^\s]+/i },
];

export function RedactTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");

  const [redactions, setRedactions] = useState<RedactionRect[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [color, setColor] = useState("#000000");
  const [label, setLabel] = useState("");
  const [flattenAllPages, setFlattenAllPages] = useState(false);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [matchMsg, setMatchMsg] = useState("");

  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const drawRef = useRef<{ id: string; startX: number; startY: number } | null>(null);
  const fileRef = useRef<File | null>(null);

  useEffect(() => {
    fileRef.current = file;
  }, [file]);

  useEffect(() => {
    return () => {
      evictCachedPdfDocument(fileRef.current);
    };
  }, []);

  const loadPage = useCallback(async (f: File, idx: number) => {
    const res = await renderPdfPageToDataUrl(f, idx, 1.35);
    setPreviewUrl(res.dataUrl);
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
      setRedactions([]);
      setMatchMsg("");
      setOutputFile(null);
      setPhase("loading");
      try {
        const count = await getPdfPageCount(f);
        setPageCount(count);
        setActivePage(0);
        await loadPage(f, 0);
        setPhase("ready");
      } catch {
        setError("Failed to open PDF for redaction.");
        setPhase("error");
      }
    },
    [loadPage]
  );

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const getNorm = (cx: number, cy: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (cx - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (cy - r.top) / r.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const { x, y } = getNorm(e.clientX, e.clientY);
    const id = crypto.randomUUID();
    drawRef.current = { id, startX: x, startY: y };
    setRedactions((prev) => [
      ...prev,
      {
        id,
        pageIndex: activePage,
        x,
        y,
        width: 0.01,
        height: 0.01,
        source: "manual",
      },
    ]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drawRef.current;
    if (!d) return;
    const { x, y } = getNorm(e.clientX, e.clientY);
    setRedactions((prev) =>
      prev.map((r) =>
        r.id === d.id
          ? {
              ...r,
              x: Math.min(d.startX, x),
              y: Math.min(d.startY, y),
              width: Math.max(0.01, Math.abs(x - d.startX)),
              height: Math.max(0.01, Math.abs(y - d.startY)),
            }
          : r
      )
    );
  };

  const handlePointerUp = () => {
    if (!drawRef.current) return;
    const id = drawRef.current.id;
    drawRef.current = null;
    // Discard tiny accidental clicks
    setRedactions((prev) =>
      prev.filter((r) => r.id !== id || (r.width > 0.015 && r.height > 0.01))
    );
  };

  const findAndMark = async (matcher: (s: string) => boolean, source: "search" | "pii") => {
    if (!file) return;
    setMatchMsg("Scanning PDF text items…");
    const pages = await extractAllPagesText(file);
    const added: RedactionRect[] = [];
    for (const p of pages) {
      for (const item of p.items) {
        if (matcher(item.str)) {
          added.push({
            id: crypto.randomUUID(),
            pageIndex: p.pageIndex,
            x: Math.max(0, item.x - 0.004),
            y: Math.max(0, item.y - 0.004),
            width: Math.min(1, item.width + 0.008),
            height: Math.min(1, item.height + 0.008),
            matchedText: item.str.trim(),
            source,
          });
        }
      }
    }
    setRedactions((prev) => [...prev, ...added]);
    setMatchMsg(`Marked ${added.length} matching region(s) across ${pages.length} page(s).`);
  };

  const handleApplyRedactions = async () => {
    if (!file || redactions.length === 0) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await applyPermanentRedactions(
        file,
        redactions,
        { color, label, flattenAllPages, stripMetadata },
        setProgress
      );
      const outName = `${file.name.replace(/\.pdf$/i, "")}_redacted.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to apply permanent redactions.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Draw black-out boxes or auto-detect PII — permanently burns & destroys underlying text"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Loading PDF for redaction…</p>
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

  const pageRects = redactions.filter((r) => r.pageIndex === activePage);

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-3 sm:px-4 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 text-xs">
            <ShieldAlert size={16} className="text-crimson shrink-0" />
            <span className="font-semibold text-foreground/85">
              Permanent Redaction: {redactions.length} region{redactions.length !== 1 ? "s" : ""} marked
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <ToolbarBtn
              variant={drawerOpen ? "primary" : "secondary"}
              onClick={() => setDrawerOpen((v) => !v)}
              className="lg:hidden"
            >
              <SlidersHorizontal size={13} /> Tools &amp; PII
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() => setRedactions([])}
              disabled={redactions.length === 0}
            >
              Clear All
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                evictCachedPdfDocument(file);
                setPhase("upload");
                setFile(null);
              }}
            >
              <Plus size={13} /> Change PDF
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleApplyRedactions}
              disabled={redactions.length === 0 || phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Burning…
                </>
              ) : (
                <>
                  <EyeOff size={13} /> Apply Redaction
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Rasterizing & destroying redacted content" />
        </div>
      )}

      {outputFile && (
        <div className="w-full px-4">
          <ResultBanner
            title="Permanent redaction complete"
            subtitle="Underlying text & vector content on redacted pages destroyed"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="redact-pdf"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 px-1 sm:px-2">
        <div
          className={`${
            drawerOpen ? "block" : "hidden lg:block"
          } lg:col-span-4 space-y-4`}
        >
          <div className="flex items-center justify-between lg:hidden px-1">
            <span className="text-xs font-mono uppercase tracking-wider text-crimson">
              Search, PII &amp; Marks
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close redaction tools drawer"
              className="min-w-9 min-h-9 flex items-center justify-center rounded-lg border border-foreground/12 dark:border-white/10 text-foreground/65 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <SectionCard title="Search & Auto-Redact PII">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = searchTerm.trim().toLowerCase();
                if (q) void findAndMark((s) => s.toLowerCase().includes(q), "search");
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Word or phrase to redact…"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-xs focus:outline-none focus:border-quantum/50"
              />
              <ToolbarBtn variant="secondary" type="submit">
                <Search size={12} /> Find
              </ToolbarBtn>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {PII_PATTERNS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => void findAndMark((s) => p.regex.test(s), "pii")}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-crimson/30 bg-crimson/10 text-crimson hover:bg-crimson/20 cursor-pointer"
                >
                  + {p.label}
                </button>
              ))}
            </div>

            {matchMsg && <p className="text-[11px] font-mono text-quantum">{matchMsg}</p>}
          </SectionCard>

          <SectionCard title="Redaction Appearance & Security">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                  Box Color
                </span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-full rounded-lg border border-foreground/15 dark:border-white/12 cursor-pointer"
                />
              </label>
              <InputField
                label="Overlay Label (optional)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="REDACTED"
              />
            </div>
            <ToggleSwitch
              label="Flatten all pages (not just redacted ones)"
              checked={flattenAllPages}
              onChange={setFlattenAllPages}
            />
            <ToggleSwitch
              label="Strip document metadata"
              checked={stripMetadata}
              onChange={setStripMetadata}
            />
          </SectionCard>

          <SectionCard title={`Page ${activePage + 1} Marks (${pageRects.length})`}>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {pageRects.map((r, idx) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg border border-foreground/10 dark:border-white/8"
                >
                  <span className="truncate font-mono">
                    #{idx + 1} {r.matchedText ? `"${r.matchedText}"` : "Manual box"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRedactions((prev) => prev.filter((item) => item.id !== r.id))
                    }
                    className="text-foreground/45 hover:text-crimson cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {pageRects.length === 0 && (
                <p className="text-xs text-foreground/50">
                  Drag across any area on the page to draw a redaction box.
                </p>
              )}
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <ToolbarBtn
              variant="secondary"
              disabled={activePage === 0}
              onClick={() =>
                void loadPage(file!, activePage - 1).then(() =>
                  setActivePage(activePage - 1)
                )
              }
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
                onClick={() =>
                  void loadPage(file!, activePage + 1).then(() =>
                    setActivePage(activePage + 1)
                  )
                }
              >
                Next →
              </ToolbarBtn>
            </div>
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-2 sm:p-4 rounded-2xl overflow-auto overscroll-contain max-h-[75dvh]">
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative inline-block shadow-xl bg-white select-none touch-none cursor-crosshair shrink-0"
              style={{
                width: zoom === null ? undefined : `${Math.round(zoom * 100)}%`,
                minWidth: zoom === null ? undefined : `${Math.round(zoom * 320)}px`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Redact page"
                draggable={false}
                className={`${
                  zoom === null ? "max-h-[66dvh] w-auto max-w-full" : "w-full h-auto"
                } block pointer-events-none`}
              />

              {pageRects.map((r) => (
                <div
                  key={r.id}
                  style={{
                    left: `${r.x * 100}%`,
                    top: `${r.y * 100}%`,
                    width: `${r.width * 100}%`,
                    height: `${r.height * 100}%`,
                    backgroundColor: color,
                  }}
                  className="absolute border border-crimson flex items-center justify-center text-[9px] font-bold text-white pointer-events-none opacity-85"
                >
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
