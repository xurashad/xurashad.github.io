"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  List,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Plus,
  Quote,
  Search,
  Sun,
  X,
} from "lucide-react";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import { MobilePdfCanvasViewer } from "../../../../books/_components/MobilePdfCanvasViewer";
import {
  BOOK_META,
  BOOK_TOC_SECTIONS,
  findActiveChapter,
  formatBookPageLabel,
} from "../_data/bookTocData";
import { BookCitePanel } from "./BookCitePanel";

export type BookEdition = "dark" | "light";

interface BookReaderLabProps {
  theme: ScienceSuiteTheme;
  initialPage?: number;
  initialEdition?: BookEdition;
  studioMode?: boolean;
  onPageChange?: (page: number) => void;
  onEditionChange?: (edition: BookEdition) => void;
}

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

const clampPage = (p: number, maxPages: number = BOOK_META.pageCount): number =>
  Math.max(1, Math.min(maxPages, Math.round(p)));

function detectMobilePdfMode(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isCoarseSmall =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches &&
    window.innerWidth < 1024;
  return isIOS || isAndroid || isCoarseSmall || window.innerWidth < 768;
}

export function BookReaderLab({
  theme,
  initialPage = 1,
  initialEdition,
  studioMode = false,
  onPageChange,
  onEditionChange,
}: BookReaderLabProps) {
  const startPage = clampPage(initialPage);

  const [edition, setEdition] = useState<BookEdition>(initialEdition ?? theme);
  const [currentPage, setCurrentPage] = useState(startPage);
  const [pageInput, setPageInput] = useState(String(startPage));
  const [tocOpen, setTocOpen] = useState(false);
  const [useCanvasViewer, setUseCanvasViewer] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [tocQuery, setTocQuery] = useState("");
  const [collapsedParts, setCollapsedParts] = useState<Record<string, boolean>>({});
  const [fullscreen, setFullscreen] = useState(false);
  const [citeOpen, setCiteOpen] = useState(false);

  const isDarkEdition = edition === "dark";
  const activePdfUrl = isDarkEdition ? BOOK_META.darkPdfUrl : BOOK_META.pdfUrl;
  const activeDownloadName = isDarkEdition
    ? BOOK_META.darkDownloadFilename
    : BOOK_META.downloadFilename;
  const activeSizeLabel = isDarkEdition
    ? BOOK_META.darkFileSizeLabel
    : BOOK_META.fileSizeLabel;
  const altEdition: BookEdition = isDarkEdition ? "light" : "dark";
  const altPdfUrl = isDarkEdition ? BOOK_META.pdfUrl : BOOK_META.darkPdfUrl;
  const altDownloadName = isDarkEdition
    ? BOOK_META.downloadFilename
    : BOOK_META.darkDownloadFilename;

  // Hydration-safe initial TOC state + responsive PDF engine selection
  useEffect(() => {
    const syncViewport = () => {
      setUseCanvasViewer(detectMobilePdfMode());
    };
    const initTimer = window.setTimeout(() => {
      setTocOpen(window.innerWidth >= 1024);
      syncViewport();
    }, 0);
    window.addEventListener("resize", syncViewport);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("resize", syncViewport);
    };
  }, []);

  const jumpToPage = useCallback(
    (target: number) => {
      const clamped = clampPage(target);
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      onPageChange?.(clamped);
    },
    [onPageChange],
  );

  const switchEdition = useCallback(
    (next: BookEdition) => {
      setEdition(next);
      onEditionChange?.(next);
    },
    [onEditionChange],
  );

  const adjustZoom = useCallback((delta: number) => {
    setZoom((z) => {
      const next = Math.round((z + delta) * 100) / 100;
      return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "Escape" && fullscreen) {
        setFullscreen(false);
        return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "[") {
        e.preventDefault();
        jumpToPage(currentPage - 1);
      } else if (e.key === "]") {
        e.preventDefault();
        jumpToPage(currentPage + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentPage, fullscreen, jumpToPage]);

  // Lock body scroll in expanded fullscreen reader mode
  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [fullscreen]);

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      jumpToPage(parsed);
    }
  };

  const filteredSections = useMemo(() => {
    const q = tocQuery.trim().toLowerCase();
    if (!q) return BOOK_TOC_SECTIONS;
    return BOOK_TOC_SECTIONS.map((sec) => {
      const partMatches =
        sec.label.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q);
      const matchingEntries = sec.entries.filter(
        (en) =>
          en.title.toLowerCase().includes(q) ||
          en.label.toLowerCase().includes(q) ||
          (en.texFile && en.texFile.toLowerCase().includes(q)),
      );
      if (partMatches) return sec;
      if (matchingEntries.length === 0) return null;
      return { ...sec, entries: matchingEntries };
    }).filter((s): s is (typeof BOOK_TOC_SECTIONS)[number] => s !== null);
  }, [tocQuery]);

  const activeChapter = useMemo(() => findActiveChapter(currentPage), [currentPage]);
  const iframeSrc = `${activePdfUrl}#page=${currentPage}&view=FitH`;

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-[70] flex flex-col p-0 sm:p-3 bg-[#040716]/95 backdrop-blur-md"
          : studioMode
            ? "flex flex-1 min-h-0 flex-col"
            : "space-y-4"
      }
      style={{ color: "var(--sci-ink)" }}
    >
      {/* Compact Header (hidden in fullscreen and studioMode) */}
      {!fullscreen && !studioMode && (
        <div className="sci-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-md"
              style={{
                background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 55%, #9333ea 100%)",
              }}
            >
              <BookOpen size={20} />
            </span>
            <div className="min-w-0">
              <div
                className="text-[11px] sci-mono uppercase tracking-[0.18em]"
                style={{ color: "var(--sci-cyan)" }}
              >
                {`// Celestial Treatise · Light & Dark PDF Editions · 658 Pages · Updated ${BOOK_META.lastUpdatedLabel}`}
              </div>
              <h1 className="sci-serif text-xl sm:text-2xl font-bold truncate">
                {BOOK_META.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] sci-mono">
            <button
              type="button"
              onClick={() => setCiteOpen((c) => !c)}
              className={`sci-pill inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer ${
                citeOpen ? "sci-pill-active" : ""
              }`}
              title="Show and copy BibTeX citation"
              aria-expanded={citeOpen}
            >
              <Quote size={12} />
              <span>Cite (BibTeX)</span>
            </button>
            <a
              href={altPdfUrl}
              download={altDownloadName}
              className="sci-pill inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
              title={`Download ${altEdition === "dark" ? "Dark" : "Light"} Celestial PDF edition`}
            >
              {altEdition === "dark" ? <Moon size={12} /> : <Sun size={12} />}
              <span>{altEdition === "dark" ? "Dark PDF" : "Light PDF"}</span>
            </a>
            <a
              href={activePdfUrl}
              download={activeDownloadName}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-md transition hover:brightness-110"
              style={{ background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)" }}
            >
              <Download size={13} />
              <span>
                Download {isDarkEdition ? "Dark" : "Light"} ({activeSizeLabel})
              </span>
            </a>
          </div>
        </div>
      )}

      {/* Main Responsive PDF Reader Shell */}
      <div
        className={`sci-card overflow-hidden flex flex-col ${
          studioMode ? "rounded-none sm:rounded-2xl border-x-0 sm:border-x border-b-0 sm:border-b" : "rounded-2xl"
        } ${
          fullscreen || studioMode
            ? "flex-1 min-h-0"
            : "h-[calc(100dvh-195px)] min-h-[600px] max-h-[980px]"
        }`}
      >
        {/* Top Reader Toolbar */}
        <div
          className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 border-b text-xs overflow-x-auto"
          style={{
            background: "var(--sci-surface-alt)",
            borderColor: "var(--sci-border)",
          }}
        >
          {/* Left: TOC Toggle + Desktop Page Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTocOpen((o) => !o)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer transition shrink-0 ${
                tocOpen ? "sci-pill-active" : ""
              }`}
              style={
                tocOpen
                  ? undefined
                  : {
                      background: "var(--sci-surface)",
                      borderColor: "var(--sci-border)",
                      color: "var(--sci-ink)",
                    }
              }
              aria-label="Toggle Table of Contents"
            >
              <List size={13} />
              <span className="hidden sm:inline">Contents</span>
            </button>

            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => jumpToPage(currentPage - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: "var(--sci-surface)",
                  borderColor: "var(--sci-border)",
                  color: "var(--sci-ink)",
                }}
                aria-label="Previous page"
                title="Previous page ([)"
              >
                <ChevronLeft size={14} />
              </button>

              <form onSubmit={handlePageSubmit} className="flex items-center gap-1">
                <label htmlFor="theophys-pdf-page" className="sr-only">
                  PDF Page Number
                </label>
                <input
                  id="theophys-pdf-page"
                  type="number"
                  min={1}
                  max={BOOK_META.pageCount}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  className="w-14 rounded-lg border px-2 py-1 text-center text-xs sci-mono outline-none"
                  style={{
                    background: "var(--sci-surface)",
                    borderColor: "var(--sci-border-strong)",
                    color: "var(--sci-ink)",
                  }}
                />
                <span className="sci-mono text-[11px]" style={{ color: "var(--sci-ink-muted)" }}>
                  / {BOOK_META.pageCount}
                </span>
                <button
                  type="submit"
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer"
                  style={{
                    background: "var(--sci-accent-soft)",
                    borderColor: "var(--sci-border-strong)",
                    color: "var(--sci-cyan)",
                  }}
                >
                  Go
                </button>
              </form>

              <button
                type="button"
                disabled={currentPage >= BOOK_META.pageCount}
                onClick={() => jumpToPage(currentPage + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: "var(--sci-surface)",
                  borderColor: "var(--sci-border)",
                  color: "var(--sci-ink)",
                }}
                aria-label="Next page"
                title="Next page (])"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Right: Edition Switcher, Mobile Zoom (Canvas Mode), Cite, New Tab, Fullscreen */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center rounded-lg border p-0.5 shrink-0"
              style={{
                background: "var(--sci-surface)",
                borderColor: "var(--sci-border)",
              }}
              role="group"
              aria-label="Book PDF Edition"
            >
              <button
                type="button"
                onClick={() => switchEdition("dark")}
                className={`inline-flex items-center gap-1 rounded-md px-2 sm:px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition ${
                  isDarkEdition ? "sci-pill-active" : ""
                }`}
                style={isDarkEdition ? undefined : { color: "var(--sci-ink-soft)" }}
                title="Natively compiled Dark Celestial Edition"
              >
                <Moon size={12} />
                <span>Dark<span className="hidden sm:inline"> Edition</span></span>
              </button>
              <button
                type="button"
                onClick={() => switchEdition("light")}
                className={`inline-flex items-center gap-1 rounded-md px-2 sm:px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition ${
                  !isDarkEdition ? "sci-pill-active" : ""
                }`}
                style={!isDarkEdition ? undefined : { color: "var(--sci-ink-soft)" }}
                title="Natively compiled Light Celestial Edition"
              >
                <Sun size={12} />
                <span>Light<span className="hidden sm:inline"> Edition</span></span>
              </button>
            </div>

            {useCanvasViewer && (
              <div
                className="flex items-center rounded-lg border p-0.5 shrink-0"
                style={{
                  background: "var(--sci-surface)",
                  borderColor: "var(--sci-border)",
                }}
                role="group"
                aria-label="Page zoom controls"
              >
                <button
                  type="button"
                  disabled={zoom <= MIN_ZOOM}
                  onClick={() => adjustZoom(-ZOOM_STEP)}
                  className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer disabled:opacity-35"
                  style={{ color: "var(--sci-ink)" }}
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <Minus size={12} />
                </button>
                <span
                  className="hidden sm:inline px-1 text-[10px] sci-mono"
                  style={{ color: "var(--sci-ink-muted)" }}
                >
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  disabled={zoom >= MAX_ZOOM}
                  onClick={() => adjustZoom(ZOOM_STEP)}
                  className="flex h-6 w-6 items-center justify-center rounded-md cursor-pointer disabled:opacity-35"
                  style={{ color: "var(--sci-ink)" }}
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <Plus size={12} />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCiteOpen((c) => !c)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-medium cursor-pointer hover:border-[var(--sci-border-strong)] shrink-0 ${
                citeOpen ? "sci-pill-active" : ""
              }`}
              style={
                citeOpen
                  ? undefined
                  : {
                      background: "var(--sci-surface)",
                      borderColor: "var(--sci-border)",
                      color: "var(--sci-ink-soft)",
                    }
              }
              title="Show and copy BibTeX citation"
              aria-label="Toggle BibTeX citation"
              aria-expanded={citeOpen}
            >
              <Quote size={13} />
              <span className="hidden sm:inline">Cite</span>
            </button>

            <a
              href={iframeSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-medium hover:border-[var(--sci-border-strong)] shrink-0"
              style={{
                background: "var(--sci-surface)",
                borderColor: "var(--sci-border)",
                color: "var(--sci-ink-soft)",
              }}
              title="Open active PDF edition in new tab"
              aria-label="Open PDF in new tab"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">New Tab</span>
            </a>

            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer hover:border-[var(--sci-border-strong)] shrink-0"
              style={{
                background: "var(--sci-surface)",
                borderColor: "var(--sci-border)",
                color: "var(--sci-cyan)",
              }}
              title={fullscreen ? "Exit Fullscreen (Esc)" : "Fullscreen Reader"}
              aria-label={fullscreen ? "Exit Fullscreen" : "Fullscreen Reader"}
            >
              {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* Collapsible BibTeX Citation Panel */}
        <BookCitePanel open={citeOpen} onClose={() => setCiteOpen(false)} compact />

        {/* Body: Collapsible TOC Sidebar + PDF Viewer (Canvas on mobile, Native iframe on desktop) */}
        <div className="flex flex-1 min-h-0 relative">
          {tocOpen && (
            <>
              <div
                className="absolute inset-0 z-10 bg-black/55 backdrop-blur-[1px] lg:hidden"
                onClick={() => setTocOpen(false)}
                aria-hidden="true"
              />
              <aside
                className="w-[min(86vw,320px)] shrink-0 border-r flex flex-col min-h-0 z-20 absolute lg:static inset-y-0 left-0 shadow-2xl lg:shadow-none"
                style={{
                  background: "var(--sci-surface)",
                  borderColor: "var(--sci-border)",
                }}
                aria-label="Table of Contents"
              >
                <div
                  className="p-3 border-b space-y-2"
                  style={{ borderColor: "var(--sci-border)" }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[11px] sci-mono uppercase tracking-[0.16em]"
                      style={{ color: "var(--sci-cyan)" }}
                    >
                      7 Parts · 45 Chapters
                    </span>
                    <button
                      type="button"
                      onClick={() => setTocOpen(false)}
                      className="lg:hidden p-1 rounded hover:bg-white/10 cursor-pointer"
                      aria-label="Close Table of Contents"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="relative">
                    <Search
                      size={13}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50"
                    />
                    <input
                      type="text"
                      value={tocQuery}
                      onChange={(e) => setTocQuery(e.target.value)}
                      placeholder="Filter 45 chapters…"
                      className="w-full rounded-lg border pl-8 pr-7 py-1.5 text-xs outline-none"
                      style={{
                        background: "var(--sci-surface-alt)",
                        borderColor: "var(--sci-border)",
                        color: "var(--sci-ink)",
                      }}
                    />
                    {tocQuery && (
                      <button
                        type="button"
                        onClick={() => setTocQuery("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                        aria-label="Clear filter"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                  {filteredSections.length === 0 ? (
                    <p className="py-8 text-center text-xs sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
                      No chapters match &ldquo;{tocQuery}&rdquo;.
                    </p>
                  ) : (
                    filteredSections.map((sec) => {
                      const isCollapsed = Boolean(collapsedParts[sec.id]) && !tocQuery.trim();
                      const isActivePart = activeChapter.id === sec.id;
                      return (
                        <div key={sec.id} className="space-y-0.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedParts((prev) => ({
                                  ...prev,
                                  [sec.id]: !prev[sec.id],
                                }))
                              }
                              className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0 opacity-70"
                              aria-label={isCollapsed ? `Expand ${sec.label}` : `Collapse ${sec.label}`}
                            >
                              {isCollapsed ? (
                                <ChevronRight size={12} />
                              ) : (
                                <ChevronDown size={12} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                jumpToPage(sec.pdfPage);
                                if (typeof window !== "undefined" && window.innerWidth < 1024) {
                                  setTocOpen(false);
                                }
                              }}
                              className="flex-1 text-left flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition hover:bg-white/5"
                              style={{
                                color: isActivePart ? "var(--sci-cyan)" : "var(--sci-ink)",
                                background: isActivePart ? "var(--sci-accent-soft)" : undefined,
                              }}
                            >
                              <span className="truncate">
                                <span className="sci-mono opacity-75 mr-1.5">{sec.label}</span>
                                {sec.title}
                              </span>
                              <span className="sci-mono text-[10px] opacity-60 shrink-0">
                                {formatBookPageLabel(sec.pdfPage)}
                              </span>
                            </button>
                          </div>

                          {!isCollapsed && (
                            <div className="pl-5 space-y-0.5">
                              {sec.entries.map((entry) => {
                                const active = activeChapter.id === entry.id;
                                return (
                                  <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => {
                                      jumpToPage(entry.pdfPage);
                                      if (typeof window !== "undefined" && window.innerWidth < 1024) {
                                        setTocOpen(false);
                                      }
                                    }}
                                    className="w-full text-left flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] cursor-pointer transition border"
                                    style={
                                      active
                                        ? {
                                            background: "var(--sci-accent-soft)",
                                            borderColor: "var(--sci-border-strong)",
                                            color: "var(--sci-cyan)",
                                            fontWeight: 600,
                                          }
                                        : {
                                            background: "transparent",
                                            borderColor: "transparent",
                                            color: "var(--sci-ink-soft)",
                                          }
                                    }
                                  >
                                    <span className="truncate">
                                      <span className="sci-mono text-[10px] opacity-75 mr-1.5">
                                        {entry.kind === "chapter" ? `${entry.label}.` : `${entry.label}`}
                                      </span>
                                      {entry.title}
                                    </span>
                                    <span className="sci-mono text-[10px] opacity-60 shrink-0">
                                      {formatBookPageLabel(entry.pdfPage)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </aside>
            </>
          )}

          {/* Active PDF Engine */}
          <div
            className="flex-1 min-w-0 min-h-0"
            style={{ background: isDarkEdition ? "#070b1e" : "#e5e9f2" }}
          >
            {useCanvasViewer ? (
              <MobilePdfCanvasViewer
                pdfUrl={activePdfUrl}
                downloadName={activeDownloadName}
                page={currentPage}
                pageCount={BOOK_META.pageCount}
                isDarkEdition={isDarkEdition}
                zoom={zoom}
                onPageChange={jumpToPage}
              />
            ) : (
              <iframe
                key={`${edition}-${currentPage}`}
                src={iframeSrc}
                title={`${BOOK_META.title} (${isDarkEdition ? "Dark" : "Light"} Edition) — Page ${currentPage}`}
                className="w-full h-full border-0"
              />
            )}
          </div>
        </div>

        {/* Dedicated Sticky Mobile Bottom Page Bar */}
        <div
          className="md:hidden shrink-0 border-t px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5"
          style={{
            background: "var(--sci-surface-alt)",
            borderColor: "var(--sci-border)",
          }}
        >
          <div
            className="flex items-center justify-between gap-2 text-[10.5px] sci-mono"
            style={{ color: "var(--sci-ink-muted)" }}
          >
            <span className="truncate min-w-0" style={{ color: "var(--sci-cyan)" }}>
              {activeChapter.kind === "chapter" ? `Ch. ${activeChapter.label}: ` : ""}
              {activeChapter.title}
            </span>
            <span className="shrink-0">
              {`p. ${formatBookPageLabel(currentPage)}`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => jumpToPage(currentPage - 1)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-3 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
              style={{
                background: "var(--sci-surface)",
                borderColor: "var(--sci-border)",
                color: "var(--sci-ink)",
              }}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
              <span>Prev</span>
            </button>

            <form
              onSubmit={handlePageSubmit}
              className="flex items-center justify-center gap-1.5 flex-1 min-w-0"
            >
              <label htmlFor="theophys-pdf-page-mobile" className="sr-only">
                PDF Page Number
              </label>
              <input
                id="theophys-pdf-page-mobile"
                type="number"
                inputMode="numeric"
                min={1}
                max={BOOK_META.pageCount}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                className="w-14 min-h-[42px] rounded-xl border px-1.5 text-center text-xs sci-mono outline-none"
                style={{
                  background: "var(--sci-surface)",
                  borderColor: "var(--sci-border-strong)",
                  color: "var(--sci-ink)",
                }}
              />
              <span
                className="sci-mono text-[11px] shrink-0"
                style={{ color: "var(--sci-ink-muted)" }}
              >
                / {BOOK_META.pageCount}
              </span>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl border px-2.5 text-xs font-semibold cursor-pointer shrink-0"
                style={{
                  background: "var(--sci-accent-soft)",
                  borderColor: "var(--sci-border-strong)",
                  color: "var(--sci-cyan)",
                }}
              >
                Go
              </button>
            </form>

            <button
              type="button"
              disabled={currentPage >= BOOK_META.pageCount}
              onClick={() => jumpToPage(currentPage + 1)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-3 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
              style={{
                background: "var(--sci-surface)",
                borderColor: "var(--sci-border)",
                color: "var(--sci-ink)",
              }}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Clean Desktop Bottom Status Bar */}
        <div
          className="hidden md:flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t text-[11px] sci-mono"
          style={{
            background: "var(--sci-surface-alt)",
            borderColor: "var(--sci-border)",
            color: "var(--sci-ink-muted)",
          }}
        >
          <div className="truncate min-w-0">
            <span style={{ color: "var(--sci-cyan)" }}>
              {activeChapter.kind === "chapter" ? `Ch. ${activeChapter.label}: ` : ""}
              {activeChapter.title}
            </span>
          </div>
          <div className="shrink-0 flex items-center gap-3">
            <span>
              {isDarkEdition ? "Dark" : "Light"} · Book p. {formatBookPageLabel(currentPage)} · PDF {currentPage}/{BOOK_META.pageCount}
            </span>
            <span className="hidden lg:inline opacity-65">
              Keys: [ / ]
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
