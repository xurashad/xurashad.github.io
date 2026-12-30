"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Landmark,
  LayoutGrid,
  List,
  Map,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ANCIENT_MENTIONS,
  getEntryEvidenceCandidates,
  type AncientEraId,
  type AncientMentionEntry,
  type DocumentMedium,
} from "../_data/ancientMentionsData";
import type { LitLang } from "../_data/poetryAndVoicesData";
import {
  getProvenanceStyle,
  ManuscriptEvidenceModal,
  renderHighlightedPassage,
} from "./ManuscriptEvidenceModal";

interface AncientScrollsViewProps {
  lang: LitLang;
  highlightedScrollId: string | null;
  onClearHighlight: () => void;
  bookmarks: Set<string>;
  onToggleBookmark: (id: string) => void;
  onOpenPdf: (page: number) => void;
  onCopyText: (text: string, id: string) => void;
  copiedId: string | null;
  commandPaletteOpen?: boolean;
}

const ERA_FILTERS: Array<{ id: "all" | "historia" | AncientEraId; labelEn: string; labelAr: string }> = [
  { id: "all", labelEn: "All Sources", labelAr: "جميع المصادر" },
  { id: "historia", labelEn: "Historia Palaestinae Core", labelAr: "مختارات Historia Palaestinae" },
  { id: "bronze-iron", labelEn: "Bronze & Iron Age", labelAr: "البرونزي والحديدي" },
  { id: "classical", labelEn: "Classical Antiquity", labelAr: "العصر الكلاسيكي" },
  { id: "byzantine", labelEn: "Byzantine", labelAr: "العصر البيزنطي" },
  { id: "islamic", labelEn: "Classical Islamic", labelAr: "العصر الإسلامي" },
  { id: "early-modern", labelEn: "Early Modern", labelAr: "العصر الحديث المبكر" },
];

const MEDIUM_FILTERS: Array<"all" | DocumentMedium> = [
  "all",
  "Stone Inscription",
  "Papyrus Scroll",
  "Cuneiform",
  "Classical Manuscript",
  "Arabic Geography",
  "Early Print",
];

const MEDIUM_LABELS_AR: Record<DocumentMedium, string> = {
  "Stone Inscription": "نقش حجري",
  "Papyrus Scroll": "بردية / لفافة",
  Cuneiform: "كتابة مسمارية",
  "Classical Manuscript": "مخطوط كلاسيكي",
  "Arabic Geography": "جغرافيا عربية",
  "Early Print": "مطبوع مبكر",
};

interface ScrollEvidenceThumbnailProps {
  entry: AncientMentionEntry;
  isAr: boolean;
  onInspect: () => void;
  aspectClass?: string;
}

