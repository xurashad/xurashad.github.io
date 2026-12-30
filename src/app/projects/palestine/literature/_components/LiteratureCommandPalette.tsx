"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Feather,
  FileText,
  History,
  Quote,
  ScrollText,
  Search,
  X,
} from "lucide-react";
import {
  AUTHORS,
  POEMS,
  SAYINGS,
  type AuthorId,
  type LitLang,
} from "../_data/poetryAndVoicesData";
import { ANCIENT_MENTIONS } from "../_data/ancientMentionsData";
import { PALESTINE_NAMES_TIMELINE } from "../_data/namesTimelineData";
import { BOOKS_LIBRARY, MUQADDASI_PDF_META } from "../_data/booksLibraryData";
import type { LitView } from "./LiteratureNavbar";

interface PaletteItem {
  id: string;
  group: "poems" | "sayings" | "scrolls" | "timeline" | "books" | "pdf";
  title: string;
  subtitle: string;
  searchBlob: string;
  onSelect: () => void;
}

interface LiteratureCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  lang: LitLang;
  onNavigateView: (view: LitView) => void;
  onSelectAuthor: (authorId: "all" | AuthorId | "voices") => void;
  onSelectTimelineStage: (stageId: string) => void;
  onOpenPdf: (page: number) => void;
  onSelectScroll: (scrollId: string) => void;
}

