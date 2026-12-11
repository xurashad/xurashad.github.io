"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  Search,
  X,
  ChevronDown,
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

import { MergeTool } from "./components/MergeTool";
import { SplitTool } from "./components/SplitTool";
import { RemovePagesTool } from "./components/RemovePagesTool";
import { ExtractTool } from "./components/ExtractTool";
import { OrganizeTool } from "./components/OrganizeTool";
import { ScanToPdfTool } from "./components/ScanToPdfTool";
import { CompressTool } from "./components/CompressTool";
import { RepairTool } from "./components/RepairTool";
import { OcrTool } from "./components/OcrTool";
import { ImagesToPdfTool } from "./components/ImagesToPdfTool";
import { WordToPdfTool } from "./components/WordToPdfTool";
import { PowerPointToPdfTool } from "./components/PowerPointToPdfTool";
import { ExcelToPdfTool } from "./components/ExcelToPdfTool";
import { HtmlToPdfTool } from "./components/HtmlToPdfTool";
import { PdfToImagesTool } from "./components/PdfToImagesTool";
import { PdfToWordTool } from "./components/PdfToWordTool";
import { PdfToPowerPointTool } from "./components/PdfToPowerPointTool";
import { PdfToExcelTool } from "./components/PdfToExcelTool";
import { PdfToPdfATool } from "./components/PdfToPdfATool";
import { RotateTool } from "./components/RotateTool";
import { PageNumbersTool } from "./components/PageNumbersTool";
import { WatermarkTool } from "./components/WatermarkTool";
import { CropTool } from "./components/CropTool";
import { EditPdfTool } from "./components/EditPdfTool";
import { PdfFormsTool } from "./components/PdfFormsTool";
import { UnlockTool } from "./components/UnlockTool";
import { ProtectTool } from "./components/ProtectTool";
import { SignTool } from "./components/SignTool";
import { RedactTool } from "./components/RedactTool";
import { CompareTool } from "./components/CompareTool";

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

  // Sync deep-link ?tool=<id> safely in static export
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tool") as ToolId | null;
    if (!t || !TOOL_REGISTRY.some((item) => item.id === t)) return;
    const timer = window.setTimeout(() => setMode(t), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const selectTool = (id: ToolId, file: File | null = null) => {
    setHandoffFile(file);
    setMode(id);
    setSwitcherOpen(false);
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
  };

  const back = () => selectTool("select", null);

  const handleHandoff = (targetTool: ToolId, file: File) => {
    selectTool(targetTool, file);
  };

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
      <div className="space-y-8">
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
                className="w-full pl-10 pr-9 py-2.5 rounded-xl glass border border-foreground/12 dark:border-white/10 bg-transparent text-sm text-foreground/90 placeholder:text-foreground/40 focus:outline-none focus:border-quantum/50 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-foreground/55">
              <Sparkles size={13} className="text-quantum" />
              <span>{filteredTools.length} of {TOOL_REGISTRY.length} tools</span>
            </div>
          </div>

          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 text-xs font-mono px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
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
                  className={`shrink-0 text-xs font-mono px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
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

  return (
    <div className="space-y-4">
      {/* Breadcrumb & Quick Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-mono text-foreground/50">
          <button
            type="button"
            onClick={back}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-foreground/12 dark:border-white/10 hover:text-quantum hover:border-quantum/40 transition-colors cursor-pointer"
          >
            <ArrowLeft size={12} /> All 30 Tools
          </button>
          <span>/</span>
          <span className={activeMeta.iconText}>{activeMeta.label}</span>
          <span>/</span>
          <span className="text-foreground/85 font-semibold">{activeTool.title}</span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:text-quantum cursor-pointer"
          >
            Switch Tool <ChevronDown size={12} />
          </button>

          {switcherOpen && (
            <div className="absolute right-0 mt-2 w-72 max-h-96 overflow-y-auto rounded-2xl glass border border-foreground/15 dark:border-white/12 shadow-2xl p-2 z-40 space-y-2">
              {CATEGORY_ORDER.map((catId) => (
                <div key={catId} className="space-y-1">
                  <div className="px-2 pt-1 text-[10px] font-mono uppercase tracking-widest text-foreground/45">
                    {CATEGORY_META[catId].label}
                  </div>
                  {TOOL_REGISTRY.filter((t) => t.category === catId).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectTool(t.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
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