function ScrollEvidenceThumbnail({
  entry,
  isAr,
  onInspect,
  aspectClass = "aspect-[4/3]",
}: ScrollEvidenceThumbnailProps) {
  const candidates = useMemo(() => getEntryEvidenceCandidates(entry, 720), [entry]);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [retryCount, setRetryCount] = useState(0);
  const provenanceStyle = getProvenanceStyle(entry.evidenceProvenance);

  const src = candidates[candidateIdx] ?? null;

  const handleError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((i) => i + 1);
      setStatus("loading");
    } else {
      setStatus("error");
    }
  };

  const handleRetry = () => {
    setCandidateIdx(0);
    setStatus("loading");
    setRetryCount((n) => n + 1);
  };

  return (
    <div
      className={`group relative ${aspectClass} w-full overflow-hidden rounded-xl border`}
      style={{
        background: "#120e0c",
        borderColor: "var(--diwan-border-strong)",
      }}
    >
      {status === "error" || !src ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
          <Landmark size={20} style={{ color: "var(--diwan-gold)" }} />
          <span className="text-[10px] leading-snug" style={{ color: "var(--diwan-ink-muted)" }}>
            {isAr ? "تعذّر تحميل اللوحة مؤقتاً" : "Plate preview unavailable"}
          </span>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-gold)",
            }}
          >
            <RefreshCw size={10} />
            <span>{isAr ? "إعادة" : "Retry"}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onInspect}
          className="relative block h-full w-full cursor-zoom-in text-start focus-visible:outline-2 focus-visible:outline-[var(--diwan-gold)]"
          aria-label={
            isAr
              ? `فحص صورة الوثيقة: ${entry.workAr}`
              : `Inspect primary-source plate: ${entry.workEn}`
          }
        >
          {status === "loading" && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#181311]">
              <RefreshCw size={16} className="animate-spin opacity-50" style={{ color: "var(--diwan-gold)" }} />
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`${entry.id}-${candidateIdx}-${retryCount}`}
            src={src}
            alt={isAr ? entry.imageCaptionAr : entry.imageCaptionEn}
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => setStatus("loaded")}
            onError={handleError}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            style={{ opacity: status === "loaded" ? 1 : 0 }}
          />
          {/* Bottom gradient & inspect pill */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5"
            style={{
              background:
                "linear-gradient(180deg, transparent 0%, rgba(12, 9, 8, 0.72) 55%, rgba(12, 9, 8, 0.92) 100%)",
            }}
          >
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] diwan-mono font-semibold"
              style={{
                background: "rgba(18, 13, 12, 0.84)",
                borderColor: provenanceStyle.border,
                color: provenanceStyle.color,
              }}
            >
              <ShieldCheck size={9} />
              <span className="truncate max-w-[130px]">
                {isAr ? provenanceStyle.labelAr : provenanceStyle.labelEn}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/75 border border-[#e8be68]/45 px-2 py-0.5 text-[10px] font-semibold text-[#f5efe6] transition-colors group-hover:bg-[#a8202a]">
              <Eye size={10} />
              <span>{isAr ? "فحص" : "Zoom"}</span>
            </span>
          </div>
          {entry.secondaryLocalImageUrl && (
            <span className="pointer-events-none absolute top-2 end-2 rounded-full bg-[#a8202a]/90 border border-[#e8be68]/50 px-2 py-0.5 text-[9px] diwan-mono font-bold text-[#fffdf9]">
              {isAr ? "لوحتان" : "2 Scans"}
            </span>
          )}
        </button>
      )}
    </div>
  );
}