export function LiteratureCommandPalette({
  open,
  onClose,
  lang,
  onNavigateView,
  onSelectAuthor,
  onSelectTimelineStage,
  onOpenPdf,
  onSelectScroll,
}: LiteratureCommandPaletteProps) {
  const isAr = lang === "ar";
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const authorMap = useMemo(() => new Map(AUTHORS.map((a) => [a.id, a])), []);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      {
        id: "open-muqaddasi-pdf",
        group: "pdf",
        title: isAr
          ? "قراءة أحسن التقاسيم في معرفة الأقاليم (PDF كامل)"
          : "Read Ahsan al-Taqasim — Al-Muqaddasi 985 CE (Full PDF)",
        subtitle: isAr ? "358 صفحة · يبدأ فصل فلسطين في ص 143" : "358 pp. · Jump directly to Palestine (p. 143)",
        searchBlob: "ahsan al-taqasim muqaddasi pdf book أحسن التقاسيم المقدسي الرملة القدس",
        onSelect: () => {
          onOpenPdf(143);
          onClose();
        },
      },
    ];

    for (const p of POEMS) {
      const a = authorMap.get(p.authorId);
      const targetAuthor: "all" | AuthorId | "voices" =
        p.authorId === "darwish" || p.authorId === "kanafani" || p.authorId === "alareer"
          ? p.authorId
          : "voices";
      items.push({
        id: `poem-${p.id}`,
        group: "poems",
        title: isAr ? p.titleAr : p.titleEn,
        subtitle: `${isAr ? a?.nameAr : a?.nameEn} · ${p.year}`,
        searchBlob: `${p.titleEn} ${p.titleAr} ${a?.nameEn ?? ""} ${a?.nameAr ?? ""} ${p.themes.join(" ")} ${p.stanzasEn.join(" ")} ${p.stanzasAr.join(" ")}`,
        onSelect: () => {
          onSelectAuthor(targetAuthor);
          onNavigateView("poetry");
          onClose();
        },
      });
    }

    for (const s of SAYINGS) {
      const a = authorMap.get(s.authorId);
      const targetAuthor: "all" | AuthorId | "voices" =
        s.authorId === "darwish" || s.authorId === "kanafani" || s.authorId === "alareer"
          ? s.authorId
          : "voices";
      items.push({
        id: `saying-${s.id}`,
        group: "sayings",
        title: isAr ? s.quoteAr.slice(0, 72) : s.quoteEn.slice(0, 72),
        subtitle: `${isAr ? a?.nameAr : a?.nameEn} · ${isAr ? s.sourceAr : s.sourceEn}`,
        searchBlob: `${s.quoteEn} ${s.quoteAr} ${a?.nameEn ?? ""} ${a?.nameAr ?? ""} ${s.sourceEn} ${s.sourceAr} ${s.theme}`,
        onSelect: () => {
          onSelectAuthor(targetAuthor);
          onNavigateView("poetry");
          onClose();
        },
      });
    }

    for (const m of ANCIENT_MENTIONS) {
      items.push({
        id: `scroll-${m.id}`,
        group: "scrolls",
        title: `${isAr ? m.authorAr : m.authorEn} — ${isAr ? m.workAr : m.workEn}`,
        subtitle: `${isAr ? m.dateLabelAr : m.dateLabelEn} · ${m.originalTerm}`,
        searchBlob: `${m.authorEn} ${m.authorAr} ${m.workEn} ${m.workAr} ${m.originalTerm} ${m.excerptEn} ${m.excerptAr} ${m.citation}`,
        onSelect: () => {
          onSelectScroll(m.id);
          onNavigateView("scrolls");
          onClose();
        },
      });
    }

    for (const t of PALESTINE_NAMES_TIMELINE) {
      items.push({
        id: `timeline-${t.id}`,
        group: "timeline",
        title: `${t.transliteration} (${t.nameNative})`,
        subtitle: `${isAr ? t.periodAr : t.periodEn} · ${isAr ? t.civilizationAr : t.civilizationEn}`,
        searchBlob: `${t.transliteration} ${t.nameNative} ${t.nameAr} ${t.civilizationEn} ${t.civilizationAr} ${t.artifactEn} ${t.artifactAr}`,
        onSelect: () => {
          onSelectTimelineStage(t.id);
          onNavigateView("timeline");
          onClose();
        },
      });
    }

    for (const b of BOOKS_LIBRARY) {
      items.push({
        id: `book-${b.id}`,
        group: "books",
        title: isAr ? b.titleAr : b.titleEn,
        subtitle: `${isAr ? b.authorAr : b.authorEn} · ${b.year}`,
        searchBlob: `${b.titleEn} ${b.titleAr} ${b.authorEn} ${b.authorAr} ${b.summaryEn} ${b.summaryAr} ${b.tags.join(" ")}`,
        onSelect: () => {
          if (b.localPdfUrl) {
            onOpenPdf(143);
          } else {
            onNavigateView("books");
          }
          onClose();
        },
      });
    }

    return items;
  }, [authorMap, isAr, onClose, onNavigateView, onOpenPdf, onSelectAuthor, onSelectScroll, onSelectTimelineStage]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems.filter((item) => item.searchBlob.toLowerCase().includes(q)).slice(0, 20);
  }, [allItems, query]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => {
          const next = Math.min(i + 1, Math.max(0, results.length - 1));
          itemRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => {
          const next = Math.max(i - 1, 0);
          itemRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "Enter" && results[activeIndex]) {
        e.preventDefault();
        results[activeIndex].onSelect();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, onClose, open, results]);

  if (!open) return null;

  const groupIcon = (g: PaletteItem["group"]) => {
    switch (g) {
      case "poems":
        return <Feather size={14} style={{ color: "var(--diwan-crimson)" }} />;
      case "sayings":
        return <Quote size={14} style={{ color: "var(--diwan-gold)" }} />;
      case "scrolls":
        return <ScrollText size={14} style={{ color: "var(--diwan-olive)" }} />;
      case "timeline":
        return <History size={14} style={{ color: "var(--diwan-gold)" }} />;
      case "pdf":
        return <FileText size={14} style={{ color: "var(--diwan-crimson)" }} />;
      default:
        return <BookOpen size={14} style={{ color: "var(--diwan-ink-muted)" }} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center bg-black/70 backdrop-blur-sm p-4 pt-20 sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "البحث في الديوان" : "Search Al-Diwan"}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border overflow-hidden shadow-2xl"
        style={{
          background: "var(--diwan-surface)",
          borderColor: "var(--diwan-border-strong)",
          color: "var(--diwan-ink)",
        }}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? "rtl" : "ltr"}
      >
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: "var(--diwan-border)" }}
        >
          <Search size={17} style={{ color: "var(--diwan-gold)" }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={
              isAr
                ? "ابحث في درويش، كنفاني، رفعت العرعير، هيرودوت، بيلست، أو الكتب..."
                : "Search Darwish, Kanafani, Alareer, Herodotus, Peleset, or books..."
            }
            className="flex-1 bg-transparent text-sm outline-none placeholder:opacity-60"
            style={{ color: "var(--diwan-ink)" }}
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
            style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
            aria-label={isAr ? "إغلاق" : "Close"}
          >
            <X size={14} />
          </button>
        </div>

        <div className="max-h-[58dvh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm" style={{ color: "var(--diwan-ink-muted)" }}>
              {isAr ? "لا توجد نتائج مطابقة." : "No matching poems, sayings, scrolls, or books found."}
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                onClick={item.onSelect}
                onMouseEnter={() => setActiveIndex(idx)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start cursor-pointer transition-colors"
                style={
                  idx === activeIndex
                    ? { background: "var(--diwan-crimson-soft)" }
                    : undefined
                }
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    background: "var(--diwan-surface-alt)",
                    borderColor: "var(--diwan-border)",
                  }}
                >
                  {groupIcon(item.group)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold truncate" style={{ color: "var(--diwan-ink)" }}>
                    {item.title}
                  </span>
                  <span className="block text-xs truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                    {item.subtitle}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>

        <div
          className="flex items-center justify-between gap-2 px-4 py-2.5 border-t text-[11px] diwan-mono"
          style={{
            borderColor: "var(--diwan-border)",
            background: "var(--diwan-surface-alt)",
            color: "var(--diwan-ink-muted)",
          }}
        >
          <span>{isAr ? "↑↓ للتنقل · Enter للفتح · Esc للإغلاق" : "↑↓ Navigate · Enter Open · Esc Close"}</span>
          <span>{isAr ? `${MUQADDASI_PDF_META.pageCount} صفحة PDF جاهزة` : `${MUQADDASI_PDF_META.pageCount} pp. PDF Ready`}</span>
        </div>
      </div>
    </div>
  );
}
