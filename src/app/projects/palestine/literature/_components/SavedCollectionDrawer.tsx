"use client";

import React, { useEffect, useMemo } from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Feather,
  FileText,
  Quote,
  ScrollText,
  Trash2,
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
import { BOOKS_LIBRARY } from "../_data/booksLibraryData";
import type { LitView } from "./LiteratureNavbar";

interface SavedCollectionDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: LitLang;
  bookmarks: Set<string>;
  onRemoveBookmark: (key: string) => void;
  onClearAll: () => void;
  onOpenAuthor: (authorId: AuthorId | "voices") => void;
  onNavigateView: (view: LitView) => void;
  onSelectScroll: (scrollId: string) => void;
  onOpenPdf: (page: number) => void;
}

export function SavedCollectionDrawer({
  open,
  onClose,
  lang,
  bookmarks,
  onRemoveBookmark,
  onClearAll,
  onOpenAuthor,
  onNavigateView,
  onSelectScroll,
  onOpenPdf,
}: SavedCollectionDrawerProps) {
  const isAr = lang === "ar";
  const authorMap = useMemo(() => new Map(AUTHORS.map((a) => [a.id, a])), []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  const grouped = useMemo(() => {
    const poems = POEMS.filter((p) => bookmarks.has(`poem:${p.id}`));
    const sayings = SAYINGS.filter((s) => bookmarks.has(`saying:${s.id}`));
    const scrolls = ANCIENT_MENTIONS.filter((m) => bookmarks.has(`scroll:${m.id}`));
    const books = BOOKS_LIBRARY.filter((b) => bookmarks.has(`book:${b.id}`));
    return { poems, sayings, scrolls, books };
  }, [bookmarks]);

  const total =
    grouped.poems.length +
    grouped.sayings.length +
    grouped.scrolls.length +
    grouped.books.length;

  if (!open) return null;

  const targetForAuthor = (authorId: AuthorId): AuthorId | "voices" =>
    authorId === "darwish" || authorId === "kanafani" || authorId === "alareer"
      ? authorId
      : "voices";

  return (
    <div
      className="fixed inset-0 z-[78] flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "قائمة المحفوظات" : "Saved Collection"}
      dir={isAr ? "rtl" : "ltr"}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-s shadow-2xl"
        style={{
          background: "var(--diwan-surface)",
          borderColor: "var(--diwan-border-strong)",
          color: "var(--diwan-ink)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                background: "var(--diwan-gold-soft)",
                borderColor: "var(--diwan-border-strong)",
                color: "var(--diwan-gold)",
              }}
            >
              <Bookmark size={16} className="fill-current" />
            </span>
            <div>
              <h2 className="diwan-serif text-xl font-bold leading-tight">
                {isAr ? "محفوظات الديوان" : "Saved Collection"}
              </h2>
              <p className="text-[11px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? `${total} عنصر محفوظ` : `${total} bookmarked ${total === 1 ? "item" : "items"}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
            style={{
              background: "var(--diwan-surface)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink)",
            }}
            aria-label={isAr ? "إغلاق" : "Close saved collection"}
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {total === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Bookmark size={28} className="mx-auto opacity-35" style={{ color: "var(--diwan-gold)" }} />
              <p className="text-sm font-semibold">
                {isAr ? "لا توجد محفوظات بعد" : "Your reading list is empty"}
              </p>
              <p className="text-xs max-w-xs mx-auto" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr
                  ? "اضغط أيقونة الحفظ على أي قصيدة أو قول أو مخطوط قديم أو كتاب ليظهر هنا."
                  : "Tap the bookmark icon on any poem, saying, ancient scroll, or book to collect it here."}
              </p>
            </div>
          ) : (
            <>
              {grouped.poems.length > 0 && (
                <section className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-crimson)" }}>
                    <Feather size={12} />
                    {isAr ? `القصائد (${grouped.poems.length})` : `Poems (${grouped.poems.length})`}
                  </h3>
                  {grouped.poems.map((p) => {
                    const author = authorMap.get(p.authorId);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl border p-3"
                        style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onOpenAuthor(targetForAuthor(p.authorId));
                            onClose();
                          }}
                          className="min-w-0 flex-1 text-start cursor-pointer"
                        >
                          <div className="text-xs font-bold truncate">{isAr ? p.titleAr : p.titleEn}</div>
                          <div className="text-[11px] truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                            {isAr ? author?.nameAr : author?.nameEn} · {p.year}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(`poem:${p.id}`)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                          style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
                          aria-label={isAr ? "إزالة" : "Remove"}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </section>
              )}

              {grouped.sayings.length > 0 && (
                <section className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-gold)" }}>
                    <Quote size={12} />
                    {isAr ? `الأقوال (${grouped.sayings.length})` : `Sayings (${grouped.sayings.length})`}
                  </h3>
                  {grouped.sayings.map((s) => {
                    const author = authorMap.get(s.authorId);
                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 rounded-xl border p-3"
                        style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onOpenAuthor(targetForAuthor(s.authorId));
                            onClose();
                          }}
                          className="min-w-0 flex-1 text-start cursor-pointer"
                        >
                          <div className="text-xs font-medium line-clamp-2">“{isAr ? s.quoteAr : s.quoteEn}”</div>
                          <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                            {isAr ? author?.nameAr : author?.nameEn}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(`saying:${s.id}`)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                          style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
                          aria-label={isAr ? "إزالة" : "Remove"}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </section>
              )}

              {grouped.scrolls.length > 0 && (
                <section className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-olive)" }}>
                    <ScrollText size={12} />
                    {isAr ? `المخطوطات القديمة (${grouped.scrolls.length})` : `Ancient Scrolls (${grouped.scrolls.length})`}
                  </h3>
                  {grouped.scrolls.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border p-3"
                      style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectScroll(m.id);
                          onNavigateView("scrolls");
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-start cursor-pointer"
                      >
                        <div className="text-xs font-bold truncate">
                          {isAr ? m.authorAr : m.authorEn} — {isAr ? m.workAr : m.workEn}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                          {isAr ? m.dateLabelAr : m.dateLabelEn}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(`scroll:${m.id}`)}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                        style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
                        aria-label={isAr ? "إزالة" : "Remove"}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </section>
              )}

              {grouped.books.length > 0 && (
                <section className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-gold)" }}>
                    <BookOpen size={12} />
                    {isAr ? `الكتب والمراجع (${grouped.books.length})` : `Books (${grouped.books.length})`}
                  </h3>
                  {grouped.books.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-xl border p-3"
                      style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (b.localPdfUrl) onOpenPdf(143);
                          else onNavigateView("books");
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-start cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold truncate">
                          {b.localPdfUrl && <FileText size={12} style={{ color: "var(--diwan-crimson)" }} />}
                          <span className="truncate">{isAr ? b.titleAr : b.titleEn}</span>
                        </div>
                        <div className="text-[11px] truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                          {isAr ? b.authorAr : b.authorEn} · {b.year}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(`book:${b.id}`)}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                        style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
                        aria-label={isAr ? "إزالة" : "Remove"}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </div>

        {total > 0 && (
          <div
            className="flex items-center justify-between gap-2 border-t px-5 py-3"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
            }}
          >
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ color: "var(--diwan-crimson)" }}
            >
              <Trash2 size={13} />
              <span>{isAr ? "مسح الكل" : "Clear All"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateView("books");
                onClose();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
              style={{ color: "var(--diwan-gold)" }}
            >
              <span>{isAr ? "تصفّح المكتبة" : "Browse Library"}</span>
              <ArrowRight size={13} className={isAr ? "rotate-180" : ""} />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