export function AncientScrollsView({
  lang,
  highlightedScrollId,
  onClearHighlight,
  bookmarks,
  onToggleBookmark,
  onOpenPdf,
  onCopyText,
  copiedId,
  commandPaletteOpen = false,
}: AncientScrollsViewProps) {
  const isAr = lang === "ar";
  const [era, setEra] = useState<"all" | "historia" | AncientEraId>("all");
  const [medium, setMedium] = useState<"all" | DocumentMedium>("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"archive" | "gallery">("archive");
  const [expandedId, setExpandedId] = useState<string | null>(highlightedScrollId);
  const [activeEvidence, setActiveEvidence] = useState<AncientMentionEntry | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!highlightedScrollId) return;
    const t = window.setTimeout(() => {
      cardRefs.current[highlightedScrollId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 80);
    return () => window.clearTimeout(t);
  }, [highlightedScrollId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ANCIENT_MENTIONS.filter((m) => {
      if (era === "historia" && !m.historiaPalaestinaeRef) return false;
      if (era !== "all" && era !== "historia" && m.era !== era) return false;
      if (medium !== "all" && m.medium !== medium) return false;
      if (savedOnly && !bookmarks.has(`scroll:${m.id}`)) return false;
      if (!q) return true;
      const blob =
        `${m.authorEn} ${m.authorAr} ${m.workEn} ${m.workAr} ${m.originalTerm} ${m.civilizationEn} ${m.civilizationAr} ${m.excerptEn} ${m.excerptAr} ${m.originalTextPassage} ${m.archiveRepositoryEn} ${m.archiveRepositoryAr} ${m.citation}`.toLowerCase();
      return blob.includes(q);
    });
  }, [bookmarks, era, medium, query, savedOnly]);

  const resetAll = () => {
    setEra("all");
    setMedium("all");
    setSavedOnly(false);
    setQuery("");
    if (highlightedScrollId) onClearHighlight();
  };

  const directPlateCount = useMemo(
    () => ANCIENT_MENTIONS.filter((m) => m.evidenceProvenance === "direct-plate").length,
    [],
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-[0.2em]"
            style={{ color: "var(--diwan-olive)" }}
          >
            <ScrollText size={12} />
            {isAr ? "الأرشيف التوثيقي القديم" : "Primary-Source Documentary Archive"}
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] diwan-mono font-semibold"
            style={{
              background: "var(--diwan-olive-soft)",
              borderColor: "rgba(138, 176, 112, 0.35)",
              color: "var(--diwan-olive)",
            }}
          >
            <ShieldCheck size={10} />
            {isAr
              ? `23/23 موثقة بصور وشواهد · ${directPlateCount} لوحة مباشرة`
              : `23/23 Illustrated Evidence · ${directPlateCount} Direct Plates`}
          </span>
        </div>
        <h1 className="diwan-serif text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "var(--diwan-ink)" }}>
          {isAr ? "المخطوطات والنقوش والذكر القديم لفلسطين" : "Ancient Scrolls & Mentions of Palestine"}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
          {isAr
            ? "23 مصدراً أولياً مرتباً زمنياً ومرفقاً بصور النقوش والمخطوطات والبرديات والعملات ونسخ الكتاب المستضاف (أحسن التقاسيم للمقدسي ص 143 و149)، مع النص الأصلي المُبرز وروابط التحقق المؤسسية."
            : "23 chronological primary sources backed by museum plates, manuscript folios, papyri, coins, and local scans of al-Muqaddasi (pp. 143 & 149)—each paired with verbatim original-language passages and institutional verification links."}
        </p>
      </header>

      {/* Filters & View Mode Switch */}
      <div className="diwan-card rounded-2xl p-4 space-y-3">
        <div className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {ERA_FILTERS.map((f) => {
            const active = era === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setEra(f.id);
                  if (highlightedScrollId) onClearHighlight();
                }}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        background: f.id === "historia" ? "var(--diwan-gold-soft)" : "var(--diwan-crimson-solid)",
                        borderColor: "var(--diwan-gold)",
                        color: f.id === "historia" ? "var(--diwan-gold)" : "#FFFDF9",
                      }
                    : {
                        background: "var(--diwan-surface-alt)",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-soft)",
                      }
                }
              >
                {f.id === "historia" && <Sparkles size={11} />}
                <span>{isAr ? f.labelAr : f.labelEn}</span>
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
              placeholder={
                isAr
                  ? "ابحث في المؤلف، النقش، المتحف، أو اللفظ القديم..."
                  : "Search author, plate, archive, Peleset, Palaestina..."
              }
              className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
              style={{ color: "var(--diwan-ink)" }}
            />
          </div>

          <select
            value={medium}
            onChange={(e) => setMedium(e.target.value as "all" | DocumentMedium)}
            className="rounded-xl border px-3 py-2 text-xs font-medium outline-none cursor-pointer"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
              color: "var(--diwan-ink)",
            }}
            aria-label={isAr ? "تصفية حسب نوع الوثيقة" : "Filter by document medium"}
          >
            {MEDIUM_FILTERS.map((med) => (
              <option key={med} value={med}>
                {med === "all" ? (isAr ? "جميع الوسائط" : "All Media") : isAr ? MEDIUM_LABELS_AR[med] : med}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSavedOnly((s) => !s)}
            className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              background: savedOnly ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
              borderColor: savedOnly ? "var(--diwan-gold)" : "var(--diwan-border)",
              color: savedOnly ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
            }}
          >
            <Bookmark size={12} className={savedOnly ? "fill-current" : ""} />
            <span>{isAr ? "المحفوظات" : "Saved"}</span>
          </button>

          {/* Detailed Archive vs Evidence Gallery toggle */}
          <div
            className="inline-flex items-center rounded-xl border p-0.5"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
            }}
            role="group"
            aria-label={isAr ? "نمط العرض" : "View layout"}
          >
            <button
              type="button"
              onClick={() => setViewMode("archive")}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
              style={
                viewMode === "archive"
                  ? { background: "var(--diwan-crimson-solid)", color: "#FFFDF9" }
                  : { color: "var(--diwan-ink-muted)" }
              }
            >
              <List size={12} />
              <span>{isAr ? "أرشيف مفصل" : "Detailed Archive"}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("gallery")}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
              style={
                viewMode === "gallery"
                  ? { background: "var(--diwan-crimson-solid)", color: "#FFFDF9" }
                  : { color: "var(--diwan-ink-muted)" }
              }
            >
              <LayoutGrid size={12} />
              <span>{isAr ? "معرض الشواهد" : "Evidence Gallery"}</span>
            </button>
          </div>

          <span className="text-[11px] diwan-mono px-1.5" style={{ color: "var(--diwan-ink-muted)" }}>
            {filtered.length} / {ANCIENT_MENTIONS.length}
          </span>
        </div>
      </div>

      {/* Provenance honesty note */}
      <div
        className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border px-4 py-2.5 text-[11px]"
        style={{
          background: "var(--diwan-surface-alt)",
          borderColor: "var(--diwan-border)",
          color: "var(--diwan-ink-soft)",
        }}
      >
        <span className="font-semibold" style={{ color: "var(--diwan-ink)" }}>
          {isAr ? "منهجية التوثيق:" : "Evidence Key:"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--diwan-olive)" }} />
          {isAr ? "لوحة / مسح مباشر من الأثر أو الكتاب" : "Direct Plate / Scan of artifact or hosted book"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--diwan-gold)" }} />
          {isAr ? "شاهد مخطوط أو طبعة أولى محفوظة" : "Surviving Manuscript or First-Edition Witness"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--diwan-crimson)" }} />
          {isAr ? "شاهد تاريخي معاصر (عملة، نقش، أو معلم)" : "Contemporary Witness (coin, relief, map, or monument)"}
        </span>
      </div>

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="diwan-card rounded-2xl p-10 text-center space-y-2">
          <ScrollText size={22} className="mx-auto" style={{ color: "var(--diwan-gold)" }} />
          <p className="text-sm font-semibold" style={{ color: "var(--diwan-ink)" }}>
            {isAr ? "لا توجد مصادر مطابقة للتصفية الحالية." : "No ancient sources match your current filters."}
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="diwan-btn-secondary mt-2 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {isAr ? "إعادة ضبط الفلاتر" : "Reset Filters"}
          </button>
        </div>
      )}

      {/* Evidence Gallery Grid View */}
      {filtered.length > 0 && viewMode === "gallery" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isSaved = bookmarks.has(`scroll:${item.id}`);
            return (
              <article
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                className="diwan-scroll-card diwan-card-hover flex flex-col rounded-2xl p-3.5 gap-3"
                style={
                  highlightedScrollId === item.id
                    ? { borderColor: "var(--diwan-gold)", boxShadow: "0 0 0 1px var(--diwan-gold)" }
                    : undefined
                }
              >
                <ScrollEvidenceThumbnail
                  entry={item}
                  isAr={isAr}
                  aspectClass="aspect-[4/3]"
                  onInspect={() => setActiveEvidence(item)}
                />

                <div className="flex flex-1 flex-col justify-between gap-2.5 px-0.5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] diwan-mono font-bold"
                        style={{ background: "var(--diwan-crimson-soft)", color: "var(--diwan-crimson)" }}
                      >
                        {isAr ? item.dateLabelAr : item.dateLabelEn}
                      </span>
                      <span className="text-[10px] diwan-mono font-semibold" style={{ color: "var(--diwan-gold)" }}>
                        {item.originalTerm}
                      </span>
                    </div>
                    <h2 className="diwan-serif text-lg font-bold leading-snug line-clamp-2" style={{ color: "var(--diwan-ink)" }}>
                      {isAr ? item.authorAr : item.authorEn} —{" "}
                      <span className="italic" style={{ color: "var(--diwan-gold)" }}>
                        {isAr ? item.workAr : item.workEn}
                      </span>
                    </h2>
                    <p
                      dir={item.originalTextDir ?? "ltr"}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-relaxed line-clamp-2 ${
                        item.originalTextDir === "rtl" ? "diwan-arabic text-xs" : "diwan-serif"
                      }`}
                      style={{
                        background: "var(--diwan-bg)",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-soft)",
                      }}
                    >
                      {renderHighlightedPassage(item.originalTextPassage, item.originalTextHighlight)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveEvidence(item)}
                      className="diwan-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold cursor-pointer flex-1 justify-center"
                    >
                      <Eye size={12} style={{ color: "var(--diwan-gold)" }} />
                      <span>{isAr ? "فحص اللوحة والنص" : "Inspect Plate"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(`scroll:${item.id}`)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                      style={{
                        background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                        borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                        color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
                      }}
                      aria-label={isSaved ? "Remove bookmark" : "Bookmark source"}
                    >
                      <Bookmark size={13} className={isSaved ? "fill-current" : ""} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detailed Chronological Archive View */}
      {filtered.length > 0 && viewMode === "archive" && (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isOpen = expandedId === item.id;
            const isSaved = bookmarks.has(`scroll:${item.id}`);
            const copyPayload = isAr
              ? `${item.authorAr} — ${item.workAr} (${item.dateLabelAr}، ${item.citation})\n«${item.excerptAr}»`
              : `${item.authorEn} — ${item.workEn} (${item.dateLabelEn}, ${item.citation})\n"${item.excerptEn}"`;
            const linksToMaps = item.id === "ptolemy-geographia-150ce" || item.id === "al-muqaddasi-985ce";
            const provenanceStyle = getProvenanceStyle(item.evidenceProvenance);

            return (
              <article
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                className="diwan-scroll-card rounded-2xl p-4 sm:p-6 space-y-4"
                style={
                  highlightedScrollId === item.id
                    ? { borderColor: "var(--diwan-gold)", boxShadow: "0 0 0 1px var(--diwan-gold)" }
                    : undefined
                }
              >
                <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
                  {/* Evidence Plate Thumbnail Column */}
                  <div className="space-y-2">
                    <ScrollEvidenceThumbnail
                      entry={item}
                      isAr={isAr}
                      aspectClass="aspect-[4/3]"
                      onInspect={() => setActiveEvidence(item)}
                    />
                    <p className="text-[11px] leading-snug px-0.5" style={{ color: "var(--diwan-ink-muted)" }}>
                      {isAr ? item.evidenceTypeAr : item.evidenceTypeEn}
                    </p>
                  </div>

                  {/* Documentary Content Column */}
                  <div className="space-y-3.5 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] diwan-mono font-bold"
                            style={{ background: "var(--diwan-crimson-soft)", color: "var(--diwan-crimson)" }}
                          >
                            {isAr ? item.dateLabelAr : item.dateLabelEn}
                          </span>
                          <span
                            className="rounded-full border px-2.5 py-0.5 text-[10px] diwan-mono"
                            style={{
                              background: "var(--diwan-surface-alt)",
                              borderColor: "var(--diwan-border)",
                              color: "var(--diwan-ink-muted)",
                            }}
                          >
                            {isAr ? MEDIUM_LABELS_AR[item.medium] : item.medium}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] diwan-mono font-semibold"
                            style={{
                              background: provenanceStyle.bg,
                              borderColor: provenanceStyle.border,
                              color: provenanceStyle.color,
                            }}
                          >
                            <ShieldCheck size={10} />
                            {isAr ? provenanceStyle.labelAr : provenanceStyle.labelEn}
                          </span>
                          {item.historiaPalaestinaeRef && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] diwan-mono font-semibold"
                              style={{
                                background: "var(--diwan-gold-soft)",
                                borderColor: "var(--diwan-border-strong)",
                                color: "var(--diwan-gold)",
                              }}
                            >
                              <Sparkles size={10} />
                              Historia Palaestinae
                            </span>
                          )}
                        </div>

                        <h2 className="diwan-serif text-2xl font-bold leading-snug" style={{ color: "var(--diwan-ink)" }}>
                          {isAr ? item.authorAr : item.authorEn} —{" "}
                          <span className="italic" style={{ color: "var(--diwan-gold)" }}>
                            {isAr ? item.workAr : item.workEn}
                          </span>
                        </h2>
                        <p className="text-xs diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                          {isAr ? item.civilizationAr : item.civilizationEn} · {item.citation}
                        </p>
                      </div>

                      {/* Original term script pill */}
                      <div
                        className="shrink-0 rounded-xl border px-3 py-2 text-start sm:text-end"
                        style={{
                          background: "var(--diwan-surface-alt)",
                          borderColor: "var(--diwan-border-strong)",
                        }}
                      >
                        <div className="text-[10px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-ink-muted)" }}>
                          {item.originalScriptLabel}
                        </div>
                        <div className="text-sm font-bold mt-0.5" style={{ color: "var(--diwan-gold)" }}>
                          {item.originalTerm}
                        </div>
                      </div>
                    </div>

                    {/* Verbatim Original-Language Evidence Box */}
                    <div
                      className="rounded-xl border p-3.5 space-y-1.5"
                      style={{
                        background: "var(--diwan-bg)",
                        borderColor: "var(--diwan-border-strong)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] diwan-mono uppercase tracking-wider font-semibold" style={{ color: "var(--diwan-gold)" }}>
                          {isAr
                            ? `النص الأصلي الموثق (${item.originalScriptLabel})`
                            : `Primary-Source Original Text (${item.originalScriptLabel})`}
                        </span>
                        <span className="text-[10px] diwan-mono truncate max-w-[300px]" style={{ color: "var(--diwan-ink-muted)" }}>
                          {isAr ? item.archiveRepositoryAr : item.archiveRepositoryEn}
                        </span>
                      </div>
                      <p
                        dir={item.originalTextDir ?? "ltr"}
                        className={`text-sm leading-relaxed break-words ${
                          item.originalTextDir === "rtl" ? "diwan-arabic text-base leading-loose" : "diwan-serif"
                        }`}
                        style={{ color: "var(--diwan-ink)" }}
                      >
                        {renderHighlightedPassage(item.originalTextPassage, item.originalTextHighlight)}
                      </p>
                    </div>

                    {/* Translated Excerpt */}
                    <blockquote
                      className="rounded-xl border-s-2 px-4 py-3 text-sm leading-relaxed"
                      style={{
                        background: "var(--diwan-surface-alt)",
                        borderInlineStartColor: "var(--diwan-olive)",
                        color: "var(--diwan-ink)",
                      }}
                    >
                      <p className={isAr ? "diwan-arabic text-base leading-loose" : "italic"}>
                        {isAr ? item.excerptAr : item.excerptEn}
                      </p>
                    </blockquote>

                    {/* Verification Links Row */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-ink-muted)" }}>
                        {isAr ? "تحقق من المصدر:" : "Verify Source:"}
                      </span>
                      {item.verificationLinks.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium transition-colors hover:border-[var(--diwan-gold)]"
                          style={{
                            background: "var(--diwan-surface-alt)",
                            borderColor: "var(--diwan-border)",
                            color: "var(--diwan-ink-soft)",
                          }}
                        >
                          <ExternalLink size={10} style={{ color: "var(--diwan-gold)" }} />
                          <span>{isAr ? link.labelAr : link.labelEn}</span>
                        </a>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveEvidence(item)}
                          className="diwan-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Eye size={13} style={{ color: "var(--diwan-gold)" }} />
                          <span>{isAr ? "تكبير اللوحة" : "Inspect Plate"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (highlightedScrollId === item.id && isOpen) onClearHighlight();
                            setExpandedId(isOpen ? null : item.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          style={{
                            background: "var(--diwan-surface-alt)",
                            borderColor: "var(--diwan-border)",
                            color: "var(--diwan-gold)",
                          }}
                        >
                          <span>{isAr ? "الأهمية والتعليق" : "Notes & Significance"}</span>
                          {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>

                        {item.pdfPageJump && (
                          <button
                            type="button"
                            onClick={() => onOpenPdf(item.pdfPageJump ?? 143)}
                            className="diwan-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <FileText size={13} />
                            <span>{isAr ? `اقرأ ص ${item.pdfPageJump} من PDF` : `Read p. ${item.pdfPageJump} in PDF`}</span>
                          </button>
                        )}

                        {linksToMaps && (
                          <Link
                            href="/projects/palestine/historical-maps?view=archive"
                            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--diwan-gold)]"
                            style={{
                              background: "var(--diwan-olive-soft)",
                              borderColor: "rgba(138,176,112,0.35)",
                              color: "var(--diwan-olive)",
                            }}
                          >
                            <Map size={13} />
                            <span>{isAr ? "شاهد في أطلس الخريطة" : "Open in Al-Kharita Atlas"}</span>
                          </Link>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCopyText(copyPayload, item.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer"
                          style={{
                            background: "var(--diwan-surface-alt)",
                            borderColor: "var(--diwan-border)",
                            color: "var(--diwan-ink-soft)",
                          }}
                        >
                          {copiedId === item.id ? <Check size={12} style={{ color: "var(--diwan-olive)" }} /> : <Copy size={12} />}
                          <span>{isAr ? "نسخ التوثيق" : "Cite"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(`scroll:${item.id}`)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                          style={{
                            background: isSaved ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                            borderColor: isSaved ? "var(--diwan-gold)" : "var(--diwan-border)",
                            color: isSaved ? "var(--diwan-gold)" : "var(--diwan-ink-muted)",
                          }}
                          aria-label={isSaved ? "Remove bookmark" : "Bookmark source"}
                        >
                          <Bookmark size={13} className={isSaved ? "fill-current" : ""} />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div
                        className="rounded-xl border p-4 space-y-2 text-xs sm:text-sm leading-relaxed"
                        style={{
                          background: "var(--diwan-bg)",
                          borderColor: "var(--diwan-border)",
                          color: "var(--diwan-ink-soft)",
                        }}
                      >
                        <p>{isAr ? item.significanceAr : item.significanceEn}</p>
                        <p className="text-[11px] pt-1 border-t" style={{ borderColor: "var(--diwan-border)", color: "var(--diwan-ink-muted)" }}>
                          <strong style={{ color: "var(--diwan-gold)" }}>{isAr ? "عن الصورة: " : "About this plate: "}</strong>
                          {isAr ? item.imageCaptionAr : item.imageCaptionEn}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Deep-Zoom Primary Source Evidence Modal */}
      {activeEvidence && (
        <ManuscriptEvidenceModal
          key={activeEvidence.id}
          entry={activeEvidence}
          entries={filtered.length > 0 ? filtered : ANCIENT_MENTIONS}
          onClose={() => setActiveEvidence(null)}
          onSelectEntry={setActiveEvidence}
          onOpenPdf={onOpenPdf}
          lang={lang}
          commandPaletteOpen={commandPaletteOpen}
        />
      )}
    </div>
  );
}
