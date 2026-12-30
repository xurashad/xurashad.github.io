"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText, X } from "lucide-react";
import {
  MUQADDASI_CHAPTER_JUMPS,
  MUQADDASI_PDF_META,
} from "../_data/booksLibraryData";
import type { LitLang } from "../_data/poetryAndVoicesData";

interface PdfManuscriptModalProps {
  open: boolean;
  initialPage: number;
  onClose: () => void;
  lang: LitLang;
  commandPaletteOpen?: boolean;
}

export function PdfManuscriptModal({
  open,
  initialPage,
  onClose,
  lang,
  commandPaletteOpen = false,
}: PdfManuscriptModalProps) {
  const isAr = lang === "ar";
  const [page, setPage] = useState(initialPage || 143);
  const [inputValue, setInputValue] = useState(String(initialPage || 143));

  const jumpToPage = useCallback((target: number) => {
    const clamped = Math.max(1, Math.min(MUQADDASI_PDF_META.pageCount, Math.round(target)));
    setPage(clamped);
    setInputValue(String(clamped));
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (commandPaletteOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape") onClose();
        return;
      }
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "[") {
        e.preventDefault();
        jumpToPage(page - 1);
      } else if (e.key === "]") {
        e.preventDefault();
        jumpToPage(page + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [commandPaletteOpen, jumpToPage, onClose, open, page]);

  if (!open) return null;

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(inputValue, 10);
    if (!Number.isNaN(parsed)) {
      jumpToPage(parsed);
    }
  };

  const pdfSrc = `${MUQADDASI_PDF_META.pdfUrl}#page=${page}&view=FitH`;

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-black/82 backdrop-blur-md p-2 sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={MUQADDASI_PDF_META.titleAr}
      onClick={onClose}
    >
      <div
        className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          background: "var(--diwan-surface)",
          borderColor: "var(--diwan-border-strong)",
          color: "var(--diwan-ink)",
        }}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? "rtl" : "ltr"}
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A8202A] text-[#FFFDF9] border border-[#E8BE68]/45">
              <FileText size={17} />
            </span>
            <div className="min-w-0">
              <h2 className="diwan-arabic text-base sm:text-lg font-bold truncate" style={{ color: "var(--diwan-gold)" }}>
                {MUQADDASI_PDF_META.titleAr}
              </h2>
              <p className="text-[11px] truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? MUQADDASI_PDF_META.authorAr : MUQADDASI_PDF_META.authorEn} · {MUQADDASI_PDF_META.composedYear} ·{" "}
                {isAr ? `${MUQADDASI_PDF_META.pageCount} صفحة` : `${MUQADDASI_PDF_META.pageCount} pp.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Prev / Page Input / Next */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => jumpToPage(page - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: "var(--diwan-surface)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "الصفحة السابقة" : "Previous page"}
                title={isAr ? "الصفحة السابقة ([)" : "Previous page ([)"}
              >
                <ChevronLeft size={14} className={isAr ? "rotate-180" : ""} />
              </button>

              <form onSubmit={handlePageSubmit} className="flex items-center gap-1">
                <label htmlFor="diwan-pdf-page" className="sr-only">
                  {isAr ? "رقم الصفحة" : "Page number"}
                </label>
                <input
                  id="diwan-pdf-page"
                  type="number"
                  min={1}
                  max={MUQADDASI_PDF_META.pageCount}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  className="w-14 sm:w-16 rounded-lg border px-2 py-1 text-center text-xs diwan-mono outline-none"
                  style={{
                    background: "var(--diwan-surface)",
                    borderColor: "var(--diwan-border-strong)",
                    color: "var(--diwan-ink)",
                  }}
                />
                <span className="text-[11px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                  / {MUQADDASI_PDF_META.pageCount}
                </span>
                <button
                  type="submit"
                  className="rounded-lg border px-2 py-1 text-xs font-semibold cursor-pointer"
                  style={{
                    background: "var(--diwan-gold-soft)",
                    borderColor: "var(--diwan-border-strong)",
                    color: "var(--diwan-gold)",
                  }}
                >
                  {isAr ? "انتقال" : "Go"}
                </button>
              </form>

              <button
                type="button"
                disabled={page >= MUQADDASI_PDF_META.pageCount}
                onClick={() => jumpToPage(page + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: "var(--diwan-surface)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "الصفحة التالية" : "Next page"}
                title={isAr ? "الصفحة التالية (])" : "Next page (])"}
              >
                <ChevronRight size={14} className={isAr ? "rotate-180" : ""} />
              </button>
            </div>

            <a
              href={pdfSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">{isAr ? "فتح مستقل" : "New Tab"}</span>
            </a>

            <a
              href={MUQADDASI_PDF_META.pdfUrl}
              download={MUQADDASI_PDF_META.downloadFilename}
              className="diwan-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <Download size={13} />
              <span>{isAr ? `تحميل (${MUQADDASI_PDF_META.fileSizeLabel})` : `Download (${MUQADDASI_PDF_META.fileSizeLabel})`}</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: "var(--diwan-surface)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink)",
              }}
              aria-label={isAr ? "إغلاق عارض الكتاب" : "Close PDF viewer"}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Verified Chapter Quick Jumps */}
        <div
          className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto px-4 py-2 border-b"
          style={{
            background: "var(--diwan-bg)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <span className="text-[10px] diwan-mono uppercase tracking-wider shrink-0 me-1" style={{ color: "var(--diwan-ink-muted)" }}>
            {isAr ? "فصول موثقة:" : "Chapters:"}
          </span>
          {MUQADDASI_CHAPTER_JUMPS.map((ch) => {
            const active = page === ch.page;
            return (
              <button
                key={ch.page}
                type="button"
                onClick={() => jumpToPage(ch.page)}
                className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors"
                style={
                  active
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
                <span className="diwan-mono opacity-80">{isAr ? `ص${ch.page}` : `p.${ch.page}`}</span>{" "}
                {isAr ? ch.labelAr : ch.labelEn}
              </button>
            );
          })}
        </div>

        {/* Embedded PDF Iframe */}
        <div className="relative flex-1 min-h-0 bg-[#181412]">
          <iframe
            key={page}
            src={pdfSrc}
            title={`${MUQADDASI_PDF_META.titleEn} — Page ${page}`}
            className="h-full w-full border-0"
          />
        </div>

        {/* Mobile / Browser Fallback Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t text-[11px]"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
            color: "var(--diwan-ink-muted)",
          }}
        >
          <span>
            {isAr
              ? "إذا لم يعرض متصفح الجوال ملف PDF مباشرة، استخدم زر «فتح مستقل» أو «تحميل» أعلاه. (اختصارات: [ و ])"
              : "If your mobile browser doesn't render inline PDFs, tap New Tab or Download above. (Shortcuts: [ / ])"}
          </span>
          <span className="diwan-mono">ISBN {MUQADDASI_PDF_META.isbn}</span>
        </div>
      </div>
    </div>
  );
}
