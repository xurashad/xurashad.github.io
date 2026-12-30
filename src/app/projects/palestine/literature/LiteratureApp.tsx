"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { AUTHORS, type AuthorId, type LitLang } from "./_data/poetryAndVoicesData";
import {
  readSuiteLang,
  readSuiteTheme,
  writeSuiteLang,
  writeSuiteTheme,
} from "../_shared/palestinePrefs";
import { PalestineSuiteBar } from "../_shared/PalestineSuiteBar";
import {
  LiteratureNavbar,
  type LitTheme,
  type LitView,
} from "./_components/LiteratureNavbar";
import { LiteratureCommandPalette } from "./_components/LiteratureCommandPalette";
import { LiteratureHomeView } from "./_components/LiteratureHomeView";
import {
  PoetryVoicesView,
  type LitFontSize,
} from "./_components/PoetryVoicesView";
import { AncientScrollsView } from "./_components/AncientScrollsView";
import { NamesTimelineView } from "./_components/NamesTimelineView";
import { BooksResourcesView } from "./_components/BooksResourcesView";
import { PdfManuscriptModal } from "./_components/PdfManuscriptModal";
import { SavedCollectionDrawer } from "./_components/SavedCollectionDrawer";
import "./literature.css";

const VALID_VIEWS = new Set<LitView>(["home", "poetry", "scrolls", "timeline", "books"]);

const THEME_KEY = "al-diwan-theme-v1";
const LANG_KEY = "al-diwan-lang-v1";
const BOOKMARKS_KEY = "al-diwan-bookmarks-v1";
const FONTSIZE_KEY = "al-diwan-fontsize-v1";

function readInitialView(): LitView {
  if (typeof window === "undefined") return "home";
  const v = new URLSearchParams(window.location.search).get("view") as LitView | null;
  if (v && VALID_VIEWS.has(v)) return v;
  return "home";
}

const VALID_AUTHOR_IDS = new Set<string>(AUTHORS.map((a) => a.id));

function readInitialAuthor(): "all" | AuthorId | "voices" {
  if (typeof window === "undefined") return "all";
  const a = new URLSearchParams(window.location.search).get("author");
  if (!a) return "all";
  if (a === "voices" || VALID_AUTHOR_IDS.has(a)) {
    return a as AuthorId | "voices";
  }
  return "all";
}

function readInitialFontSize(): LitFontSize {
  if (typeof window === "undefined") return "md";
  try {
    const saved = window.localStorage.getItem(FONTSIZE_KEY);
    if (saved === "sm" || saved === "md" || saved === "lg") return saved;
  } catch {
    // ignore storage errors
  }
  return "md";
}

function readInitialBookmarks(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((x) => typeof x === "string"));
  } catch {
    // ignore storage errors
  }
  return new Set();
}

function readInitialPdfPage(): number | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("pdf");
  if (!raw) return null;
  const p = parseInt(raw, 10);
  if (Number.isNaN(p) || p < 1 || p > 358) return null;
  return p;
}

