"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns2,
  Copy,
  Feather,
  List,
  Maximize2,
  Quote,
  Search,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { getCommonsImageUrl } from "../_data/ancientMentionsData";
import {
  AUTHORS,
  POEMS,
  SAYINGS,
  type AuthorId,
  type AuthorProfile,
  type LitLang,
  type PoemEntry,
  type SayingEntry,
} from "../_data/poetryAndVoicesData";

export type LitFontSize = "sm" | "md" | "lg";

function authorMatches(authorId: AuthorId, selectedAuthor: "all" | AuthorId | "voices"): boolean {
  if (selectedAuthor === "all") return true;
  if (selectedAuthor === "voices") {
    return authorId !== "darwish" && authorId !== "kanafani" && authorId !== "alareer";
  }
  return authorId === selectedAuthor;
}

const THEME_LABELS_AR: Record<string, string> = {
  Homeland: "الوطن",
  Hope: "الأمل",
  Beauty: "الجمال",
  Defiance: "التحدي",
  Empathy: "التعاطف",
  Humanity: "الإنسانية",
  Solidarity: "التضامن",
  Identity: "الهوية",
  Roots: "الجذور",
  Dignity: "الكرامة",
  Memory: "الذاكرة",
  Family: "العائلة",
  Exile: "المنفى",
  Longing: "الحنين",
  Steadfastness: "الصمود",
  Love: "الحب",
  Heritage: "التراث",
  Storytelling: "الحكاية",
  Gaza: "غزة",
  Legacy: "الإرث",
  Freedom: "الحرية",
  Belonging: "الانتماء",
  Resistance: "المقاومة",
  Justice: "العدالة",
  Literature: "الأدب",
  "Love & Conviction": "الحب والقناعة",
};

interface AuthorPortraitProps {
  author: AuthorProfile;
  sizeClass: string;
  monogramClass?: string;
}

function AuthorPortrait({
  author,
  sizeClass,
  monogramClass = "text-xl",
}: AuthorPortraitProps) {
  const candidates = useMemo(() => {
    const list: string[] = [];
    if (author.portraitCommonsFile) {
      list.push(getCommonsImageUrl(author.portraitCommonsFile, 320));
    }
    if (author.fallbackPortraitCommonsFile) {
      list.push(getCommonsImageUrl(author.fallbackPortraitCommonsFile, 320));
    }
    return list;
  }, [author.portraitCommonsFile, author.fallbackPortraitCommonsFile]);

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [failed, setFailed] = useState(false);

  // Bespoke white-kite tribute emblem for Refaat Alareer ("make it white with a long tail")
  if (author.id === "alareer") {
    return (
      <div
        className={`${sizeClass} relative shrink-0 overflow-hidden rounded-full border flex items-center justify-center`}
        style={{
          background:
            "radial-gradient(circle at 30% 25%, #2f432b 0%, #1d261a 60%, #12100e 100%)",
          borderColor: "rgba(138, 176, 112, 0.55)",
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-[78%] w-[78%]" fill="none">
          <circle cx="46" cy="18" r="2.2" fill="#E8BE68" opacity="0.9" />
          <path
            d="M34 11 L47 24 L31 35 L20 22 Z"
            fill="#F5EFE6"
            stroke="#E8BE68"
            strokeWidth="1.2"
          />
          <path d="M34 11 L31 35" stroke="#8AB070" strokeWidth="1" opacity="0.65" />
          <path d="M20 22 L47 24" stroke="#8AB070" strokeWidth="1" opacity="0.65" />
          <path
            d="M31 35 C27 42, 34 45, 25 51 C20 54, 15 55, 11 58"
            stroke="#F5EFE6"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path d="M27.5 41 L24 42.5 L26.5 44.5" fill="#E8BE68" opacity="0.85" />
          <path d="M24 51 L20.5 52 L22 54.5" fill="#8AB070" opacity="0.9" />
        </svg>
      </div>
    );
  }

  const activeSrc = !failed ? candidates[candidateIdx] ?? null : null;

  if (!activeSrc) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-full border flex items-center justify-center font-bold diwan-arabic select-none`}
        style={{
          background: `radial-gradient(circle at 30% 25%, ${author.accentColor}38 0%, var(--diwan-surface-alt) 85%)`,
          borderColor: `${author.accentColor}66`,
          color: "var(--diwan-ink)",
        }}
        aria-hidden="true"
      >
        <span className={monogramClass}>{author.monogramAr}</span>
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} relative shrink-0 overflow-hidden rounded-full border`}
      style={{
        background: "var(--diwan-surface-alt)",
        borderColor: `${author.accentColor}66`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={`${author.id}-${candidateIdx}`}
        src={activeSrc}
        alt={`${author.nameEn} portrait`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (candidateIdx + 1 < candidates.length) {
            setCandidateIdx((i) => i + 1);
          } else {
            setFailed(true);
          }
        }}
        className="h-full w-full object-cover object-top grayscale-[30%] contrast-[1.05] group-hover:grayscale-0 transition-all duration-500"
      />
    </div>
  );
}

interface FocusPoemModalProps {
  poem: PoemEntry;
  poems: PoemEntry[];
  author: AuthorProfile | undefined;
  lang: LitLang;
  bilingual: boolean;
  onToggleBilingual: () => void;
  fontSize: LitFontSize;
  onChangeFontSize: (size: LitFontSize) => void;
  isSaved: boolean;
  onToggleBookmark: () => void;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
  onCopy: () => void;
  copied: boolean;
  onSelectPoem: (poemId: string) => void;
  onClose: () => void;
  commandPaletteOpen: boolean;
}

function FocusPoemModal({
  poem,
  poems,
  author,
  lang,
  bilingual,
  onToggleBilingual,
  fontSize,
  onChangeFontSize,
  isSaved,
  onToggleBookmark,
  isSpeaking,
  onToggleSpeak,
  onCopy,
  copied,
  onSelectPoem,
  onClose,
  commandPaletteOpen,
}: FocusPoemModalProps) {
  const isAr = lang === "ar";
  const currentIdx = poems.findIndex((p) => p.id === poem.id);
  const prevPoem = currentIdx > 0 ? poems[currentIdx - 1] : null;
  const nextPoem = currentIdx >= 0 && currentIdx < poems.length - 1 ? poems[currentIdx + 1] : null;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (commandPaletteOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape") onClose();
        return;
      }
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") {
        const target = isAr ? nextPoem : prevPoem;
        if (target) onSelectPoem(target.id);
      } else if (e.key === "ArrowRight") {
        const target = isAr ? prevPoem : nextPoem;
        if (target) onSelectPoem(target.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [commandPaletteOpen, isAr, nextPoem, onClose, onSelectPoem, prevPoem]);

  const verseSizeEn =
    fontSize === "lg"
      ? "text-xl sm:text-2xl leading-relaxed"
      : fontSize === "sm"
        ? "text-sm sm:text-base leading-relaxed"
        : "text-base sm:text-lg leading-relaxed";

  const verseSizeAr =
    fontSize === "lg"
      ? "text-3xl sm:text-[32px]"
      : fontSize === "sm"
        ? "text-xl sm:text-2xl"
        : "text-2xl sm:text-[28px]";

  return (
    <div
      className="fixed inset-0 z-[82] flex items-center justify-center bg-black/86 backdrop-blur-md p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? poem.titleAr : poem.titleEn}
      onClick={onClose}
    >
      <div
        className="diwan-folio-sheet flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl"
        dir={isAr ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header Controls */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {author && (
              <AuthorPortrait
                author={author}
                sizeClass="h-8 w-8"
                monogramClass="text-sm"
              />
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold truncate" style={{ color: "var(--diwan-ink)" }}>
                {author ? (isAr ? author.nameAr : author.nameEn) : ""}
              </div>
              <div className="text-[10px] diwan-mono truncate" style={{ color: "var(--diwan-gold)" }}>
                {poem.year} · {isAr ? poem.collectionAr : poem.collectionEn}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleBilingual}
              className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold cursor-pointer"
              style={{
                background: bilingual ? "var(--diwan-gold-soft)" : "var(--diwan-surface)",
                borderColor: bilingual ? "var(--diwan-border-strong)" : "var(--diwan-border)",
                color: bilingual ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
              }}
            >
              <Columns2 size={12} />
              <span>{bilingual ? "EN + AR" : isAr ? "مفرد" : "Single"}</span>
            </button>

            <div
              className="inline-flex rounded-lg border p-0.5"
              style={{ background: "var(--diwan-surface)", borderColor: "var(--diwan-border)" }}
            >
              {(["sm", "md", "lg"] as LitFontSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeFontSize(sz)}
                  className="w-6 h-6 rounded text-[10px] diwan-mono font-bold cursor-pointer"
                  style={
                    fontSize === sz
                      ? { background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleSpeak}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: isSpeaking ? "var(--diwan-crimson-soft)" : "var(--diwan-surface)",
                borderColor: isSpeaking ? "var(--diwan-crimson)" : "var(--diwan-border)",
                color: isSpeaking ? "var(--diwan-crimson)" : "var(--diwan-ink-soft)",
              }}
              aria-label={isSpeaking ? "Stop reading" : "Listen aloud"}
            >
              {isSpeaking ? <Square size={11} className="fill-current" /> : <Volume2 size={13} />}
            </button>

            <button
              type="button"
              onClick={onCopy}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: "var(--diwan-surface)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
              aria-label="Copy poem"
            >
              {copied ? <Check size={13} style={{ color: "var(--diwan-olive)" }} /> : <Copy size={13} />}
            </button>

            <button
              type="button"
              onClick={onToggleBookmark}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface)",
                borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
              }}
              aria-label={isSaved ? "Remove bookmark" : "Bookmark poem"}
            >
              <Bookmark size={13} className={isSaved ? "fill-current" : ""} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ms-1"
              style={{
                background: "var(--diwan-crimson-solid)",
                borderColor: "var(--diwan-gold)",
                color: "#FFFDF9",
              }}
              aria-label={isAr ? "إغلاق وضع التركيز" : "Close focus reader"}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Serene Scrollable Verse Sheet */}
        <div className="flex-1 overflow-y-auto px-6 py-8 sm:px-10 sm:py-10 space-y-6">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2
              className={`${isAr ? "diwan-arabic" : "diwan-serif"} text-3xl sm:text-4xl font-bold leading-snug`}
              style={{ color: "var(--diwan-ink)" }}
            >
              {isAr ? poem.titleAr : poem.titleEn}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: "var(--diwan-gold)" }}>
              {isAr ? poem.titleEn : poem.titleAr}
            </p>
            <div className="diwan-tatreez-rule max-w-[200px] mx-auto pt-2 opacity-60" aria-hidden="true" />
          </div>

          {bilingual ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
              <div
                dir="rtl"
                lang="ar"
                className={`diwan-ar-verse space-y-6 ${verseSizeAr}`}
                style={{ color: "var(--diwan-ink)" }}
              >
                {poem.stanzasAr.map((stanza, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {stanza}
                  </p>
                ))}
              </div>
              <div
                dir="ltr"
                lang="en"
                className={`space-y-6 border-t pt-6 lg:border-t-0 lg:pt-0 ${
                  isAr ? "lg:border-r lg:pr-9" : "lg:border-l lg:pl-9"
                } ${verseSizeEn}`}
                style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-soft)" }}
              >
                {poem.stanzasEn.map((stanza, i) => (
                  <p key={i} className="whitespace-pre-line italic diwan-serif">
                    {stanza}
                  </p>
                ))}
              </div>
            </div>
          ) : isAr ? (
            <div
              dir="rtl"
              lang="ar"
              className={`diwan-ar-verse space-y-6 max-w-3xl mx-auto text-center ${verseSizeAr}`}
              style={{ color: "var(--diwan-ink)" }}
            >
              {poem.stanzasAr.map((stanza, i) => (
                <p key={i} className="whitespace-pre-line">
                  {stanza}
                </p>
              ))}
            </div>
          ) : (
            <div
              dir="ltr"
              lang="en"
              className={`space-y-6 max-w-2xl mx-auto text-center ${verseSizeEn}`}
              style={{ color: "var(--diwan-ink-soft)" }}
            >
              {poem.stanzasEn.map((stanza, i) => (
                <p key={i} className="whitespace-pre-line italic diwan-serif">
                  {stanza}
                </p>
              ))}
            </div>
          )}

          <div
            className="max-w-3xl mx-auto rounded-xl border p-4 text-xs sm:text-sm leading-relaxed"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink-soft)",
            }}
          >
            {isAr ? poem.contextAr : poem.contextEn}
          </div>
        </div>

        {/* Footer Pagination */}
        <div
          className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <button
            type="button"
            disabled={!prevPoem}
            onClick={() => prevPoem && onSelectPoem(prevPoem.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              background: "var(--diwan-surface)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink)",
            }}
          >
            <ChevronLeft size={14} className={isAr ? "rotate-180" : ""} />
            <span className="hidden sm:inline max-w-[180px] truncate">
              {prevPoem ? (isAr ? prevPoem.titleAr : prevPoem.titleEn) : isAr ? "السابقة" : "Previous"}
            </span>
          </button>

          <span className="text-[11px] diwan-mono" style={{ color: "var(--diwan-gold)" }}>
            {currentIdx + 1} / {poems.length}
          </span>

          <button
            type="button"
            disabled={!nextPoem}
            onClick={() => nextPoem && onSelectPoem(nextPoem.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              background: "var(--diwan-surface)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink)",
            }}
          >
            <span className="hidden sm:inline max-w-[180px] truncate">
              {nextPoem ? (isAr ? nextPoem.titleAr : nextPoem.titleEn) : isAr ? "التالية" : "Next"}
            </span>
            <ChevronRight size={14} className={isAr ? "rotate-180" : ""} />
          </button>
        </div>
      </div>
    </div>
  );
}

