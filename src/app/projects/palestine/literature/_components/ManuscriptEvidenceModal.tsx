"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Landmark,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  getCommonsFileUrl,
  getCommonsImageUrl,
  type AncientMentionEntry,
  type EvidenceProvenance,
} from "../_data/ancientMentionsData";
import type { LitLang } from "../_data/poetryAndVoicesData";

interface ManuscriptEvidenceModalProps {
  entry: AncientMentionEntry | null;
  entries: AncientMentionEntry[];
  onClose: () => void;
  onSelectEntry: (entry: AncientMentionEntry) => void;
  onOpenPdf?: (page: number) => void;
  lang: LitLang;
  commandPaletteOpen?: boolean;
}

export function renderHighlightedPassage(passage: string, highlight: string) {
  if (!highlight) return passage;
  const idx = passage.indexOf(highlight);
  if (idx === -1) return passage;
  const before = passage.slice(0, idx);
  const match = passage.slice(idx, idx + highlight.length);
  const after = passage.slice(idx + highlight.length);
  return (
    <>
      {before}
      <mark
        className="rounded px-1.5 py-0.5 font-bold"
        style={{
          background: "rgba(232, 190, 104, 0.28)",
          color: "var(--diwan-gold)",
          boxShadow: "0 0 0 1px rgba(232, 190, 104, 0.55)",
        }}
      >
        {match}
      </mark>
      {after}
    </>
  );
}

export function getProvenanceStyle(provenance: EvidenceProvenance) {
  if (provenance === "direct-plate") {
    return {
      bg: "var(--diwan-olive-soft)",
      border: "rgba(138, 176, 112, 0.45)",
      color: "var(--diwan-olive)",
      labelEn: "Direct Plate",
      labelAr: "لوحة / مسح مباشر",
    };
  }
  if (provenance === "manuscript-witness") {
    return {
      bg: "var(--diwan-gold-soft)",
      border: "rgba(232, 190, 104, 0.45)",
      color: "var(--diwan-gold)",
      labelEn: "Manuscript Witness",
      labelAr: "شاهد مخطوط / طبعة",
    };
  }
  return {
    bg: "var(--diwan-crimson-soft)",
    border: "rgba(240, 86, 98, 0.38)",
    color: "var(--diwan-crimson)",
    labelEn: "Contemporary Witness",
    labelAr: "شاهد تاريخي معاصر",
  };
}