export function LiteratureApp() {
  const [activeView, setActiveView] = useState<LitView>(readInitialView);
  const [lang, setLang] = useState<LitLang>(() => readSuiteLang(LANG_KEY, "en"));
  const [theme, setTheme] = useState<LitTheme>(() => readSuiteTheme(THEME_KEY, "dark"));
  const [fontSize, setFontSize] = useState<LitFontSize>(readInitialFontSize);
  const [bookmarks, setBookmarks] = useState<Set<string>>(readInitialBookmarks);

  const [commandOpen, setCommandOpen] = useState(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [selectedAuthor, setSelectedAuthor] = useState<"all" | AuthorId | "voices">(readInitialAuthor);
  const [savedOnlyPoetry, setSavedOnlyPoetry] = useState(false);
  const [selectedTimelineStage, setSelectedTimelineStage] = useState("peleset-egypt");
  const [highlightedScrollId, setHighlightedScrollId] = useState<string | null>(null);
  const [scrollFocusKey, setScrollFocusKey] = useState(0);

  const initialPdf = readInitialPdfPage();
  const [pdfOpen, setPdfOpen] = useState(initialPdf !== null);
  const [pdfInitialPage, setPdfInitialPage] = useState(initialPdf ?? 143);
  const [pdfSessionKey, setPdfSessionKey] = useState(0);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);

  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    writeSuiteTheme(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeSuiteLang(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FONTSIZE_KEY, fontSize);
    } catch {
      // ignore
    }
  }, [fontSize]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(Array.from(bookmarks)));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Subtle reading progress bar on long views
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 40) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, (window.scrollY / max) * 100)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeView]);

  // Static-export safe ?view= synchronization (preserving Next.js history state)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (activeView === "home") params.delete("view");
    else params.set("view", activeView);
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [activeView]);

  // Listen to browser Back/Forward
  useEffect(() => {
    const onPop = () => {
      const v = new URLSearchParams(window.location.search).get("view") as LitView | null;
      setActiveView(v && VALID_VIEWS.has(v) ? v : "home");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Global Ctrl/Cmd+K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "k" || e.code === "KeyK")) {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const toggleBookmark = useCallback(
    (key: string) => {
      const removing = bookmarks.has(key);
      setBookmarks((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
      showToast(
        removing
          ? lang === "ar"
            ? "أُزيل من المحفوظات"
            : "Removed from saved"
          : lang === "ar"
            ? "حُفظ في مفضلاتك"
            : "Saved to your list",
      );
    },
    [bookmarks, lang, showToast],
  );

  const clearAllBookmarks = useCallback(() => {
    setBookmarks(new Set());
    showToast(lang === "ar" ? "تم مسح جميع المحفوظات" : "Cleared saved collection");
  }, [lang, showToast]);

  const handleCopyText = useCallback(
    async (text: string, id: string) => {
      let ok = false;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok && typeof document !== "undefined") {
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand("copy");
          document.body.removeChild(ta);
        } catch {
          ok = false;
        }
      }
      if (ok) {
        setCopiedId(id);
        showToast(lang === "ar" ? "تم نسخ النص" : "Copied to clipboard");
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
          copyTimerRef.current = null;
        }, 1800);
      } else {
        showToast(lang === "ar" ? "تعذّر النسخ التلقائي" : "Copy unavailable in this browser");
      }
    },
    [lang, showToast],
  );

  const handleNavigate = useCallback((view: LitView) => {
    setActiveView(view);
    if (view === "poetry") {
      setSavedOnlyPoetry(false);
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleOpenAuthor = useCallback((author: "all" | AuthorId | "voices") => {
    setSelectedAuthor(author);
    setSavedOnlyPoetry(false);
    setActiveView("poetry");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleSelectScroll = useCallback((scrollId: string) => {
    setHighlightedScrollId(scrollId);
    setScrollFocusKey((k) => k + 1);
    setActiveView("scrolls");
  }, []);

  const handleOpenPdf = useCallback((page: number) => {
    setPdfInitialPage(page);
    setPdfSessionKey((k) => k + 1);
    setPdfOpen(true);
  }, []);

  return (
    <div
      className="diwan-app-root"
      data-theme={theme}
      dir={lang === "ar" ? "rtl" : "ltr"}
      lang={lang}
    >
      <LiteratureNavbar
        activeView={activeView}
        onNavigate={handleNavigate}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "en" ? "ar" : "en"))}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        savedCount={bookmarks.size}
        onOpenSaved={() => setSavedDrawerOpen(true)}
        onOpenSearch={() => setCommandOpen(true)}
      />

      {/* Reading progress hairline */}
      {(activeView === "poetry" || activeView === "scrolls") && readProgress > 1 && (
        <div
          className="fixed top-[67px] left-0 right-0 z-30 h-[2px] pointer-events-none"
          aria-hidden="true"
        >
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${readProgress}%`,
              background: "linear-gradient(90deg, var(--diwan-crimson), var(--diwan-gold))",
            }}
          />
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6 pt-24 pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-12">
        {activeView === "home" && (
          <LiteratureHomeView
            lang={lang}
            onNavigateView={handleNavigate}
            onOpenAuthor={handleOpenAuthor}
            onOpenPdf={handleOpenPdf}
            onCopyText={handleCopyText}
            copiedId={copiedId}
          />
        )}

        {activeView === "poetry" && (
          <PoetryVoicesView
            lang={lang}
            selectedAuthor={selectedAuthor}
            onSelectAuthor={setSelectedAuthor}
            bookmarks={bookmarks}
            onToggleBookmark={toggleBookmark}
            savedOnly={savedOnlyPoetry}
            onToggleSavedOnly={() => setSavedOnlyPoetry((s) => !s)}
            fontSize={fontSize}
            onChangeFontSize={setFontSize}
            onCopyText={handleCopyText}
            copiedId={copiedId}
            commandPaletteOpen={commandOpen}
          />
        )}

        {activeView === "scrolls" && (
          <AncientScrollsView
            key={scrollFocusKey}
            lang={lang}
            highlightedScrollId={highlightedScrollId}
            onClearHighlight={() => setHighlightedScrollId(null)}
            bookmarks={bookmarks}
            onToggleBookmark={toggleBookmark}
            onOpenPdf={handleOpenPdf}
            onCopyText={handleCopyText}
            copiedId={copiedId}
            commandPaletteOpen={commandOpen}
          />
        )}

        {activeView === "timeline" && (
          <NamesTimelineView
            lang={lang}
            selectedStageId={selectedTimelineStage}
            onSelectStageId={setSelectedTimelineStage}
          />
        )}

        {activeView === "books" && (
          <BooksResourcesView
            lang={lang}
            bookmarks={bookmarks}
            onToggleBookmark={toggleBookmark}
            onOpenPdf={handleOpenPdf}
          />
        )}

        <PalestineSuiteBar
          current="literature"
          lang={lang}
          theme={theme}
          className="mt-8"
        />
      </main>

      {commandOpen && (
        <LiteratureCommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          lang={lang}
          onNavigateView={handleNavigate}
          onSelectAuthor={handleOpenAuthor}
          onSelectTimelineStage={setSelectedTimelineStage}
          onOpenPdf={handleOpenPdf}
          onSelectScroll={handleSelectScroll}
        />
      )}

      <SavedCollectionDrawer
        open={savedDrawerOpen}
        onClose={() => setSavedDrawerOpen(false)}
        lang={lang}
        bookmarks={bookmarks}
        onRemoveBookmark={toggleBookmark}
        onClearAll={clearAllBookmarks}
        onOpenAuthor={handleOpenAuthor}
        onNavigateView={handleNavigate}
        onSelectScroll={handleSelectScroll}
        onOpenPdf={handleOpenPdf}
      />

      <PdfManuscriptModal
        key={pdfSessionKey}
        open={pdfOpen}
        initialPage={pdfInitialPage}
        onClose={() => setPdfOpen(false)}
        lang={lang}
        commandPaletteOpen={commandOpen}
      />

      {/* Subtle Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(72px+env(safe-area-inset-bottom))] lg:bottom-6 left-1/2 -translate-x-1/2 z-[90] inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-2xl pointer-events-none"
          style={{
            background: "var(--diwan-surface-elevated)",
            borderColor: "var(--diwan-gold)",
            color: "var(--diwan-ink)",
          }}
        >
          <Check size={13} style={{ color: "var(--diwan-olive)" }} />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