interface FocusQuoteModalProps {
  saying: SayingEntry;
  sayings: SayingEntry[];
  author: AuthorProfile | undefined;
  lang: LitLang;
  bilingual: boolean;
  onToggleBilingual: () => void;
  fontSize: LitFontSize;
  onChangeFontSize: (size: LitFontSize) => void;
  isSaved: boolean;
  onToggleBookmark: () => void;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
  onCopy: () => void;
  copied: boolean;
  onSelectSaying: (sayingId: string) => void;
  onSelectAuthor: (authorId: AuthorId) => void;
  onClose: () => void;
  commandPaletteOpen: boolean;
}

function FocusQuoteModal({
  saying,
  sayings,
  author,
  lang,
  bilingual,
  onToggleBilingual,
  fontSize,
  onChangeFontSize,
  isSaved,
  onToggleBookmark,
  isSpeaking,
  onToggleSpeak,
  onCopy,
  copied,
  onSelectSaying,
  onSelectAuthor,
  onClose,
  commandPaletteOpen,
}: FocusQuoteModalProps) {
  const isAr = lang === "ar";
  const currentIdx = sayings.findIndex((s) => s.id === saying.id);
  const prevSaying = currentIdx > 0 ? sayings[currentIdx - 1] : null;
  const nextSaying =
    currentIdx >= 0 && currentIdx < sayings.length - 1 ? sayings[currentIdx + 1] : null;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (commandPaletteOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape") onClose();
        return;
      }
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") {
        const target = isAr ? nextSaying : prevSaying;
        if (target) onSelectSaying(target.id);
      } else if (e.key === "ArrowRight") {
        const target = isAr ? prevSaying : nextSaying;
        if (target) onSelectSaying(target.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [commandPaletteOpen, isAr, nextSaying, onClose, onSelectSaying, prevSaying]);

  const isEpigram = saying.quoteEn.length <= 75;
  const arClass =
    fontSize === "lg"
      ? isEpigram
        ? "text-3xl sm:text-5xl"
        : "text-2xl sm:text-[32px]"
      : fontSize === "sm"
        ? isEpigram
          ? "text-2xl sm:text-3xl"
          : "text-lg sm:text-xl"
        : isEpigram
          ? "text-3xl sm:text-4xl"
          : "text-xl sm:text-[26px]";

  const enClass =
    fontSize === "lg"
      ? isEpigram
        ? "text-2xl sm:text-4xl"
        : "text-xl sm:text-2xl"
      : fontSize === "sm"
        ? isEpigram
          ? "text-lg sm:text-2xl"
          : "text-sm sm:text-base"
        : isEpigram
          ? "text-xl sm:text-3xl"
          : "text-lg sm:text-xl";

  return (
    <div
      className="fixed inset-0 z-[82] flex items-center justify-center bg-black/86 backdrop-blur-md p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={author ? (isAr ? author.nameAr : author.nameEn) : "Quote focus view"}
      onClick={onClose}
    >
      <div
        className="diwan-folio-sheet flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl relative"
        dir={isAr ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="h-[3px] w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${author?.accentColor ?? "var(--diwan-crimson)"}, var(--diwan-gold), transparent)`,
          }}
        />

        {/* Header toolbar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] diwan-mono font-semibold"
              style={{ background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }}
            >
              {isAr ? THEME_LABELS_AR[saying.theme] ?? saying.theme : saying.theme}
            </span>
            <span className="text-[11px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
              {saying.year}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleBilingual}
              className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold cursor-pointer"
              style={{
                background: bilingual ? "var(--diwan-gold-soft)" : "var(--diwan-surface)",
                borderColor: bilingual ? "var(--diwan-border-strong)" : "var(--diwan-border)",
                color: bilingual ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
              }}
            >
              <Columns2 size={12} />
              <span>{bilingual ? "EN + AR" : isAr ? "مفرد" : "Single"}</span>
            </button>

            <div
              className="inline-flex rounded-lg border p-0.5"
              style={{ background: "var(--diwan-surface)", borderColor: "var(--diwan-border)" }}
            >
              {(["sm", "md", "lg"] as LitFontSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeFontSize(sz)}
                  className="w-6 h-6 rounded text-[10px] diwan-mono font-bold cursor-pointer"
                  style={
                    fontSize === sz
                      ? { background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleSpeak}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: isSpeaking ? "var(--diwan-crimson-soft)" : "var(--diwan-surface)",
                borderColor: isSpeaking ? "var(--diwan-crimson)" : "var(--diwan-border)",
                color: isSpeaking ? "var(--diwan-crimson)" : "var(--diwan-ink-soft)",
              }}
              aria-label={isSpeaking ? "Stop reading" : "Listen aloud"}
            >
              {isSpeaking ? <Square size={11} className="fill-current" /> : <Volume2 size={13} />}
            </button>

            <button
              type="button"
              onClick={onCopy}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: "var(--diwan-surface)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
              aria-label="Copy quote"
            >
              {copied ? <Check size={13} style={{ color: "var(--diwan-olive)" }} /> : <Copy size={13} />}
            </button>

            <button
              type="button"
              onClick={onToggleBookmark}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface)",
                borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
              }}
              aria-label={isSaved ? "Remove bookmark" : "Bookmark quote"}
            >
              <Bookmark size={13} className={isSaved ? "fill-current" : ""} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ms-1"
              style={{
                background: "var(--diwan-crimson-solid)",
                borderColor: "var(--diwan-gold)",
                color: "#FFFDF9",
              }}
              aria-label={isAr ? "إغلاق وضع التركيز" : "Close focus quote"}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Centered plaque content */}
        <div className="flex-1 overflow-y-auto px-6 py-9 sm:px-12 sm:py-12 flex flex-col items-center text-center gap-6 relative">
          <span
            aria-hidden="true"
            className="pointer-events-none select-none diwan-serif text-[88px] leading-none opacity-[0.1] -mb-8"
            style={{ color: author?.accentColor ?? "var(--diwan-gold)" }}
          >
            “
          </span>

          {bilingual ? (
            <div className="space-y-5 max-w-3xl">
              <blockquote
                dir="rtl"
                lang="ar"
                className={`diwan-ar-verse font-bold leading-relaxed ${arClass}`}
                style={{ color: "var(--diwan-ink)" }}
              >
                “{saying.quoteAr}”
              </blockquote>
              <div className="flex items-center justify-center gap-3 opacity-70" aria-hidden="true">
                <span className="h-px w-10" style={{ background: "var(--diwan-border-strong)" }} />
                <span className="text-[10px]" style={{ color: "var(--diwan-gold)" }}>◆</span>
                <span className="h-px w-10" style={{ background: "var(--diwan-border-strong)" }} />
              </div>
              <blockquote
                dir="ltr"
                lang="en"
                className={`diwan-serif italic leading-relaxed ${enClass}`}
                style={{ color: "var(--diwan-ink-soft)" }}
              >
                “{saying.quoteEn}”
              </blockquote>
            </div>
          ) : (
            <blockquote
              dir={isAr ? "rtl" : "ltr"}
              className={`max-w-3xl leading-relaxed ${
                isAr ? `diwan-ar-verse font-bold ${arClass}` : `diwan-serif italic ${enClass}`
              }`}
              style={{ color: "var(--diwan-ink)" }}
            >
              “{isAr ? saying.quoteAr : saying.quoteEn}”
            </blockquote>
          )}

          {author && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectAuthor(author.id);
              }}
              className="group inline-flex items-center gap-3 rounded-full border py-1.5 ps-1.5 pe-4 cursor-pointer transition-colors hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border-strong)",
              }}
            >
              <AuthorPortrait author={author} sizeClass="h-10 w-10" monogramClass="text-base" />
              <div className="text-start">
                <div className="text-sm font-bold group-hover:underline" style={{ color: "var(--diwan-ink)" }}>
                  {isAr ? author.nameAr : author.nameEn}
                </div>
                <div className="text-[11px]" style={{ color: "var(--diwan-gold)" }}>
                  {isAr ? saying.sourceAr : saying.sourceEn} · {saying.year}
                </div>
              </div>
            </button>
          )}

          <p
            className="max-w-2xl rounded-xl border px-4 py-3 text-xs sm:text-sm leading-relaxed"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink-soft)",
            }}
          >
            {isAr ? saying.noteAr : saying.noteEn}
          </p>
        </div>

        {/* Footer Pagination */}
        <div
          className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t"
          style={{
            background: "var(--diwan-surface-alt)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <button
            type="button"
            disabled={!prevSaying}
            onClick={() => prevSaying && onSelectSaying(prevSaying.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              background: "var(--diwan-surface)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink)",
            }}
          >
            <ChevronLeft size={14} className={isAr ? "rotate-180" : ""} />
            <span>{isAr ? "السابق" : "Previous"}</span>
          </button>

          <span className="text-[11px] diwan-mono" style={{ color: "var(--diwan-gold)" }}>
            {currentIdx + 1} / {sayings.length}
          </span>

          <button
            type="button"
            disabled={!nextSaying}
            onClick={() => nextSaying && onSelectSaying(nextSaying.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              background: "var(--diwan-surface)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink)",
            }}
          >
            <span>{isAr ? "التالي" : "Next"}</span>
            <ChevronRight size={14} className={isAr ? "rotate-180" : ""} />
          </button>
        </div>
      </div>
    </div>
  );
}

