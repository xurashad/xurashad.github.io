"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowRight,
  Search,
  X,
  ChevronDown,
  Clock,
  Workflow,
  Combine,
  Scissors,
  Trash2,
  FileOutput,
  LayoutGrid,
  Camera,
  Minimize2,
  Wrench,
  ScanText,
  Images,
  FileText,
  Presentation,
  Table2,
  Code2,
  FileDown,
  FileSpreadsheet,
  Archive,
  RotateCw,
  Hash,
  Stamp,
  Crop,
  PenTool,
  FormInput,
  Unlock,
  Lock,
  PenLine,
  EyeOff,
  GitCompare,
  Sparkles,
} from "lucide-react";

import {
  CATEGORY_META,
  CATEGORY_ORDER,
  TOOL_REGISTRY,
  type ToolCategory,
  type ToolDefinition,
  type ToolId,
} from "./lib/types";
import type { CommonToolProps } from "./components/SharedUI";

function ToolLoadingSkeleton() {
  return (
    <div
      className="w-full glass-card border border-foreground/10 dark:border-white/8 p-5 sm:p-8 space-y-5 animate-pulse"
      role="status"
      aria-label="Loading PDF tool"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 w-44 rounded-lg bg-foreground/10 dark:bg-white/10" />
          <div className="h-3 w-64 max-w-[70vw] rounded-lg bg-foreground/[0.06] dark:bg-white/5" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 rounded-xl bg-foreground/10 dark:bg-white/10" />
          <div className="h-9 w-28 rounded-xl bg-quantum/20" />
        </div>
      </div>
      <div className="min-h-56 rounded-2xl border-2 border-dashed border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/20 flex flex-col items-center justify-center gap-3 p-8">
        <div className="w-10 h-10 rounded-full bg-quantum/20" />
        <div className="h-3.5 w-48 rounded bg-foreground/10 dark:bg-white/10" />
        <div className="h-2.5 w-36 rounded bg-foreground/[0.06] dark:bg-white/5" />
      </div>
    </div>
  );
}