export function ManuscriptEvidenceModal({
  entry,
  entries,
  onClose,
  onSelectEntry,
  onOpenPdf,
  lang,
  commandPaletteOpen = false,
}: ManuscriptEvidenceModalProps) {
  const isAr = lang === "ar";
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [activePlate, setActivePlate] = useState<"primary" | "secondary">("primary");
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [imgStatus, setImgStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [retryToken, setRetryToken] = useState(0);

  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);

  const candidates = useMemo(() => {
    if (!entry) return [];
    if (activePlate === "secondary" && entry.secondaryLocalImageUrl) {
      return [entry.secondaryLocalImageUrl];
    }
    const list: string[] = [];
    if (entry.localImageUrl) list.push(entry.localImageUrl);
    if (entry.commonsFile) list.push(getCommonsImageUrl(entry.commonsFile, 1600));
    if (entry.fallbackCommonsFile) list.push(getCommonsImageUrl(entry.fallbackCommonsFile, 1600));
    return list;
  }, [entry, activePlate]);

  const activeSrc = candidates[candidateIdx] ?? null;
  const activeIndex = entry ? entries.findIndex((e) => e.id === entry.id) : -1;
  const prevEntry = activeIndex > 0 ? entries[activeIndex - 1] : null;
  const nextEntry = activeIndex >= 0 && activeIndex < entries.length - 1 ? entries[activeIndex + 1] : null;

  const resetTransform = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleSelectPlate = useCallback((plate: "primary" | "secondary") => {
    setActivePlate(plate);
    setCandidateIdx(0);
    setImgStatus("loading");
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleNavigateEntry = useCallback(
    (target: AncientMentionEntry | null) => {
      if (!target) return;
      setActivePlate("primary");
      setCandidateIdx(0);
      setImgStatus("loading");
      setZoom(1);
      setRotation(0);
      setOffset({ x: 0, y: 0 });
      onSelectEntry(target);
    },
    [onSelectEntry],
  );

  // Body scroll lock & keyboard navigation (guarded against command palette and form inputs)
  useEffect(() => {
    if (!entry) return;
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
      } else if (e.key === "ArrowLeft") {
        handleNavigateEntry(isAr ? nextEntry : prevEntry);
      } else if (e.key === "ArrowRight") {
        handleNavigateEntry(isAr ? prevEntry : nextEntry);
      } else if (e.key === "+" || e.key === "=") {
        setZoom((z) => Math.min(5, Number((z + 0.5).toFixed(2))));
      } else if (e.key === "-") {
        setZoom((z) => {
          const nz = Math.max(1, Number((z - 0.5).toFixed(2)));
          if (nz === 1) setOffset({ x: 0, y: 0 });
          return nz;
        });
      } else if (e.key === "0") {
        resetTransform();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [commandPaletteOpen, entry, handleNavigateEntry, isAr, nextEntry, onClose, prevEntry, resetTransform]);

  // Non-passive wheel zoom
  useEffect(() => {
    const el = viewerRef.current;
    if (!el || !entry) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      setZoom((z) => {
        const next = Math.min(5, Math.max(1, Number((z + delta).toFixed(2))));
        if (next === 1) setOffset({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [entry]);

  if (!entry) return null;

  const provenanceStyle = getProvenanceStyle(entry.evidenceProvenance);
  const hasSecondaryPlate = Boolean(entry.secondaryLocalImageUrl);

  const handleImgError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((i) => i + 1);
      setImgStatus("loading");
    } else {
      setImgStatus("error");
    }
  };

  const handleRetry = () => {
    setCandidateIdx(0);
    setImgStatus("loading");
    setRetryToken((n) => n + 1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    setOffset({
      x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const directCommonsUrl = entry.commonsFile
    ? getCommonsFileUrl(entry.commonsFile)
    : entry.fallbackCommonsFile
      ? getCommonsFileUrl(entry.fallbackCommonsFile)
      : null;

  return (
    <div
      className="fixed inset-0 z-[82] flex items-center justify-center bg-black/88 backdrop-blur-md p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? entry.workAr : entry.workEn}
      onClick={onClose}
    >
      <div
        className="flex h-[94dvh] w-full max-w-[1380px] flex-col lg:flex-row overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          background: "var(--diwan-surface)",
          borderColor: "var(--diwan-border-strong)",
          color: "var(--diwan-ink)",
        }}
        dir={isAr ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left/Top: Deep-Zoom Evidence Viewer */}
        <div className="relative flex flex-1 min-h-[42dvh] lg:min-h-0 flex-col bg-[#0b0908]">
          {/* Viewer Toolbar */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b z-10"
            style={{
              background: "rgba(18, 13, 12, 0.94)",
              borderColor: "var(--diwan-border)",
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                disabled={!prevEntry}
                onClick={() => handleNavigateEntry(prevEntry)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "الوثيقة السابقة" : "Previous source"}
              >
                <ChevronLeft size={15} className={isAr ? "rotate-180" : ""} />
              </button>
              <span className="text-[11px] diwan-mono px-1.5 whitespace-nowrap" style={{ color: "var(--diwan-gold)" }}>
                {activeIndex + 1} / {entries.length}
              </span>
              <button
                type="button"
                disabled={!nextEntry}
                onClick={() => handleNavigateEntry(nextEntry)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "الوثيقة التالية" : "Next source"}
              >
                <ChevronRight size={15} className={isAr ? "rotate-180" : ""} />
              </button>
            </div>

            {hasSecondaryPlate && (
              <div className="flex items-center gap-1 rounded-lg border p-0.5" style={{ borderColor: "var(--diwan-border)", background: "var(--diwan-bg)" }}>
                <button
                  type="button"
                  onClick={() => handleSelectPlate("primary")}
                  className="rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  style={
                    activePlate === "primary"
                      ? { background: "var(--diwan-crimson-solid)", color: "#FFFDF9" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  {isAr ? "ص 143" : "p. 143"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectPlate("secondary")}
                  className="rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  style={
                    activePlate === "secondary"
                      ? { background: "var(--diwan-crimson-solid)", color: "#FFFDF9" }
                      : { color: "var(--diwan-ink-muted)" }
                  }
                >
                  {isAr ? "ص 149" : "p. 149"}
                </button>
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setZoom((z) => {
                    const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                    if (next === 1) setOffset({ x: 0, y: 0 });
                    return next;
                  });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "تصغير" : "Zoom out"}
              >
                <ZoomOut size={14} />
              </button>
              <span className="text-[11px] diwan-mono w-10 text-center" style={{ color: "var(--diwan-ink-soft)" }}>
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(5, Number((z + 0.5).toFixed(2))))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "تكبير" : "Zoom in"}
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "تدوير 90 درجة" : "Rotate 90 degrees"}
                title={isAr ? "تدوير" : "Rotate"}
              >
                <RotateCw size={14} />
              </button>
              <button
                type="button"
                onClick={resetTransform}
                className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "إعادة الضبط" : "Reset view"}
                title={isAr ? "إعادة الضبط" : "Reset"}
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ms-1"
                style={{
                  background: "var(--diwan-crimson-solid)",
                  borderColor: "var(--diwan-gold)",
                  color: "#FFFDF9",
                }}
                aria-label={isAr ? "إغلاق" : "Close"}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Interactive Pan & Zoom Canvas */}
          <div
            ref={viewerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none touch-none ${
              zoom > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
            }`}
            onDoubleClick={() => {
              if (zoom > 1) resetTransform();
              else setZoom(2.2);
            }}
          >
            {imgStatus === "loading" && activeSrc && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="flex items-center gap-2 rounded-full border px-4 py-2 text-xs diwan-mono" style={{ borderColor: "var(--diwan-border)", background: "rgba(18,13,12,0.85)", color: "var(--diwan-gold)" }}>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>{isAr ? "جارٍ تحميل صورة الوثيقة..." : "Loading primary-source plate..."}</span>
                </div>
              </div>
            )}

            {activeSrc && imgStatus !== "error" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${entry.id}-${activePlate}-${candidateIdx}-${retryToken}`}
                src={activeSrc}
                alt={isAr ? entry.imageCaptionAr : entry.imageCaptionEn}
                referrerPolicy="no-referrer"
                draggable={false}
                onLoad={() => setImgStatus("loaded")}
                onError={handleImgError}
                className="max-h-full max-w-full object-contain transition-transform duration-100"
                style={{
                  opacity: imgStatus === "loaded" ? 1 : 0,
                  transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                }}
              />
            ) : (
              <div className="max-w-sm rounded-2xl border p-6 text-center space-y-3" style={{ borderColor: "var(--diwan-border)", background: "var(--diwan-surface)" }}>
                <Landmark size={24} className="mx-auto" style={{ color: "var(--diwan-gold)" }} />
                <p className="text-xs leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
                  {isAr
                    ? "تعذّر تحميل صورة الوثيقة حالياً (قد يكون المصدر الخارجي بطيئاً أو محجوباً في شبكتك)."
                    : "Could not load this plate image right now. You can retry or inspect the original source directly on Wikimedia Commons."}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="diwan-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw size={12} />
                    <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
                  </button>
                  {directCommonsUrl && (
                    <a
                      href={directCommonsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="diwan-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <ExternalLink size={12} />
                      <span>Wikimedia Commons</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Subtle pan hint */}
            {imgStatus === "loaded" && (
              <div
                className="absolute bottom-2.5 inset-x-0 mx-auto w-fit rounded-full border px-3 py-1 text-[10px] diwan-mono pointer-events-none"
                style={{
                  background: "rgba(12, 9, 8, 0.78)",
                  borderColor: "rgba(232, 190, 104, 0.25)",
                  color: "#dfd3c3",
                }}
              >
                {hasSecondaryPlate
                  ? activePlate === "primary"
                    ? isAr
                      ? entry.localImageLabelAr ?? "ص 143 — الرملة وفلسطين"
                      : entry.localImageLabelEn ?? "Page 143 — Ar-Ramla & Filastin"
                    : isAr
                      ? entry.secondaryLocalImageLabelAr ?? "ص 149 — يافا وغزة ونابلس"
                      : entry.secondaryLocalImageLabelEn ?? "Page 149 — Jaffa, Gaza & Nablus"
                  : isAr
                    ? "مرّر العجلة للتكبير · اسحب للتحريك · نقر مزدوج"
                    : "Scroll to zoom · Drag to pan · Double-click"}
              </div>
            )}
          </div>
        </div>

        {/* Right/Bottom: Scholarly Verification Panel */}
        <aside
          className="flex w-full lg:w-[410px] shrink-0 flex-col border-t lg:border-t-0 lg:border-s overflow-y-auto max-h-[50dvh] lg:max-h-none"
          style={{
            background: "var(--diwan-surface)",
            borderColor: "var(--diwan-border)",
          }}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {/* Top header & desktop close */}
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] diwan-mono font-bold"
                    style={{ background: "var(--diwan-crimson-soft)", color: "var(--diwan-crimson)" }}
                  >
                    {isAr ? entry.dateLabelAr : entry.dateLabelEn}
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
                    <span>{isAr ? provenanceStyle.labelAr : provenanceStyle.labelEn}</span>
                  </span>
                </div>
                <h2 className="diwan-serif text-xl sm:text-2xl font-bold leading-snug" style={{ color: "var(--diwan-ink)" }}>
                  {isAr ? entry.authorAr : entry.authorEn}
                </h2>
                <p className="text-sm italic" style={{ color: "var(--diwan-gold)" }}>
                  {isAr ? entry.workAr : entry.workEn}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                style={{
                  background: "var(--diwan-surface-alt)",
                  borderColor: "var(--diwan-border)",
                  color: "var(--diwan-ink)",
                }}
                aria-label={isAr ? "إغلاق" : "Close modal"}
              >
                <X size={15} />
              </button>
            </div>

            {/* Verbatim original-language passage */}
            <div
              className="rounded-xl border p-3.5 space-y-1.5"
              style={{
                background: "var(--diwan-bg)",
                borderColor: "var(--diwan-border-strong)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-gold)" }}>
                  {isAr ? `النص الأصلي (${entry.originalScriptLabel})` : `Verbatim Original (${entry.originalScriptLabel})`}
                </span>
                <span className="text-[10px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                  {entry.originalTerm}
                </span>
              </div>
              <p
                dir={entry.originalTextDir ?? "ltr"}
                className={`text-sm leading-relaxed break-words ${
                  entry.originalTextDir === "rtl" ? "diwan-arabic text-base leading-loose" : "diwan-serif"
                }`}
                style={{ color: "var(--diwan-ink)" }}
              >
                {renderHighlightedPassage(entry.originalTextPassage, entry.originalTextHighlight)}
              </p>
            </div>

            {/* Translation */}
            <div className="space-y-1">
              <div className="text-[10px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? "الترجمة العربية" : "English Translation"}
              </div>
              <p
                className={`text-xs sm:text-sm leading-relaxed ${isAr ? "diwan-arabic text-base leading-loose" : "italic"}`}
                style={{ color: "var(--diwan-ink-soft)" }}
              >
                {isAr ? entry.excerptAr : entry.excerptEn}
              </p>
            </div>

            {/* Provenance caption */}
            <div
              className="rounded-xl border p-3 space-y-1.5 text-xs leading-relaxed"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
            >
              <div className="font-semibold" style={{ color: "var(--diwan-ink)" }}>
                {isAr ? entry.evidenceTypeAr : entry.evidenceTypeEn}
              </div>
              <p>{isAr ? entry.imageCaptionAr : entry.imageCaptionEn}</p>
            </div>

            {/* Repository & citation */}
            <div className="space-y-1 text-xs">
              <div className="text-[10px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? "المستودع / الأرشيف الحافظ" : "Holding Repository & Citation"}
              </div>
              <p className="font-medium" style={{ color: "var(--diwan-ink)" }}>
                {isAr ? entry.archiveRepositoryAr : entry.archiveRepositoryEn}
              </p>
              <p className="text-[11px] diwan-mono" style={{ color: "var(--diwan-ink-muted)" }}>
                {entry.citation}
              </p>
            </div>

            {/* Significance */}
            <div className="space-y-1 text-xs leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
              <div className="text-[10px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? "الأهمية التاريخية" : "Historical Significance"}
              </div>
              <p>{isAr ? entry.significanceAr : entry.significanceEn}</p>
            </div>

            {/* Action / Verification Links */}
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--diwan-border)" }}>
              {entry.pdfPageJump && onOpenPdf && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPdf(activePlate === "secondary" ? 149 : (entry.pdfPageJump ?? 143));
                  }}
                  className="diwan-btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <FileText size={14} />
                  <span>
                    {isAr
                      ? `افتح صفحة ${activePlate === "secondary" ? 149 : entry.pdfPageJump} في عارض PDF الكامل`
                      : `Read p. ${activePlate === "secondary" ? 149 : entry.pdfPageJump} in Full PDF Reader`}
                  </span>
                </button>
              )}

              <div className="flex flex-wrap gap-2">
                {entry.verificationLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="diwan-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                  >
                    <ExternalLink size={12} style={{ color: "var(--diwan-gold)" }} />
                    <span>{isAr ? link.labelAr : link.labelEn}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
