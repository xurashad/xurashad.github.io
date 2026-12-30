"use client";

import React, { useMemo, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Download,
  FileText,
  Search,
  Sparkles,
} from "lucide-react";
import {
  BOOKS_LIBRARY,
  MUQADDASI_EXCERPTS,
  MUQADDASI_PDF_META,
  type BookCategory,
} from "../_data/booksLibraryData";
import type { LitLang } from "../_data/poetryAndVoicesData";

interface BooksResourcesViewProps {
  lang: LitLang;
  bookmarks: Set<string>;
  onToggleBookmark: (id: string) => void;
  onOpenPdf: (page: number) => void;
}

const CATEGORY_TABS: Array<{ id: "all" | BookCategory; labelEn: string; labelAr: string }> = [
  { id: "all", labelEn: "All Books", labelAr: "جميع الكتب" },
  { id: "old-books", labelEn: "Old & Classical Books", labelAr: "الكتب القديمة والتراثية" },
  { id: "novels", labelEn: "Novels & Fiction", labelAr: "الروايات والقصص" },
  { id: "poetry", labelEn: "Poetry Diwans", labelAr: "الدواوين الشعرية" },
  { id: "history-memoirs", labelEn: "History & Memoirs", labelAr: "التاريخ والسير" },
];

export function BooksResourcesView({
  lang,
  bookmarks,
  onToggleBookmark,
  onOpenPdf,
}: BooksResourcesViewProps) {
  const isAr = lang === "ar";
  const [category, setCategory] = useState<"all" | BookCategory>("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [excerptIdx, setExcerptIdx] = useState(0);

  const activeExcerpt = MUQADDASI_EXCERPTS[excerptIdx];

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: BOOKS_LIBRARY.length };
    for (const b of BOOKS_LIBRARY) {
      counts[b.category] = (counts[b.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BOOKS_LIBRARY.filter((b) => {
      if (category !== "all" && b.category !== category) return false;
      if (savedOnly && !bookmarks.has(`book:${b.id}`)) return false;
      if (!q) return true;
      const blob = `${b.titleEn} ${b.titleAr} ${b.authorEn} ${b.authorAr} ${b.year} ${b.summaryEn} ${b.summaryAr} ${b.tags.join(" ")}`.toLowerCase();
      return blob.includes(q);
    });
  }, [bookmarks, category, query, savedOnly]);

  const categoryLabel = (c: BookCategory) => {
    const match = CATEGORY_TABS.find((t) => t.id === c);
    return match ? (isAr ? match.labelAr : match.labelEn) : c;
  };

  return (
    <div className="space-y-7 pb-8">
      {/* Header */}
      <header className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-[0.2em]" style={{ color: "var(--diwan-gold)" }}>
          <BookOpen size={12} />
          {isAr ? "المكتبة والمخطوطات والروايات" : "Curated Library & Hosted Manuscripts"}
        </div>
        <h1 className="diwan-serif text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "var(--diwan-ink)" }}>
          {isAr ? "كتب عن فلسطين، روايات، دواوين ومصادر قديمة" : "Books, Novels, Poetry & Classical Sources"}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
          {isAr
            ? "دليل منتقى لـ 28 مرجعاً أساسياً عن فلسطين—يتصدرها كتاب «أحسن التقاسيم في معرفة الأقاليم» للمقدسي (985 م) مرفقاً كاملاً بصيغة PDF للقراءة داخل التطبيق أو التحميل المباشر."
            : "28 essential volumes organized across classical Islamic geographies, landmark novels, poetry diwans, and historical memoirs—headlined by al-Muqaddasi's complete 985 CE manuscript hosted right inside Al-Diwan."}
        </p>
      </header>

      {/* Flagship Hosted Book: Ahsan al-Taqasim fi Ma'rifat al-Aqalim */}
      <section className="diwan-verse-card rounded-3xl overflow-hidden p-5 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] diwan-mono font-semibold" style={{ background: "var(--diwan-gold-soft)", borderColor: "var(--diwan-border-strong)", color: "var(--diwan-gold)" }}>
              <Sparkles size={11} />
              {isAr ? "النسخة الكاملة مُرفقة محلياً · PDF" : "Full Edition Hosted Locally · PDF"}
            </div>

            <div>
              <h2 className="diwan-arabic text-3xl sm:text-4xl font-bold leading-snug" style={{ color: "var(--diwan-ink)" }}>
                {MUQADDASI_PDF_META.titleAr}
              </h2>
              <p className="diwan-serif text-xl italic mt-1" style={{ color: "var(--diwan-gold)" }}>
                {MUQADDASI_PDF_META.titleEn}
              </p>
            </div>

            <div className="space-y-1 text-xs leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
              <p>
                <strong style={{ color: "var(--diwan-ink)" }}>{isAr ? "المؤلف:" : "Author:"}</strong>{" "}
                {isAr ? MUQADDASI_PDF_META.authorAr : MUQADDASI_PDF_META.authorEn}
              </p>
              <p>
                <strong style={{ color: "var(--diwan-ink)" }}>{isAr ? "التأليف:" : "Composed:"}</strong>{" "}
                {MUQADDASI_PDF_META.composedYear}
              </p>
              <p>
                <strong style={{ color: "var(--diwan-ink)" }}>{isAr ? "الطبعة:" : "Edition:"}</strong>{" "}
                {isAr ? MUQADDASI_PDF_META.editionAr : MUQADDASI_PDF_META.editionEn}
              </p>
              <p className="diwan-mono text-[11px]" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr
                  ? `${MUQADDASI_PDF_META.pageCount} صفحة · ${MUQADDASI_PDF_META.fileSizeLabel} · ردمك ${MUQADDASI_PDF_META.isbn}`
                  : `${MUQADDASI_PDF_META.pageCount} pages · ${MUQADDASI_PDF_META.fileSizeLabel} · ISBN ${MUQADDASI_PDF_META.isbn}`}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenPdf(1)}
                className="diwan-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <FileText size={15} />
                <span>{isAr ? "اقرأ الكتاب كاملاً" : "Read Full Book In-App"}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPdf(143)}
                className="diwan-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <BookOpen size={15} style={{ color: "var(--diwan-gold)" }} />
                <span>{isAr ? "فصل فلسطين (ص 143)" : "Palestine Chapter (p. 143)"}</span>
              </button>
              <a
                href={MUQADDASI_PDF_META.pdfUrl}
                download={MUQADDASI_PDF_META.downloadFilename}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors hover:border-[var(--diwan-gold)]"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
              >
                <Download size={14} />
                <span>{isAr ? `تحميل (${MUQADDASI_PDF_META.fileSizeLabel})` : `Download PDF`}</span>
              </a>
            </div>
          </div>

          {/* Interactive Verbatim Excerpt Reader */}
          <div className="lg:col-span-7 rounded-2xl border p-5 space-y-4" style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border-strong)" }}>
            <div className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {MUQADDASI_EXCERPTS.map((ex, idx) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setExcerptIdx(idx)}
                  className="shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold cursor-pointer transition-colors"
                  style={
                    idx === excerptIdx
                      ? {
                          background: "var(--diwan-crimson-solid)",
                          borderColor: "var(--diwan-gold)",
                          color: "#FFFDF9",
                        }
                      : {
                          background: "var(--diwan-surface)",
                          borderColor: "var(--diwan-border)",
                          color: "var(--diwan-ink-soft)",
                        }
                  }
                >
                  {isAr ? ex.tabAr : ex.tabEn}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="diwan-serif text-xl font-bold" style={{ color: "var(--diwan-ink)" }}>
                  {isAr ? activeExcerpt.titleAr : activeExcerpt.titleEn}
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenPdf(activeExcerpt.pageRef)}
                  className="text-[11px] diwan-mono font-semibold underline underline-offset-4 cursor-pointer"
                  style={{ color: "var(--diwan-gold)" }}
                >
                  {isAr ? `افتح ص ${activeExcerpt.pageRef} في PDF ←` : `Jump to p. ${activeExcerpt.pageRef} in PDF →`}
                </button>
              </div>

              <blockquote dir="rtl" lang="ar" className="diwan-ar-verse text-lg sm:text-[19px]" style={{ color: "var(--diwan-ink)" }}>
                “{activeExcerpt.textAr}”
              </blockquote>
              <blockquote dir="ltr" lang="en" className="diwan-serif text-sm sm:text-base italic leading-relaxed border-t pt-3" style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-soft)" }}>
                “{activeExcerpt.textEn}”
              </blockquote>
              <p className="text-[11px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? activeExcerpt.noteAr : activeExcerpt.noteEn}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Library Filter Toolbar */}
      <div className="diwan-card rounded-2xl p-4 space-y-3">
        <div className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className="shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        background: "var(--diwan-crimson-solid)",
                        borderColor: "var(--diwan-gold)",
                        color: "#FFFDF9",
                      }
                    : {
                        background: "var(--diwan-surface-alt)",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-soft)",
                      }
                }
              >
                {isAr ? tab.labelAr : tab.labelEn}{" "}
                <span className="diwan-mono text-[10px] opacity-75">({categoryCounts[tab.id] ?? 0})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex items-center gap-2 rounded-xl border px-3 py-2 flex-1 min-w-[200px]"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
            }}
          >
            <Search size={14} style={{ color: "var(--diwan-gold)" }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? "ابحث بالعنوان، المؤلف، أو الموضوع..." : "Search title, author, year, or theme..."}
              className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
              style={{ color: "var(--diwan-ink)" }}
            />
          </div>

          <button
            type="button"
            onClick={() => setSavedOnly((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              background: savedOnly ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
              borderColor: savedOnly ? "var(--diwan-gold)" : "var(--diwan-border)",
              color: savedOnly ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
            }}
          >
            <Bookmark size={13} className={savedOnly ? "fill-current" : ""} />
            <span>{isAr ? "قائمة القراءة" : "Reading List"}</span>
          </button>
        </div>
      </div>

      {/* Empty state */}
      {filteredBooks.length === 0 && (
        <div className="diwan-card rounded-2xl p-10 text-center space-y-2">
          <BookOpen size={22} className="mx-auto" style={{ color: "var(--diwan-gold)" }} />
          <p className="text-sm font-semibold" style={{ color: "var(--diwan-ink)" }}>
            {isAr ? "لا توجد كتب مطابقة للتصفية الحالية." : "No books match your current filters."}
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("all");
              setSavedOnly(false);
              setQuery("");
            }}
            className="diwan-btn-secondary mt-2 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {isAr ? "إعادة ضبط الفلاتر" : "Reset Filters"}
          </button>
        </div>
      )}

      {/* Books Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredBooks.map((book) => {
          const isSaved = bookmarks.has(`book:${book.id}`);
          return (
            <article
              key={book.id}
              className="diwan-card diwan-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4 border-t-[3px]"
              style={{ borderTopColor: book.accentColor }}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] diwan-mono font-semibold"
                      style={{
                        background: "var(--diwan-surface-alt)",
                        color: "var(--diwan-gold)",
                      }}
                    >
                      {categoryLabel(book.category)}
                    </span>
                    <span className="text-[11px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                      {book.year}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(`book:${book.id}`)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                    style={{
                      background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                      borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                      color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
                    }}
                    aria-label={isSaved ? "Remove from reading list" : "Save to reading list"}
                  >
                    <Bookmark size={13} className={isSaved ? "fill-current" : ""} />
                  </button>
                </div>

                <div>
                  <h3 className="diwan-serif text-xl font-bold leading-snug" style={{ color: "var(--diwan-ink)" }}>
                    {isAr ? book.titleAr : book.titleEn}
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: "var(--diwan-ink-muted)" }}>
                    {isAr ? book.titleEn : book.titleAr}
                  </p>
                </div>

                <p className="diwan-accent-text text-xs font-semibold" style={{ color: book.accentColor }}>
                  {isAr ? book.authorAr : book.authorEn} ·{" "}
                  <span className="font-normal opacity-80">
                    {isAr ? book.languageNoteAr : book.languageNoteEn}
                  </span>
                </p>

                <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
                  {isAr ? book.summaryAr : book.summaryEn}
                </p>
              </div>

              <div className="space-y-3 pt-2 border-t" style={{ borderColor: "var(--diwan-border)" }}>
                <div className="flex flex-wrap gap-1.5">
                  {book.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full border px-2 py-0.5 text-[10px] diwan-mono"
                      style={{
                        background: "var(--diwan-surface-alt)",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-muted)",
                      }}
                    >
                      {t}
                    </span>
                  ))}
                </div>

                {book.localPdfUrl && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenPdf(143)}
                      className="diwan-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer flex-1 justify-center"
                    >
                      <FileText size={13} />
                      <span>{isAr ? "اقرأ PDF" : "Open PDF"}</span>
                    </button>
                    <a
                      href={book.localPdfUrl}
                      download={MUQADDASI_PDF_META.downloadFilename}
                      className="diwan-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <Download size={13} />
                      <span>{book.localPdfSize}</span>
                    </a>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