// ── Code-split all 30 PDF tools via next/dynamic (ssr: false) ──────────────
const MergeTool = dynamic<CommonToolProps>(
  () => import("./components/MergeTool").then((m) => m.MergeTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const SplitTool = dynamic<CommonToolProps>(
  () => import("./components/SplitTool").then((m) => m.SplitTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const RemovePagesTool = dynamic<CommonToolProps>(
  () => import("./components/RemovePagesTool").then((m) => m.RemovePagesTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const ExtractTool = dynamic<CommonToolProps>(
  () => import("./components/ExtractTool").then((m) => m.ExtractTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const OrganizeTool = dynamic<CommonToolProps>(
  () => import("./components/OrganizeTool").then((m) => m.OrganizeTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const ScanToPdfTool = dynamic<CommonToolProps>(
  () => import("./components/ScanToPdfTool").then((m) => m.ScanToPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const CompressTool = dynamic<CommonToolProps>(
  () => import("./components/CompressTool").then((m) => m.CompressTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const RepairTool = dynamic<CommonToolProps>(
  () => import("./components/RepairTool").then((m) => m.RepairTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const OcrTool = dynamic<CommonToolProps>(
  () => import("./components/OcrTool").then((m) => m.OcrTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const ImagesToPdfTool = dynamic<CommonToolProps>(
  () => import("./components/ImagesToPdfTool").then((m) => m.ImagesToPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const WordToPdfTool = dynamic<CommonToolProps>(
  () => import("./components/WordToPdfTool").then((m) => m.WordToPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PowerPointToPdfTool = dynamic<CommonToolProps>(
  () => import("./components/PowerPointToPdfTool").then((m) => m.PowerPointToPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const ExcelToPdfTool = dynamic<CommonToolProps>(
  () => import("./components/ExcelToPdfTool").then((m) => m.ExcelToPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const HtmlToPdfTool = dynamic<CommonToolProps>(
  () => import("./components/HtmlToPdfTool").then((m) => m.HtmlToPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PdfToImagesTool = dynamic<CommonToolProps>(
  () => import("./components/PdfToImagesTool").then((m) => m.PdfToImagesTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PdfToWordTool = dynamic<CommonToolProps>(
  () => import("./components/PdfToWordTool").then((m) => m.PdfToWordTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PdfToPowerPointTool = dynamic<CommonToolProps>(
  () => import("./components/PdfToPowerPointTool").then((m) => m.PdfToPowerPointTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PdfToExcelTool = dynamic<CommonToolProps>(
  () => import("./components/PdfToExcelTool").then((m) => m.PdfToExcelTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PdfToPdfATool = dynamic<CommonToolProps>(
  () => import("./components/PdfToPdfATool").then((m) => m.PdfToPdfATool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const RotateTool = dynamic<CommonToolProps>(
  () => import("./components/RotateTool").then((m) => m.RotateTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PageNumbersTool = dynamic<CommonToolProps>(
  () => import("./components/PageNumbersTool").then((m) => m.PageNumbersTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const WatermarkTool = dynamic<CommonToolProps>(
  () => import("./components/WatermarkTool").then((m) => m.WatermarkTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const CropTool = dynamic<CommonToolProps>(
  () => import("./components/CropTool").then((m) => m.CropTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const EditPdfTool = dynamic<CommonToolProps>(
  () => import("./components/EditPdfTool").then((m) => m.EditPdfTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const PdfFormsTool = dynamic<CommonToolProps>(
  () => import("./components/PdfFormsTool").then((m) => m.PdfFormsTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const UnlockTool = dynamic<CommonToolProps>(
  () => import("./components/UnlockTool").then((m) => m.UnlockTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const ProtectTool = dynamic<CommonToolProps>(
  () => import("./components/ProtectTool").then((m) => m.ProtectTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const SignTool = dynamic<CommonToolProps>(
  () => import("./components/SignTool").then((m) => m.SignTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const RedactTool = dynamic<CommonToolProps>(
  () => import("./components/RedactTool").then((m) => m.RedactTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);
const CompareTool = dynamic<CommonToolProps>(
  () => import("./components/CompareTool").then((m) => m.CompareTool),
  { ssr: false, loading: ToolLoadingSkeleton }
);

const TOOL_ICONS: Record<
  Exclude<ToolId, "select">,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  "merge-pdf": Combine,
  "split-pdf": Scissors,
  "remove-pages": Trash2,
  "extract-pages": FileOutput,
  "organize-pdf": LayoutGrid,
  "scan-to-pdf": Camera,
  "compress-pdf": Minimize2,
  "repair-pdf": Wrench,
  "ocr-pdf": ScanText,
  "jpg-to-pdf": Images,
  "word-to-pdf": FileText,
  "powerpoint-to-pdf": Presentation,
  "excel-to-pdf": Table2,
  "html-to-pdf": Code2,
  "pdf-to-jpg": FileDown,
  "pdf-to-word": FileText,
  "pdf-to-powerpoint": Presentation,
  "pdf-to-excel": FileSpreadsheet,
  "pdf-to-pdfa": Archive,
  "rotate-pdf": RotateCw,
  "add-page-numbers": Hash,
  "add-watermark": Stamp,
  "crop-pdf": Crop,
  "edit-pdf": PenTool,
  "pdf-forms": FormInput,
  "unlock-pdf": Unlock,
  "protect-pdf": Lock,
  "sign-pdf": PenLine,
  "redact-pdf": EyeOff,
  "compare-pdf": GitCompare,
};

interface QuickWorkflow {
  id: string;
  label: string;
  description: string;
  steps: Array<Exclude<ToolId, "select">>;
}

const QUICK_WORKFLOWS: QuickWorkflow[] = [
  {
    id: "scan-ocr-compress",
    label: "Scan → OCR → Compress",
    description: "Capture paper docs, make searchable, shrink size",
    steps: ["scan-to-pdf", "ocr-pdf", "compress-pdf"],
  },
  {
    id: "merge-number-protect",
    label: "Merge → Number → Protect",
    description: "Combine PDFs, paginate, and lock with AES-256",
    steps: ["merge-pdf", "add-page-numbers", "protect-pdf"],
  },
  {
    id: "word-sign-pdfa",
    label: "Word → Sign → PDF/A",
    description: "Convert DOCX, apply signature, archive ISO",
    steps: ["word-to-pdf", "sign-pdf", "pdf-to-pdfa"],
  },
  {
    id: "split-redact-protect",
    label: "Split → Redact → Protect",
    description: "Extract pages, burn PII, encrypt output",
    steps: ["split-pdf", "redact-pdf", "protect-pdf"],
  },
  {
    id: "edit-watermark-compress",
    label: "Edit → Watermark → Compress",
    description: "Annotate, stamp draft notice, optimize",
    steps: ["edit-pdf", "add-watermark", "compress-pdf"],
  },
];

const RECENT_STORAGE_KEY = "pdf-tools:recent-v1";
const MAX_RECENT_TOOLS = 6;
const VALID_TOOL_IDS = new Set<string>(TOOL_REGISTRY.map((t) => t.id));

function readRecentTools(): Array<Exclude<ToolId, "select">> {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is Exclude<ToolId, "select"> => typeof id === "string" && VALID_TOOL_IDS.has(id))
      .slice(0, MAX_RECENT_TOOLS);
  } catch {
    return [];
  }
}

function writeRecentTools(ids: Array<Exclude<ToolId, "select">>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_RECENT_TOOLS)));
  } catch {
    // Ignore storage quota errors
  }
}

function ToolCard({
  tool,
  onSelect,
}: {
  tool: ToolDefinition;
  onSelect: (id: Exclude<ToolId, "select">) => void;
}) {
  const Icon = TOOL_ICONS[tool.id];
  const meta = CATEGORY_META[tool.category];

  return (
    <button
      type="button"
      onClick={() => onSelect(tool.id)}
      className={`glass-card p-5 flex flex-col items-start text-left gap-3 cursor-pointer border border-foreground/10 dark:border-white/8 transition-all duration-200 hover:-translate-y-0.5 ${meta.cardHoverBorder} group`}
    >
      <div className="w-full flex items-start justify-between gap-2">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${meta.iconBg} ${meta.iconBorder} group-hover:scale-105 transition-transform`}
        >
          <Icon size={20} className={meta.iconText} />
        </div>
        {tool.badge && (
          <span
            className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${meta.badgeCls}`}
          >
            {tool.badge}
          </span>
        )}
      </div>

      <div>
        <h3 className="font-semibold text-sm text-foreground/90 mb-1 group-hover:text-quantum transition-colors">
          {tool.title}
        </h3>
        <p className="text-xs text-foreground/55 leading-relaxed line-clamp-3">
          {tool.description}
        </p>
      </div>
    </button>
  );
}

export function PdfToolsApp() {
  const [mode, setMode] = useState<ToolId>("select");
  const [activeCategory, setActiveCategory] = useState<"all" | ToolCategory>("all");
  const [search, setSearch] = useState("");
  const [handoffFile, setHandoffFile] = useState<File | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [recentIds, setRecentIds] = useState<Array<Exclude<ToolId, "select">>>([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState<string | null>(null);

  const switcherRef = useRef<HTMLDivElement | null>(null);

  const recordRecent = useCallback((id: Exclude<ToolId, "select">) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, MAX_RECENT_TOOLS);
      writeRecentTools(next);
      return next;
    });
  }, []);

  // Hydrate deep-link ?tool=<id> and recent tools safely in static export
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tool") as ToolId | null;
    const timer = window.setTimeout(() => {
      const saved = readRecentTools();
      if (saved.length) setRecentIds(saved);
      if (t && TOOL_REGISTRY.some((item) => item.id === t)) {
        setMode(t);
        if (t !== "select") {
          setRecentIds((prev) => {
            const base = prev.length ? prev : saved;
            const next = [t, ...base.filter((item) => item !== t)].slice(0, MAX_RECENT_TOOLS);
            writeRecentTools(next);
            return next;
          });
        }
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Close tool switcher dropdown on outside click or Escape key
  useEffect(() => {
    if (!switcherOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [switcherOpen]);

  const selectTool = useCallback(
    (id: ToolId, file: File | null = null, keepWorkflow = false) => {
      setHandoffFile(file);
      setMode(id);
      setSwitcherOpen(false);
      if (id === "select" || !keepWorkflow) {
        setActiveWorkflowId(null);
      }
      if (id !== "select") {
        recordRecent(id);
      }
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (id === "select") {
          url.searchParams.delete("tool");
          url.searchParams.delete("session");
          url.searchParams.delete("mobile");
        } else {
          url.searchParams.set("tool", id);
        }
        window.history.replaceState({}, "", url.toString());
      }
    },
    [recordRecent]
  );

  const startWorkflow = useCallback(
    (wf: QuickWorkflow) => {
      setActiveWorkflowId(wf.id);
      selectTool(wf.steps[0], null, true);
    },
    [selectTool]
  );

  const clearRecent = useCallback(() => {
    setRecentIds([]);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(RECENT_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
  }, []);

  const back = useCallback(() => selectTool("select", null, false), [selectTool]);

  const handleHandoff = useCallback(
    (targetTool: ToolId, file: File) => {
      const wf = activeWorkflowId
        ? QUICK_WORKFLOWS.find((w) => w.id === activeWorkflowId)
        : null;
      const keep = Boolean(wf && targetTool !== "select" && wf.steps.includes(targetTool));
      selectTool(targetTool, file, keep);
    },
    [activeWorkflowId, selectTool]
  );

  const recentTools = useMemo(
    () =>
      recentIds
        .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [recentIds]
  );

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOL_REGISTRY.filter((t) => {
      const catMatch = activeCategory === "all" || t.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        CATEGORY_META[t.category].label.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, search]);

  // ── Hub View ─────────────────────────────────────────────────────────────
  if (mode === "select") {
    const showGrouped = activeCategory === "all" && !search.trim();

    return (
      <div className="space-y-7">
        {/* Search & Category Filters */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-lg">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search all 30 PDF tools (e.g. merge, OCR, redact, sign, word)…"
                className="w-full min-h-10 pl-10 pr-10 py-2.5 rounded-xl glass border border-foreground/12 dark:border-white/10 bg-transparent text-sm text-foreground/90 placeholder:text-foreground/40 focus:outline-none focus:border-quantum/50 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-foreground/45 hover:text-foreground cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-foreground/55">
              <Sparkles size={13} className="text-quantum" />
              <span>
                {filteredTools.length} of {TOOL_REGISTRY.length} tools
              </span>
            </div>
          </div>

          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 min-h-10 sm:min-h-0 text-xs font-mono px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-quantum/15 text-quantum border-quantum/40 shadow-[0_0_16px_rgba(0,195,245,0.16)]"
                  : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
              }`}
            >
              All Tools ({TOOL_REGISTRY.length})
            </button>
            {CATEGORY_ORDER.map((catId) => {
              const meta = CATEGORY_META[catId];
              const count = TOOL_REGISTRY.filter((t) => t.category === catId).length;
              const isActive = activeCategory === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => setActiveCategory(catId)}
                  className={`shrink-0 min-h-10 sm:min-h-0 text-xs font-mono px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                    isActive
                      ? meta.activeTabCls
                      : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
                  }`}
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Tools & Multi-Step Quick Workflows Strip */}
        {showGrouped && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
            {recentTools.length > 0 && (
              <div className="xl:col-span-5 glass-card border border-foreground/10 dark:border-white/8 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-foreground/55">
                    <Clock size={12} className="text-quantum" />
                    Recent Tools
                  </div>
                  <button
                    type="button"
                    onClick={clearRecent}
                    className="text-[11px] font-mono text-foreground/45 hover:text-crimson transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentTools.map((tool) => {
                    const Icon = TOOL_ICONS[tool.id];
                    const meta = CATEGORY_META[tool.category];
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => selectTool(tool.id)}
                        className={`inline-flex items-center gap-1.5 min-h-10 sm:min-h-0 text-xs font-medium px-2.5 py-1.5 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-white/[0.04] hover:border-quantum/45 hover:text-quantum transition-all cursor-pointer`}
                      >
                        <Icon size={13} className={meta.iconText} />
                        <span>{tool.shortTitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              className={`${
                recentTools.length > 0 ? "xl:col-span-7" : "xl:col-span-12"
              } glass-card border border-foreground/10 dark:border-white/8 p-3.5 space-y-2.5`}
            >
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-foreground/55">
                <Workflow size={12} className="text-quantum" />
                Quick Multi-Step Workflows
              </div>
              <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-0.5">
                {QUICK_WORKFLOWS.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => startWorkflow(wf)}
                    title={wf.description}
                    className="shrink-0 min-h-10 sm:min-h-0 inline-flex flex-col items-start text-left px-3 py-2 rounded-xl border border-quantum/25 bg-quantum/[0.06] hover:bg-quantum/12 hover:border-quantum/50 transition-all cursor-pointer group"
                  >
                    <span className="text-xs font-semibold text-foreground/90 group-hover:text-quantum flex items-center gap-1 whitespace-nowrap">
                      {wf.label}
                      <ArrowRight size={11} className="text-quantum opacity-80" />
                    </span>
                    <span className="text-[10px] text-foreground/50 whitespace-nowrap">
                      {wf.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Grouped Sections or Filtered Grid */}
        {showGrouped ? (
          <div className="space-y-10">
            {CATEGORY_ORDER.map((catId) => {
              const meta = CATEGORY_META[catId];
              const tools = TOOL_REGISTRY.filter((t) => t.category === catId);
              return (
                <section key={catId} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-foreground/10 dark:border-white/10 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <h2 className={`text-lg font-serif font-bold ${meta.iconText}`}>
                        {meta.label}
                      </h2>
                      <span className="text-[11px] font-mono text-foreground/45">
                        ({tools.length})
                      </span>
                    </div>
                    <p className="text-xs text-foreground/50">{meta.tagline}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                    {tools.map((tool) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        onSelect={(id) => selectTool(id)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : filteredTools.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                onSelect={(id) => selectTool(id)}
              />
            ))}
          </div>
        ) : (
          <div className="glass-card p-10 text-center space-y-3">
            <p className="text-sm font-medium text-foreground/75">
              No tools matched &ldquo;{search}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setActiveCategory("all");
              }}
              className="text-xs font-mono text-quantum hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    );
  }

  // ── Active Tool Workspace ────────────────────────────────────────────────
  const activeTool = TOOL_REGISTRY.find((t) => t.id === mode)!;
  const activeMeta = CATEGORY_META[activeTool.category];
  const activeWorkflow = activeWorkflowId
    ? QUICK_WORKFLOWS.find((w) => w.id === activeWorkflowId) ?? null
    : null;

  return (
    <div className="space-y-4">
      {/* Breadcrumb & Quick Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-mono text-foreground/50 min-w-0">
          <button
            type="button"
            onClick={back}
            className="inline-flex items-center gap-1.5 min-h-10 sm:min-h-0 px-2.5 py-1 rounded-lg border border-foreground/12 dark:border-white/10 hover:text-quantum hover:border-quantum/40 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft size={12} /> All 30 Tools
          </button>
          <span className="hidden sm:inline">/</span>
          <span className={`hidden sm:inline ${activeMeta.iconText}`}>{activeMeta.label}</span>
          <span>/</span>
          <span className="text-foreground/85 font-semibold truncate max-w-[160px] sm:max-w-none">
            {activeTool.title}
          </span>
        </div>

        <div className="relative" ref={switcherRef}>
          <button
            type="button"
            aria-expanded={switcherOpen}
            aria-haspopup="menu"
            onClick={() => setSwitcherOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 min-h-10 sm:min-h-0 text-xs font-mono px-3 py-1.5 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:text-quantum cursor-pointer"
          >
            Switch Tool{" "}
            <ChevronDown
              size={12}
              className={`transition-transform ${switcherOpen ? "rotate-180" : ""}`}
            />
          </button>

          {switcherOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] max-h-[min(24rem,calc(100dvh-6rem))] overflow-y-auto overscroll-contain rounded-2xl glass border border-foreground/15 dark:border-white/12 shadow-2xl p-2 z-40 space-y-2"
            >
              {CATEGORY_ORDER.map((catId) => (
                <div key={catId} className="space-y-1">
                  <div className="px-2 pt-1 text-[10px] font-mono uppercase tracking-widest text-foreground/45">
                    {CATEGORY_META[catId].label}
                  </div>
                  {TOOL_REGISTRY.filter((t) => t.category === catId).map((t) => (
                    <button
                      key={t.id}
                      role="menuitem"
                      type="button"
                      onClick={() => selectTool(t.id)}
                      className={`w-full text-left min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        t.id === mode
                          ? "bg-quantum/15 text-quantum font-semibold"
                          : "text-foreground/75 hover:bg-foreground/[0.06] dark:hover:bg-white/8"
                      }`}
                    >
                      {t.title}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Active Multi-Step Workflow Stepper */}
      {activeWorkflow && (
        <div className="glass-card border border-quantum/25 bg-quantum/[0.05] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-quantum mr-1">
              <Workflow size={12} /> Workflow:
            </span>
            {activeWorkflow.steps.map((stepId, idx) => {
              const stepTool = TOOL_REGISTRY.find((t) => t.id === stepId);
              const isCurrent = stepId === mode;
              const currentIdx = activeWorkflow.steps.indexOf(mode);
              const isDone = idx < currentIdx;
              return (
                <div key={stepId} className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectTool(stepId, null, true)}
                    className={`min-h-8 sm:min-h-0 px-2.5 py-1 rounded-lg font-mono text-[11px] border transition-colors cursor-pointer ${
                      isCurrent
                        ? "border-quantum bg-quantum/15 text-quantum font-bold"
                        : isDone
                          ? "border-olive/40 bg-olive/10 text-olive-600 dark:text-olive-400"
                          : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
                    }`}
                  >
                    {idx + 1}. {stepTool?.shortTitle ?? stepId}
                  </button>
                  {idx < activeWorkflow.steps.length - 1 && (
                    <ArrowRight size={11} className="text-foreground/35" />
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setActiveWorkflowId(null)}
            aria-label="Dismiss workflow"
            className="text-foreground/45 hover:text-foreground p-1 cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Tool Component Render */}
      {mode === "merge-pdf" && (
        <MergeTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "split-pdf" && (
        <SplitTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "remove-pages" && (
        <RemovePagesTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "extract-pages" && (
        <ExtractTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "organize-pdf" && (
        <OrganizeTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "scan-to-pdf" && (
        <ScanToPdfTool onBack={back} onHandoff={handleHandoff} />
      )}

      {mode === "compress-pdf" && (
        <CompressTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "repair-pdf" && (
        <RepairTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "ocr-pdf" && (
        <OcrTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}

      {mode === "jpg-to-pdf" && (
        <ImagesToPdfTool onBack={back} onHandoff={handleHandoff} />
      )}
      {mode === "word-to-pdf" && (
        <WordToPdfTool onBack={back} onHandoff={handleHandoff} />
      )}
      {mode === "powerpoint-to-pdf" && (
        <PowerPointToPdfTool onBack={back} onHandoff={handleHandoff} />
      )}
      {mode === "excel-to-pdf" && (
        <ExcelToPdfTool onBack={back} onHandoff={handleHandoff} />
      )}
      {mode === "html-to-pdf" && (
        <HtmlToPdfTool onBack={back} onHandoff={handleHandoff} />
      )}

      {mode === "pdf-to-jpg" && (
        <PdfToImagesTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "pdf-to-word" && (
        <PdfToWordTool onBack={back} initialFile={handoffFile} />
      )}
      {mode === "pdf-to-powerpoint" && (
        <PdfToPowerPointTool onBack={back} initialFile={handoffFile} />
      )}
      {mode === "pdf-to-excel" && (
        <PdfToExcelTool onBack={back} initialFile={handoffFile} />
      )}
      {mode === "pdf-to-pdfa" && (
        <PdfToPdfATool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}

      {mode === "rotate-pdf" && (
        <RotateTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "add-page-numbers" && (
        <PageNumbersTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "add-watermark" && (
        <WatermarkTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "crop-pdf" && (
        <CropTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "edit-pdf" && (
        <EditPdfTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "pdf-forms" && (
        <PdfFormsTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}

      {mode === "unlock-pdf" && (
        <UnlockTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "protect-pdf" && (
        <ProtectTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "sign-pdf" && (
        <SignTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "redact-pdf" && (
        <RedactTool onBack={back} initialFile={handoffFile} onHandoff={handleHandoff} />
      )}
      {mode === "compare-pdf" && (
        <CompareTool onBack={back} initialFile={handoffFile} />
      )}
    </div>
  );
}