interface PoetryVoicesViewProps {
  lang: LitLang;
  selectedAuthor: "all" | AuthorId | "voices";
  onSelectAuthor: (author: "all" | AuthorId | "voices") => void;
  bookmarks: Set<string>;
  onToggleBookmark: (id: string) => void;
  savedOnly: boolean;
  onToggleSavedOnly: () => void;
  fontSize: LitFontSize;
  onChangeFontSize: (size: LitFontSize) => void;
  onCopyText: (text: string, id: string) => void;
  copiedId: string | null;
  commandPaletteOpen?: boolean;
}

export function PoetryVoicesView({
  lang,
  selectedAuthor,
  onSelectAuthor,
  bookmarks,
  onToggleBookmark,
  savedOnly,
  onToggleSavedOnly,
  fontSize,
  onChangeFontSize,
  onCopyText,
  copiedId,
  commandPaletteOpen = false,
}: PoetryVoicesViewProps) {
  const isAr = lang === "ar";
  const [contentMode, setContentMode] = useState<"both" | "poems" | "sayings">("both");
  const [poemLayout, setPoemLayout] = useState<"reader" | "all">("reader");
  const [selectedPoemId, setSelectedPoemId] = useState<string>(POEMS[0]?.id ?? "");
  const [focusPoemId, setFocusPoemId] = useState<string | null>(null);
  const [focusSayingId, setFocusSayingId] = useState<string | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [bilingual, setBilingual] = useState(true);
  const [query, setQuery] = useState("");
  const [expandedContextId, setExpandedContextId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const authorMap = useMemo(() => new Map(AUTHORS.map((a) => [a.id, a])), []);
  const pillarAuthors = useMemo(() => AUTHORS.filter((a) => a.featured), []);
  const anthologyAuthors = useMemo(() => AUTHORS.filter((a) => !a.featured), []);

  const authorCounts = useMemo(() => {
    const map = new Map<AuthorId, { poems: number; sayings: number }>();
    for (const a of AUTHORS) map.set(a.id, { poems: 0, sayings: 0 });
    for (const p of POEMS) {
      const entry = map.get(p.authorId);
      if (entry) entry.poems += 1;
    }
    for (const s of SAYINGS) {
      const entry = map.get(s.authorId);
      if (entry) entry.sayings += 1;
    }
    return map;
  }, []);

  // Cancel speech synthesis cleanly on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const topThemes = [
    "all",
    "Homeland",
    "Hope",
    "Exile",
    "Identity",
    "Steadfastness",
    "Storytelling",
    "Memory",
  ];

  const filteredPoems = useMemo(() => {
    if (contentMode === "sayings") return [];
    const q = query.trim().toLowerCase();
    return POEMS.filter((p) => {
      if (!authorMatches(p.authorId, selectedAuthor)) return false;
      if (savedOnly && !bookmarks.has(`poem:${p.id}`)) return false;
      if (selectedTheme !== "all" && !p.themes.includes(selectedTheme)) return false;
      if (!q) return true;
      const author = authorMap.get(p.authorId);
      const blob =
        `${p.titleEn} ${p.titleAr} ${author?.nameEn ?? ""} ${author?.nameAr ?? ""} ${p.themes.join(" ")} ${p.stanzasEn.join(" ")} ${p.stanzasAr.join(" ")}`.toLowerCase();
      return blob.includes(q);
    });
  }, [authorMap, bookmarks, contentMode, query, savedOnly, selectedAuthor, selectedTheme]);

  const filteredSayings = useMemo(() => {
    if (contentMode === "poems") return [];
    const q = query.trim().toLowerCase();
    return SAYINGS.filter((s) => {
      if (!authorMatches(s.authorId, selectedAuthor)) return false;
      if (savedOnly && !bookmarks.has(`saying:${s.id}`)) return false;
      if (selectedTheme !== "all" && s.theme !== selectedTheme) return false;
      if (!q) return true;
      const author = authorMap.get(s.authorId);
      const blob =
        `${s.quoteEn} ${s.quoteAr} ${author?.nameEn ?? ""} ${author?.nameAr ?? ""} ${s.sourceEn} ${s.sourceAr} ${s.theme}`.toLowerCase();
      return blob.includes(q);
    });
  }, [authorMap, bookmarks, contentMode, query, savedOnly, selectedAuthor, selectedTheme]);

  // Derived active poem for Diwan Reader — zero synchronous setState inside useEffect
  const activePoem = useMemo(
    () => filteredPoems.find((p) => p.id === selectedPoemId) ?? filteredPoems[0] ?? null,
    [filteredPoems, selectedPoemId],
  );
  const activePoemIdx = activePoem
    ? filteredPoems.findIndex((p) => p.id === activePoem.id)
    : -1;
  const prevPoem = activePoemIdx > 0 ? filteredPoems[activePoemIdx - 1] : null;
  const nextPoem =
    activePoemIdx >= 0 && activePoemIdx < filteredPoems.length - 1
      ? filteredPoems[activePoemIdx + 1]
      : null;

  const focusPoem = useMemo(
    () => (focusPoemId ? POEMS.find((p) => p.id === focusPoemId) ?? null : null),
    [focusPoemId],
  );

  const focusSaying = useMemo(
    () => (focusSayingId ? SAYINGS.find((s) => s.id === focusSayingId) ?? null : null),
    [focusSayingId],
  );

  const handleSelectPoem = useCallback(
    (poemId: string) => {
      stopSpeaking();
      setSelectedPoemId(poemId);
      setExpandedContextId(null);
    },
    [stopSpeaking],
  );

  const handleToggleSpeak = (id: string, text: string, speakLang: "ar" | "en") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (speakingId === id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = speakLang === "ar" ? "ar-SA" : "en-US";
    utter.rate = 0.92;
    utter.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
    utter.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
    setSpeakingId(id);
    synth.speak(utter);
  };

  const activeAuthorProfile =
    selectedAuthor !== "all" && selectedAuthor !== "voices"
      ? authorMap.get(selectedAuthor) ?? null
      : null;

  const verseSizeClassEn =
    fontSize === "lg"
      ? "text-lg sm:text-xl leading-relaxed"
      : fontSize === "sm"
        ? "text-sm leading-relaxed"
        : "text-[15px] sm:text-base leading-relaxed";

  const verseSizeClassAr =
    fontSize === "lg"
      ? "text-2xl sm:text-[26px]"
      : fontSize === "sm"
        ? "text-lg sm:text-xl"
        : "text-xl sm:text-[22px]";

  const compactSayingArClass =
    fontSize === "lg"
      ? "text-lg sm:text-xl"
      : fontSize === "sm"
        ? "text-sm"
        : "text-[15px] sm:text-base";

  const compactSayingEnClass =
    fontSize === "lg"
      ? "text-sm sm:text-[15px]"
      : fontSize === "sm"
        ? "text-[11px] sm:text-xs"
        : "text-xs sm:text-[13px]";

  const themeLabel = (t: string) =>
    t === "all" ? (isAr ? "جميع المواضيع" : "All Themes") : isAr ? THEME_LABELS_AR[t] ?? t : t;

  const formatCount = (counts: { poems: number; sayings: number }) => {
    const parts: string[] = [];
    if (counts.poems > 0) {
      parts.push(
        isAr
          ? `${counts.poems} ${counts.poems === 1 ? "قصيدة" : "قصائد"}`
          : `${counts.poems} ${counts.poems === 1 ? "Poem" : "Poems"}`,
      );
    }
    if (counts.sayings > 0) {
      parts.push(
        isAr
          ? `${counts.sayings} ${counts.sayings === 1 ? "قول" : "أقوال"}`
          : `${counts.sayings} ${counts.sayings === 1 ? "Saying" : "Sayings"}`,
      );
    }
    return parts.join(" · ");
  };

  const renderPoemFolio = (poem: PoemEntry, showPagination: boolean) => {
    const author = authorMap.get(poem.authorId);
    const bookmarkKey = `poem:${poem.id}`;
    const isSaved = bookmarks.has(bookmarkKey);
    const isExpanded = expandedContextId === poem.id;
    const isSpeaking = speakingId === poem.id;
    const copyPayload = isAr
      ? `${poem.titleAr} — ${author?.nameAr ?? ""}\n\n${poem.stanzasAr.join("\n\n")}`
      : `${poem.titleEn} — ${author?.nameEn ?? ""}\n\n${poem.stanzasEn.join("\n\n")}\n\n${poem.stanzasAr.join("\n\n")}`;

    return (
      <article
        key={poem.id}
        className="diwan-folio-sheet rounded-3xl p-5 sm:p-7 space-y-5 relative overflow-hidden"
      >
        {/* Subtle top accent stripe */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{
            background: author
              ? `linear-gradient(90deg, ${author.accentColor}, var(--diwan-gold), transparent)`
              : "var(--diwan-gold)",
            opacity: 0.8,
          }}
        />

        {/* Poem Header */}
        <div
          className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--diwan-border)" }}
        >
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {author && (
                <button
                  type="button"
                  onClick={() => onSelectAuthor(author.id)}
                  className="group inline-flex items-center gap-2 rounded-full border py-0.5 ps-0.5 pe-2.5 text-[11px] font-semibold cursor-pointer transition-colors hover:border-[var(--diwan-gold)]"
                  style={{
                    background: "var(--diwan-surface-alt)",
                    borderColor: "var(--diwan-border-strong)",
                    color: "var(--diwan-ink)",
                  }}
                >
                  <AuthorPortrait
                    author={author}
                    sizeClass="h-6 w-6"
                    monogramClass="text-[11px]"
                  />
                  <span>{isAr ? author.nameAr : author.nameEn}</span>
                </button>
              )}
              <span className="text-[11px] diwan-mono" style={{ color: "var(--diwan-gold)" }}>
                {poem.year}
              </span>
              <span
                className="text-[10px] diwan-mono rounded-full border px-2 py-0.5"
                style={{
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink-muted)",
                }}
              >
                {poem.isFullText
                  ? isAr
                    ? "النص الكامل"
                    : "Full Text"
                  : isAr
                    ? "مختارات"
                    : "Selected Stanzas"}
              </span>
            </div>

            <h3
              className="diwan-serif text-2xl sm:text-3xl font-bold leading-snug"
              style={{ color: "var(--diwan-ink)" }}
            >
              {isAr ? poem.titleAr : poem.titleEn}
            </h3>
            <p className="text-xs" style={{ color: "var(--diwan-ink-muted)" }}>
              {isAr ? poem.titleEn : poem.titleAr} ·{" "}
              {isAr ? poem.collectionAr : poem.collectionEn}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setFocusPoemId(poem.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold cursor-pointer hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-gold-soft)",
                borderColor: "var(--diwan-border-strong)",
                color: "var(--diwan-gold)",
              }}
              title={isAr ? "وضع القراءة الهادئة" : "Distraction-free Focus Mode"}
              aria-label={isAr ? "فتح وضع القراءة الهادئة" : "Open focus reading mode"}
            >
              <Maximize2 size={13} />
              <span className="hidden sm:inline">{isAr ? "تركيز" : "Focus"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleToggleSpeak(
                  poem.id,
                  isAr ? poem.stanzasAr.join("\n") : poem.stanzasEn.join("\n"),
                  isAr ? "ar" : "en",
                )
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border cursor-pointer hover:border-[var(--diwan-gold)]"
              style={{
                background: isSpeaking ? "var(--diwan-crimson-soft)" : "var(--diwan-surface-alt)",
                borderColor: isSpeaking ? "var(--diwan-crimson)" : "var(--diwan-border)",
                color: isSpeaking ? "var(--diwan-crimson)" : "var(--diwan-ink-soft)",
              }}
              title={
                isSpeaking
                  ? isAr
                    ? "إيقاف القراءة"
                    : "Stop reading"
                  : isAr
                    ? "استماع للقصيدة"
                    : "Listen aloud"
              }
              aria-label={isSpeaking ? "Stop reading" : "Read poem aloud"}
            >
              {isSpeaking ? <Square size={12} className="fill-current" /> : <Volume2 size={14} />}
            </button>

            <button
              type="button"
              onClick={() => onCopyText(copyPayload, poem.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
            >
              {copiedId === poem.id ? (
                <Check size={13} style={{ color: "var(--diwan-olive)" }} />
              ) : (
                <Copy size={13} />
              )}
              <span className="hidden sm:inline">
                {copiedId === poem.id ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ" : "Copy"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(bookmarkKey)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border cursor-pointer"
              style={{
                background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
              }}
              aria-label={isSaved ? "Remove bookmark" : "Bookmark poem"}
            >
              <Bookmark size={14} className={isSaved ? "fill-current" : ""} />
            </button>
          </div>
        </div>

        {/* Verse Body */}
        {bilingual ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
            <div
              dir="rtl"
              lang="ar"
              className={`diwan-ar-verse space-y-5 ${verseSizeClassAr}`}
              style={{ color: "var(--diwan-ink)" }}
            >
              {poem.stanzasAr.map((stanza, i) => (
                <p key={i} className="whitespace-pre-line">
                  {stanza}
                </p>
              ))}
            </div>
            <div
              dir="ltr"
              lang="en"
              className={`space-y-5 border-t pt-5 lg:border-t-0 lg:pt-0 ${
                isAr ? "lg:border-r lg:pr-7" : "lg:border-l lg:pl-7"
              } ${verseSizeClassEn}`}
              style={{
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
            >
              {poem.stanzasEn.map((stanza, i) => (
                <p key={i} className="whitespace-pre-line font-normal italic diwan-serif">
                  {stanza}
                </p>
              ))}
            </div>
          </div>
        ) : isAr ? (
          <div
            dir="rtl"
            lang="ar"
            className={`diwan-ar-verse space-y-5 max-w-3xl mx-auto text-center ${verseSizeClassAr}`}
            style={{ color: "var(--diwan-ink)" }}
          >
            {poem.stanzasAr.map((stanza, i) => (
              <p key={i} className="whitespace-pre-line">
                {stanza}
              </p>
            ))}
          </div>
        ) : (
          <div
            dir="ltr"
            lang="en"
            className={`space-y-5 max-w-2xl mx-auto ${verseSizeClassEn}`}
            style={{ color: "var(--diwan-ink-soft)" }}
          >
            {poem.stanzasEn.map((stanza, i) => (
              <p key={i} className="whitespace-pre-line italic diwan-serif">
                {stanza}
              </p>
            ))}
          </div>
        )}

        {/* Themes & Expandable Literary Context */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: "var(--diwan-border)" }}
        >
          <div className="flex flex-wrap gap-1.5">
            {poem.themes.map((themeTag) => (
              <button
                key={themeTag}
                type="button"
                onClick={() => setSelectedTheme(themeTag)}
                className="rounded-full border px-2.5 py-0.5 text-[10px] diwan-mono cursor-pointer hover:border-[var(--diwan-olive)]"
                style={{
                  background: "var(--diwan-olive-soft)",
                  borderColor: "rgba(138,176,112,0.28)",
                  color: "var(--diwan-olive)",
                }}
              >
                {themeLabel(themeTag)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setExpandedContextId(isExpanded ? null : poem.id)}
            className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
            style={{ color: "var(--diwan-gold)" }}
          >
            <span>{isAr ? "سياق القصيدة" : "Literary Context"}</span>
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {isExpanded && (
          <div
            className="rounded-xl border p-4 text-xs sm:text-sm leading-relaxed"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink-soft)",
            }}
          >
            {isAr ? poem.contextAr : poem.contextEn}
          </div>
        )}

        {/* Diwan Book Pagination */}
        {showPagination && filteredPoems.length > 1 && (
          <div
            className="pt-3 border-t flex items-center justify-between gap-3"
            style={{ borderColor: "var(--diwan-border)" }}
          >
            <button
              type="button"
              disabled={!prevPoem}
              onClick={() => prevPoem && handleSelectPoem(prevPoem.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink)",
              }}
            >
              <ChevronLeft size={14} className={isAr ? "rotate-180" : ""} />
              <span className="truncate max-w-[140px] sm:max-w-[200px]">
                {prevPoem ? (isAr ? prevPoem.titleAr : prevPoem.titleEn) : isAr ? "السابقة" : "Previous"}
              </span>
            </button>

            <span className="text-[11px] diwan-mono shrink-0" style={{ color: "var(--diwan-gold)" }}>
              {activePoemIdx + 1} / {filteredPoems.length}
            </span>

            <button
              type="button"
              disabled={!nextPoem}
              onClick={() => nextPoem && handleSelectPoem(nextPoem.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink)",
              }}
            >
              <span className="truncate max-w-[140px] sm:max-w-[200px]">
                {nextPoem ? (isAr ? nextPoem.titleAr : nextPoem.titleEn) : isAr ? "التالية" : "Next"}
              </span>
              <ChevronRight size={14} className={isAr ? "rotate-180" : ""} />
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <header className="space-y-2">
        <div
          className="inline-flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-[0.2em]"
          style={{ color: "var(--diwan-crimson)" }}
        >
          <Feather size={12} />
          {isAr ? "صالون الديوان · الشعر والأقوال الخالدة" : "The Literary Diwan & Reading Salon"}
        </div>
        <h1
          className="diwan-serif text-3xl sm:text-5xl font-bold leading-tight"
          style={{ color: "var(--diwan-ink)" }}
        >
          {isAr ? "محمود درويش، غسان كنفاني، ورفعت العرعير" : "Darwish, Kanafani, Alareer & Iconic Voices"}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
          {isAr
            ? "استكشف الأعمدة الثلاثة وتسعة أصوات فلسطينية خالدة مع صورهم وسيرهم، واقرأ القصائد في عارض الديوان المريح أو وضع التركيز الهادئ مع ترجمة متقابلة واستماع صوتي."
            : "Explore the three literary pillars and nine iconic Palestinian voices with portraits, biographies, a split-pane Illuminated Diwan Reader, distraction-free Focus Mode, bilingual verse, and audio recitation."}
        </p>
      </header>

      {/* 1. Three Pillars Portrait Showcase */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label={isAr ? "الأعمدة الثلاثة" : "Three literary pillars"}>
        {pillarAuthors.map((author) => {
          const active = selectedAuthor === author.id;
          const counts = authorCounts.get(author.id) ?? { poems: 0, sayings: 0 };
          return (
            <button
              key={author.id}
              type="button"
              onClick={() => onSelectAuthor(active ? "all" : author.id)}
              className="diwan-author-pillar group relative overflow-hidden rounded-2xl p-5 text-start flex flex-col justify-between gap-4 cursor-pointer"
              style={
                active
                  ? {
                      borderColor: "var(--diwan-gold)",
                      boxShadow: `0 0 0 1px var(--diwan-gold), 0 18px 40px -20px ${author.accentColor}66`,
                    }
                  : undefined
              }
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[3px]"
                style={{
                  background: `linear-gradient(90deg, ${author.accentColor} 0%, var(--diwan-gold) 70%, transparent 100%)`,
                  opacity: active ? 1 : 0.65,
                }}
              />

              <div className="space-y-3.5 w-full">
                <div className="flex items-start gap-3.5">
                  <AuthorPortrait
                    author={author}
                    sizeClass="h-14 w-14"
                    monogramClass="text-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] diwan-mono uppercase tracking-wider"
                        style={{ color: author.accentColor }}
                      >
                        {author.years}
                      </span>
                      {active && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[9px] diwan-mono font-bold"
                          style={{
                            background: "var(--diwan-gold-soft)",
                            color: "var(--diwan-gold)",
                          }}
                        >
                          {isAr ? "مختار" : "Selected"}
                        </span>
                      )}
                    </div>
                    <h2
                      className="diwan-serif text-xl sm:text-2xl font-bold leading-tight truncate mt-0.5"
                      style={{ color: "var(--diwan-ink)" }}
                    >
                      {isAr ? author.nameAr : author.nameEn}
                    </h2>
                    <p className="text-[11px] truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                      {isAr ? author.nameEn : author.nameAr} ·{" "}
                      {isAr ? author.birthplaceAr : author.birthplaceEn}
                    </p>
                  </div>
                </div>

                <p
                  dir={isAr ? "rtl" : "ltr"}
                  className={`text-xs sm:text-[13px] leading-relaxed line-clamp-2 ${
                    isAr ? "diwan-arabic text-sm" : "diwan-serif italic"
                  }`}
                  style={{ color: "var(--diwan-ink-soft)" }}
                >
                  “{isAr ? author.signatureLineAr : author.signatureLineEn}”
                </p>
              </div>

              <div
                className="flex items-center justify-between gap-2 pt-3 border-t w-full"
                style={{ borderColor: "var(--diwan-border)" }}
              >
                <span className="text-[10px] diwan-mono truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                  {formatCount(counts)}
                </span>
                <span
                  className="text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  style={{ color: active ? "var(--diwan-gold)" : "var(--diwan-ink-soft)" }}
                >
                  <span>{active ? (isAr ? "عرض الكل" : "Clear") : isAr ? "استعراض" : "Explore"}</span>
                  <ChevronRight size={12} className={isAr ? "rotate-180" : ""} />
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* 2. Iconic Voices Strip (All 12 Authors Individually Clickable) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <span
            className="text-[10px] diwan-mono uppercase tracking-[0.2em]"
            style={{ color: "var(--diwan-ink-muted)" }}
          >
            {isAr ? "تصفّح حسب الصوت الأدبي (12 كاتباً وشاعراً)" : "Browse by Voice (12 Authors & Poets)"}
          </span>
          {selectedAuthor !== "all" && (
            <button
              type="button"
              onClick={() => onSelectAuthor("all")}
              className="text-[11px] font-semibold cursor-pointer hover:underline"
              style={{ color: "var(--diwan-gold)" }}
            >
              {isAr ? "عرض الجميع" : "Show All 12"}
            </button>
          )}
        </div>

        <div className="diwan-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectAuthor("all")}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
            style={
              selectedAuthor === "all"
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
            <span>{isAr ? "جميع الأصوات" : "All Voices"}</span>
            <span className="text-[10px] diwan-mono opacity-80">
              {POEMS.length + SAYINGS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectAuthor("voices")}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
            style={
              selectedAuthor === "voices"
                ? {
                    background: "var(--diwan-gold-soft)",
                    borderColor: "var(--diwan-gold)",
                    color: "var(--diwan-gold)",
                  }
                : {
                    background: "var(--diwan-surface)",
                    borderColor: "var(--diwan-border)",
                    color: "var(--diwan-ink-soft)",
                  }
            }
          >
            <Sparkles size={11} />
            <span>{isAr ? "المختارات (9)" : "Anthology (9)"}</span>
          </button>

          {anthologyAuthors.map((author) => {
            const active = selectedAuthor === author.id;
            return (
              <button
                key={author.id}
                type="button"
                onClick={() => onSelectAuthor(active ? "all" : author.id)}
                className="group shrink-0 inline-flex items-center gap-2 rounded-full border py-1 ps-1 pe-3 text-xs font-medium cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        background: "var(--diwan-surface-elevated)",
                        borderColor: "var(--diwan-gold)",
                        color: "var(--diwan-gold)",
                      }
                    : {
                        background: "var(--diwan-surface)",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-soft)",
                      }
                }
              >
                <AuthorPortrait
                  author={author}
                  sizeClass="h-6 w-6"
                  monogramClass="text-[11px]"
                />
                <span className="whitespace-nowrap">{isAr ? author.nameAr : author.nameEn}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Illuminated Author Dossier Banner when a single author is focused */}
      {activeAuthorProfile && (
        <section
          className="diwan-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5 border-s-4"
          style={{ borderInlineStartColor: activeAuthorProfile.accentColor }}
        >
          <AuthorPortrait
            key={activeAuthorProfile.id}
            author={activeAuthorProfile}
            sizeClass="h-20 w-20"
            monogramClass="text-3xl"
          />

          <div className="flex-1 space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className="diwan-serif text-2xl sm:text-3xl font-bold"
                style={{ color: "var(--diwan-ink)" }}
              >
                {isAr ? activeAuthorProfile.nameAr : activeAuthorProfile.nameEn}
              </h2>
              <span className="text-sm" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? activeAuthorProfile.nameEn : activeAuthorProfile.nameAr}
              </span>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] diwan-mono"
                style={{ borderColor: "var(--diwan-border-strong)", color: "var(--diwan-gold)" }}
              >
                {activeAuthorProfile.years}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span
                className="diwan-accent-text diwan-mono uppercase tracking-wider font-semibold"
                style={{ color: activeAuthorProfile.accentColor }}
              >
                {isAr ? activeAuthorProfile.roleAr : activeAuthorProfile.roleEn}
              </span>
              <span style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? activeAuthorProfile.birthplaceAr : activeAuthorProfile.birthplaceEn}
              </span>
              <span className="diwan-mono" style={{ color: "var(--diwan-gold)" }}>
                {formatCount(authorCounts.get(activeAuthorProfile.id) ?? { poems: 0, sayings: 0 })}
              </span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
              {isAr ? activeAuthorProfile.bioAr : activeAuthorProfile.bioEn}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectAuthor("all")}
            className="diwan-btn-secondary shrink-0 self-start sm:self-center inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <X size={13} />
            <span>{isAr ? "جميع الأصوات" : "All Voices"}</span>
          </button>
        </section>
      )}

      {/* 4. Compact Reading Studio Toolbar */}
      <div className="diwan-card rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Search */}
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
              placeholder={isAr ? "ابحث في القصائد والأقوال..." : "Filter poems, verses, or quotes..."}
              className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
              style={{ color: "var(--diwan-ink)" }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Content mode */}
            <div
              className="inline-flex rounded-xl border p-0.5"
              style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
            >
              {(["both", "poems", "sayings"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setContentMode(m)}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors"
                  style={
                    contentMode === m
                      ? { background: "var(--diwan-crimson-solid)", color: "#FFFDF9" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  {m === "both" ? (isAr ? "الكل" : "All") : m === "poems" ? (isAr ? "شعر" : "Poems") : isAr ? "أقوال" : "Sayings"}
                </button>
              ))}
            </div>

            {/* Poem Reader vs Scroll All */}
            {contentMode !== "sayings" && (
              <div
                className="inline-flex rounded-xl border p-0.5"
                style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
                role="group"
                aria-label={isAr ? "نمط قراءة الشعر" : "Poem layout"}
              >
                <button
                  type="button"
                  onClick={() => setPoemLayout("reader")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors"
                  style={
                    poemLayout === "reader"
                      ? { background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  <BookOpen size={11} />
                  <span>{isAr ? "ديوان" : "Reader"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPoemLayout("all")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors"
                  style={
                    poemLayout === "all"
                      ? { background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  <List size={11} />
                  <span>{isAr ? "الكل" : "Scroll All"}</span>
                </button>
              </div>
            )}

            {/* Bilingual toggle */}
            <button
              type="button"
              onClick={() => setBilingual((b) => !b)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              style={{
                background: bilingual ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                borderColor: bilingual ? "var(--diwan-border-strong)" : "var(--diwan-border)",
                color: bilingual ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
              }}
              title={isAr ? "عرض ثنائي اللغة" : "Toggle side-by-side bilingual view"}
            >
              <Columns2 size={13} />
              <span>{bilingual ? (isAr ? "ثنائي اللغة" : "EN + AR") : isAr ? "لغة واحدة" : "Single"}</span>
            </button>

            {/* Font size */}
            <div
              className="inline-flex rounded-xl border p-0.5"
              style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}
              aria-label="Font size"
            >
              {(["sm", "md", "lg"] as LitFontSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeFontSize(sz)}
                  className="w-7 h-6 rounded-lg text-[10px] diwan-mono font-bold uppercase cursor-pointer"
                  style={
                    fontSize === sz
                      ? { background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                </button>
              ))}
            </div>

            {/* Saved */}
            <button
              type="button"
              onClick={onToggleSavedOnly}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              style={{
                background: savedOnly ? "var(--diwan-crimson-soft)" : "var(--diwan-surface-alt)",
                borderColor: savedOnly ? "var(--diwan-crimson)" : "var(--diwan-border)",
                color: savedOnly ? "var(--diwan-crimson)" : "var(--diwan-ink-muted)",
              }}
            >
              <Bookmark size={12} className={savedOnly ? "fill-current" : ""} />
              <span>{isAr ? "المحفوظات" : "Saved"}</span>
            </button>
          </div>
        </div>

        {/* Theme Filter Pills */}
        <div className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-1">
          {topThemes.map((t) => {
            const active = selectedTheme === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTheme(t)}
                className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        background: "var(--diwan-olive-soft)",
                        borderColor: "var(--diwan-olive)",
                        color: "var(--diwan-olive)",
                      }
                    : {
                        background: "transparent",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-muted)",
                      }
                }
              >
                {themeLabel(t)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty state */}
      {filteredPoems.length === 0 && filteredSayings.length === 0 && (
        <div className="diwan-card rounded-2xl p-10 text-center space-y-2">
          <Sparkles size={22} className="mx-auto" style={{ color: "var(--diwan-gold)" }} />
          <p className="text-sm font-semibold" style={{ color: "var(--diwan-ink)" }}>
            {isAr ? "لا توجد نصوص مطابقة للتصفية الحالية." : "No poems or sayings match your current filters."}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setContentMode("both");
              setSelectedTheme("all");
              if (savedOnly) onToggleSavedOnly();
              onSelectAuthor("all");
            }}
            className="diwan-btn-secondary mt-2 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {isAr ? "إعادة ضبط الفلاتر" : "Reset Filters"}
          </button>
        </div>
      )}

      {/* 5. Illuminated Diwan Poetry Section */}
      {filteredPoems.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="diwan-serif text-2xl sm:text-3xl font-bold flex items-center gap-2"
              style={{ color: "var(--diwan-ink)" }}
            >
              <Feather size={19} style={{ color: "var(--diwan-crimson)" }} />
              {isAr ? "القصائد والمقاطع الشعرية" : "Poems & Verse"}
              <span
                className="text-xs diwan-mono rounded-full border px-2 py-0.5"
                style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
              >
                {filteredPoems.length}
              </span>
            </h2>
          </div>

          {poemLayout === "reader" && activePoem ? (
            <div className="grid grid-cols-1 xl:grid-cols-[300px_1fr] gap-5 items-start">
              {/* Mobile/Tablet horizontal Table of Contents strip */}
              <div className="diwan-no-scrollbar flex xl:hidden items-center gap-2 overflow-x-auto pb-1">
                {filteredPoems.map((p) => {
                  const pAuthor = authorMap.get(p.authorId);
                  const active = activePoem.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPoem(p.id)}
                      className="shrink-0 rounded-xl border px-3 py-2 text-start cursor-pointer transition-colors"
                      style={
                        active
                          ? {
                              background: "var(--diwan-surface-elevated)",
                              borderColor: "var(--diwan-gold)",
                              color: "var(--diwan-ink)",
                            }
                          : {
                              background: "var(--diwan-surface)",
                              borderColor: "var(--diwan-border)",
                              color: "var(--diwan-ink-soft)",
                            }
                      }
                    >
                      <div className="text-xs font-bold whitespace-nowrap max-w-[200px] truncate">
                        {isAr ? p.titleAr : p.titleEn}
                      </div>
                      <div className="text-[10px] diwan-mono opacity-80 whitespace-nowrap">
                        {pAuthor ? (isAr ? pAuthor.nameAr : pAuthor.nameEn) : ""} · {p.year}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Desktop Sidebar Table of Contents */}
              <aside
                className="hidden xl:flex flex-col diwan-card rounded-2xl p-3 space-y-1.5 sticky top-24 max-h-[calc(100dvh-130px)] overflow-y-auto"
                aria-label={isAr ? "فهرس القصائد" : "Poems Index"}
              >
                <div
                  className="px-2.5 py-1.5 text-[10px] diwan-mono uppercase tracking-[0.2em]"
                  style={{ color: "var(--diwan-gold)" }}
                >
                  {isAr ? `فهرس الديوان (${filteredPoems.length})` : `Poems Index (${filteredPoems.length})`}
                </div>
                {filteredPoems.map((p) => {
                  const pAuthor = authorMap.get(p.authorId);
                  const active = activePoem.id === p.id;
                  const saved = bookmarks.has(`poem:${p.id}`);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPoem(p.id)}
                      className="w-full rounded-xl border p-3 text-start cursor-pointer transition-all space-y-1"
                      style={
                        active
                          ? {
                              background: "var(--diwan-surface-elevated)",
                              borderColor: "var(--diwan-gold)",
                            }
                          : {
                              background: "transparent",
                              borderColor: "transparent",
                            }
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: pAuthor?.accentColor ?? "var(--diwan-gold)" }}
                          />
                          <span
                            className="text-xs font-bold leading-snug line-clamp-2"
                            style={{ color: active ? "var(--diwan-gold)" : "var(--diwan-ink)" }}
                          >
                            {isAr ? p.titleAr : p.titleEn}
                          </span>
                        </div>
                        {saved && (
                          <Bookmark
                            size={11}
                            className="shrink-0 fill-current mt-0.5"
                            style={{ color: "var(--diwan-gold)" }}
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 ps-4 text-[10px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                        <span className="truncate">
                          {pAuthor ? (isAr ? pAuthor.nameAr : pAuthor.nameEn) : ""} · {p.year}
                        </span>
                        {p.isFullText && (
                          <span
                            className="shrink-0 rounded px-1.5 py-0.2"
                            style={{
                              background: "var(--diwan-olive-soft)",
                              color: "var(--diwan-olive)",
                            }}
                          >
                            {isAr ? "كامل" : "Full"}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </aside>

              {/* Active Illuminated Reading Folio */}
              <div className="min-w-0">{renderPoemFolio(activePoem, true)}</div>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredPoems.map((poem) => renderPoemFolio(poem, false))}
            </div>
          )}
        </section>
      )}

      {/* 6. Compact Sayings & Aphorisms Grid */}
      {filteredSayings.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="diwan-serif text-2xl sm:text-3xl font-bold flex items-center gap-2"
              style={{ color: "var(--diwan-ink)" }}
            >
              <Quote size={18} style={{ color: "var(--diwan-gold)" }} />
              {isAr ? "الأقوال والمأثورات الأدبية" : "Sayings, Excerpts & Aphorisms"}
              <span
                className="text-xs diwan-mono rounded-full border px-2 py-0.5"
                style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}
              >
                {filteredSayings.length}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredSayings.map((saying) => {
              const author = authorMap.get(saying.authorId);
              const bookmarkKey = `saying:${saying.id}`;
              const isSaved = bookmarks.has(bookmarkKey);
              const copyPayload = `"${isAr ? saying.quoteAr : saying.quoteEn}"\n— ${
                isAr ? author?.nameAr : author?.nameEn
              } (${isAr ? saying.sourceAr : saying.sourceEn}, ${saying.year})`;

              return (
                <article
                  key={saying.id}
                  className="diwan-saying-card rounded-2xl p-4 flex flex-col justify-between gap-3 relative overflow-hidden"
                >
                  {/* Thin top author-accent stripe */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                    style={{
                      background: author?.accentColor ?? "var(--diwan-gold)",
                      opacity: 0.75,
                    }}
                  />

                  <div className="space-y-2.5">
                    {/* Top row: theme + year */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTheme(saying.theme)}
                        className="rounded-full px-2 py-0.5 text-[10px] diwan-mono font-semibold cursor-pointer"
                        style={{ background: "var(--diwan-gold-soft)", color: "var(--diwan-gold)" }}
                      >
                        {themeLabel(saying.theme)}
                      </button>
                      <span className="text-[10px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                        {saying.year}
                      </span>
                    </div>

                    {/* Concise quote body */}
                    {bilingual ? (
                      <div className="space-y-2">
                        <blockquote
                          dir="rtl"
                          lang="ar"
                          className={`diwan-ar-verse font-medium leading-relaxed ${compactSayingArClass}`}
                          style={{ color: "var(--diwan-ink)" }}
                        >
                          “{saying.quoteAr}”
                        </blockquote>
                        <blockquote
                          dir="ltr"
                          lang="en"
                          className={`diwan-serif italic leading-relaxed ${compactSayingEnClass}`}
                          style={{ color: "var(--diwan-ink-soft)" }}
                        >
                          “{saying.quoteEn}”
                        </blockquote>
                      </div>
                    ) : (
                      <blockquote
                        dir={isAr ? "rtl" : "ltr"}
                        className={`leading-relaxed ${
                          isAr
                            ? `diwan-ar-verse font-medium ${compactSayingArClass}`
                            : `diwan-serif italic ${compactSayingEnClass}`
                        }`}
                        style={{ color: "var(--diwan-ink)" }}
                      >
                        “{isAr ? saying.quoteAr : saying.quoteEn}”
                      </blockquote>
                    )}
                  </div>

                  {/* Compact footer */}
                  <div
                    className="pt-2.5 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: "var(--diwan-border)" }}
                  >
                    {author ? (
                      <button
                        type="button"
                        onClick={() => onSelectAuthor(author.id)}
                        className="group flex items-center gap-2 min-w-0 text-start cursor-pointer flex-1"
                      >
                        <AuthorPortrait
                          author={author}
                          sizeClass="h-7 w-7"
                          monogramClass="text-xs"
                        />
                        <div className="min-w-0">
                          <div
                            className="text-[11px] font-bold truncate group-hover:underline"
                            style={{ color: "var(--diwan-ink)" }}
                          >
                            {isAr ? author.nameAr : author.nameEn}
                          </div>
                          <div className="text-[10px] truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                            {isAr ? saying.sourceAr : saying.sourceEn}
                          </div>
                        </div>
                      </button>
                    ) : (
                      <div />
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFocusSayingId(saying.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer hover:border-[var(--diwan-gold)]"
                        style={{
                          background: "var(--diwan-surface-alt)",
                          borderColor: "var(--diwan-border)",
                          color: "var(--diwan-gold)",
                        }}
                        aria-label={isAr ? "تكبير القول" : "Focus quote"}
                        title={isAr ? "تكبير القول وسياقه" : "Open quote & context"}
                      >
                        <Maximize2 size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyText(copyPayload, saying.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
                        style={{
                          background: "var(--diwan-surface-alt)",
                          borderColor: "var(--diwan-border)",
                          color: "var(--diwan-ink-soft)",
                        }}
                        aria-label={isAr ? "نسخ القول" : "Copy quote"}
                      >
                        {copiedId === saying.id ? (
                          <Check size={12} style={{ color: "var(--diwan-olive)" }} />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(bookmarkKey)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
                        style={{
                          background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                          borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                          color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
                        }}
                        aria-label={isSaved ? "Remove bookmark" : "Bookmark quote"}
                      >
                        <Bookmark size={12} className={isSaved ? "fill-current" : ""} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Distraction-Free Focus Quote Modal */}
      {focusSaying && (
        <FocusQuoteModal
          key={focusSaying.id}
          saying={focusSaying}
          sayings={filteredSayings.length > 0 ? filteredSayings : SAYINGS}
          author={authorMap.get(focusSaying.authorId)}
          lang={lang}
          bilingual={bilingual}
          onToggleBilingual={() => setBilingual((b) => !b)}
          fontSize={fontSize}
          onChangeFontSize={onChangeFontSize}
          isSaved={bookmarks.has(`saying:${focusSaying.id}`)}
          onToggleBookmark={() => onToggleBookmark(`saying:${focusSaying.id}`)}
          isSpeaking={speakingId === focusSaying.id}
          onToggleSpeak={() =>
            handleToggleSpeak(
              focusSaying.id,
              isAr ? focusSaying.quoteAr : focusSaying.quoteEn,
              isAr ? "ar" : "en",
            )
          }
          onCopy={() => {
            const sAuthor = authorMap.get(focusSaying.authorId);
            const payload = `"${isAr ? focusSaying.quoteAr : focusSaying.quoteEn}"\n— ${
              isAr ? sAuthor?.nameAr : sAuthor?.nameEn
            } (${isAr ? focusSaying.sourceAr : focusSaying.sourceEn}, ${focusSaying.year})`;
            onCopyText(payload, focusSaying.id);
          }}
          copied={copiedId === focusSaying.id}
          onSelectSaying={(nextId) => {
            stopSpeaking();
            setFocusSayingId(nextId);
          }}
          onSelectAuthor={onSelectAuthor}
          onClose={() => setFocusSayingId(null)}
          commandPaletteOpen={commandPaletteOpen}
        />
      )}

      {/* Distraction-Free Focus Reading Modal */}
      {focusPoem && (
        <FocusPoemModal
          key={focusPoem.id}
          poem={focusPoem}
          poems={filteredPoems.length > 0 ? filteredPoems : POEMS}
          author={authorMap.get(focusPoem.authorId)}
          lang={lang}
          bilingual={bilingual}
          onToggleBilingual={() => setBilingual((b) => !b)}
          fontSize={fontSize}
          onChangeFontSize={onChangeFontSize}
          isSaved={bookmarks.has(`poem:${focusPoem.id}`)}
          onToggleBookmark={() => onToggleBookmark(`poem:${focusPoem.id}`)}
          isSpeaking={speakingId === focusPoem.id}
          onToggleSpeak={() =>
            handleToggleSpeak(
              focusPoem.id,
              isAr ? focusPoem.stanzasAr.join("\n") : focusPoem.stanzasEn.join("\n"),
              isAr ? "ar" : "en",
            )
          }
          onCopy={() => {
            const pAuthor = authorMap.get(focusPoem.authorId);
            const payload = isAr
              ? `${focusPoem.titleAr} — ${pAuthor?.nameAr ?? ""}\n\n${focusPoem.stanzasAr.join("\n\n")}`
              : `${focusPoem.titleEn} — ${pAuthor?.nameEn ?? ""}\n\n${focusPoem.stanzasEn.join("\n\n")}\n\n${focusPoem.stanzasAr.join("\n\n")}`;
            onCopyText(payload, focusPoem.id);
          }}
          copied={copiedId === focusPoem.id}
          onSelectPoem={(nextId) => {
            stopSpeaking();
            setSelectedPoemId(nextId);
            setFocusPoemId(nextId);
          }}
          onClose={() => setFocusPoemId(null)}
          commandPaletteOpen={commandPaletteOpen}
        />
      )}
    </div>
  );
}
