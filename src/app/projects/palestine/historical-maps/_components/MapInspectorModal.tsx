"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  ExternalLink,
  Heart,
  Info,
  Loader2,
  Maximize2,
  RotateCcw,
  RotateCw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  getCommonsFileUrl,
  getCommonsImageUrl,
  type HistoricalMapEntry,
  type MapLang,
} from "../_data/historicalMapsData";

interface MapInspectorModalProps {
  map: HistoricalMapEntry;
  lang: MapLang;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCompareWith: (map: HistoricalMapEntry) => void;
  currentIndex: number;
  totalCount: number;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  commandPaletteOpen?: boolean;
}

const InspectorInner: React.FC<MapInspectorModalProps> = ({
  map,
  lang,
  onClose,
  onPrev,
  onNext,
  onCompareWith,
  currentIndex,
  totalCount,
  isFavorite = false,
  onToggleFavorite,
  commandPaletteOpen = false,
}) => {
  const isAr = lang === "ar";
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [crispInk, setCrispInk] = useState(false);
  const [showInfo, setShowInfo] = useState(true);
  const [srcIdx, setSrcIdx] = useState(0);
  const [imgStatus, setImgStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const candidates = [map.commonsFile, map.fallbackCommonsFile].filter(Boolean) as string[];
  const activeFile = candidates[Math.min(srcIdx, candidates.length - 1)];
  const fullImageUrl = `${getCommonsImageUrl(activeFile, 1800)}${
    attempt > 0 ? `&r=${attempt}` : ""
  }`;
  const filePageUrl = getCommonsFileUrl(map.commonsFile);

  const suggestedNorthRotation =
    map.orientation === "South" ? 180 : map.orientation === "East" ? 270 : 0;

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  }, []);

  const stepZoom = useCallback((delta: number) => {
    setZoom((z) => {
      const next = Math.max(1, Math.min(6, Number((z + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (commandPaletteOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        if (isAr) onNext();
        else onPrev();
      } else if (e.key === "ArrowRight") {
        if (isAr) onPrev();
        else onNext();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        stepZoom(0.5);
      } else if (e.key === "-") {
        e.preventDefault();
        stepZoom(-0.5);
      } else if (e.key === "0") {
        resetView();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [commandPaletteOpen, isAr, onClose, onNext, onPrev, resetView, stepZoom]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 0.35 : -0.35);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [stepZoom]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? map.titleAr : map.titleEn}
      dir={isAr ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex flex-col bg-[#110D0C]/95 backdrop-blur-md text-[#F5EFE6]"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[#3A2B26] bg-[#1B1412]/95">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="shrink-0 rounded-full bg-[#A8202A] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FFFDF9]">
            {isAr ? map.yearDisplayAr : map.yearDisplay}
          </span>
          <h2
            className={`truncate text-sm sm:text-base font-bold text-[#F5EFE6] ${
              isAr ? "pal-arabic-ui" : "pal-serif sm:text-lg"
            }`}
          >
            {isAr ? map.titleAr : map.titleEn}
          </h2>
          <span className="hidden md:inline-block shrink-0 font-mono text-[11px] text-[#A69582]">
            {currentIndex + 1} / {totalCount}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-full border border-[#3A2B26] bg-[#110D0C] p-0.5">
            <button
              type="button"
              onClick={() => stepZoom(-0.5)}
              disabled={zoom <= 1}
              aria-label={isAr ? "تصغير" : "Zoom out"}
              className="rounded-full p-1.5 text-[#D7CAB9] hover:bg-[#2A1F1B] hover:text-white disabled:opacity-35 transition"
            >
              <ZoomOut size={15} />
            </button>
            <span className="min-w-[44px] text-center font-mono text-[11px] font-semibold text-[#F2CC78]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => stepZoom(0.5)}
              disabled={zoom >= 6}
              aria-label={isAr ? "تكبير" : "Zoom in"}
              className="rounded-full p-1.5 text-[#D7CAB9] hover:bg-[#2A1F1B] hover:text-white disabled:opacity-35 transition"
            >
              <ZoomIn size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title={isAr ? "تدوير ٩٠ درجة" : "Rotate 90°"}
            aria-label={isAr ? "تدوير ٩٠ درجة" : "Rotate 90 degrees"}
            className="inline-flex items-center gap-1 rounded-full border border-[#3A2B26] bg-[#241B18] px-2.5 py-1.5 text-[11px] font-semibold text-[#D7CAB9] hover:border-[#E0B45A] hover:text-white transition"
          >
            <RotateCw size={14} />
            <span className="hidden sm:inline">{rotation}°</span>
          </button>

          <button
            type="button"
            onClick={() => setCrispInk((v) => !v)}
            title={isAr ? "تعزيز وضوح الحبر والخطوط" : "Enhance ink contrast"}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              crispInk
                ? "border-[#E0B45A] bg-[#E0B45A] text-[#1B1815]"
                : "border-[#3A2B26] bg-[#241B18] text-[#D7CAB9] hover:border-[#E0B45A]"
            }`}
          >
            <Sparkles size={13} />
            <span className="hidden md:inline">
              {isAr ? "وضوح الحبر" : "Crisp Ink"}
            </span>
          </button>

          <button
            type="button"
            onClick={resetView}
            title={isAr ? "إعادة ضبط العرض" : "Reset view"}
            className="rounded-full border border-[#3A2B26] bg-[#241B18] p-1.5 text-[#D7CAB9] hover:border-[#E0B45A] hover:text-white transition"
          >
            <RotateCcw size={14} />
          </button>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(map.id)}
              aria-label={isFavorite ? "Remove bookmark" : "Bookmark plate"}
              className={`rounded-full border p-1.5 transition cursor-pointer ${
                isFavorite
                  ? "border-[#E04550] bg-[#E04550]/20 text-[#F05662]"
                  : "border-[#3A2B26] bg-[#241B18] text-[#D7CAB9] hover:border-[#E04550]"
              }`}
            >
              <Heart size={14} className={isFavorite ? "fill-[#F05662]" : ""} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              showInfo
                ? "border-[#7CA064] bg-[#4A5D3F] text-[#FFFDF9]"
                : "border-[#3A2B26] bg-[#241B18] text-[#D7CAB9] hover:border-[#7CA064]"
            }`}
          >
            <Info size={14} />
            <span className="hidden sm:inline">
              {isAr ? "التفاصيل" : "Details"}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق العارض" : "Close inspector"}
            className="rounded-full border border-[#5C4338] bg-[#A8202A] p-1.5 text-white hover:bg-[#C62834] transition"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Interactive Canvas Area */}
        <div
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative flex-1 min-h-[280px] overflow-hidden bg-[#0E0A09] select-none flex items-center justify-center ${
            zoom > 1 ? "cursor-grab active:cursor-grabbing touch-none" : "cursor-zoom-in"
          }`}
          onDoubleClick={() => (zoom > 1 ? resetView() : stepZoom(1.5))}
        >
          {/* Non-North Orientation Helper Banner */}
          {suggestedNorthRotation !== 0 && rotation === 0 && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center gap-2 rounded-full border border-[#E0B45A]/55 bg-[#1B1412]/90 px-3.5 py-1.5 text-[11px] text-[#F5EFE6] shadow-lg backdrop-blur-md">
              <Compass size={13} className="text-[#F2CC78]" />
              <span>
                {isAr
                  ? `هذه الخريطة الأصلية موجّهة نحو ${
                      map.orientation === "South" ? "الجنوب" : "الشرق"
                    } للأعلى`
                  : `Original plate is oriented ${map.orientation}-up`}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRotation(suggestedNorthRotation);
                }}
                className="rounded-full bg-[#E0B45A] px-2.5 py-0.5 font-semibold text-[#1B1815] hover:bg-[#F2CC78] transition"
              >
                {isAr ? "تدوير للشمال" : "Rotate to North-Up"}
              </button>
            </div>
          )}

          {/* Loading Shimmer */}
          {imgStatus === "loading" && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#110D0C]/70">
              <Loader2 size={30} className="animate-spin text-[#E0B45A]" />
              <p className="text-xs font-mono text-[#D7CAB9]">
                {isAr
                  ? "جارٍ تحميل المسح الأرشيفي عالي الدقة..."
                  : "Loading high-resolution archival plate..."}
              </p>
            </div>
          )}

          {/* Error Fallback */}
          {imgStatus === "error" ? (
            <div className="z-10 max-w-md rounded-2xl border border-[#5C4338] bg-[#1B1412] p-6 text-center space-y-3 mx-4">
              <Compass size={32} className="mx-auto text-[#E0B45A]" />
              <h3 className="pal-serif text-xl font-bold text-[#F5EFE6]">
                {isAr ? "تعذّر تحميل المعاينة المباشرة" : "Direct Preview Unavailable"}
              </h3>
              <p className="text-xs text-[#D7CAB9] leading-relaxed">
                {isAr
                  ? "يمكنك فتح الملف الأصلي عالي الدقة مباشرةً من المصدر الأرشيفي أدناه."
                  : "The remote archive server throttled this preview. Open the full-resolution original plate directly from its institutional source below."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImgStatus("loading");
                    setSrcIdx(0);
                    setAttempt((a) => a + 1);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E0B45A] px-4 py-2 text-xs font-semibold text-[#1B1815] hover:bg-[#F2CC78] transition"
                >
                  <RotateCw size={14} />
                  <span>{isAr ? "إعادة المحاولة" : "Retry Loading Plate"}</span>
                </button>
                <a
                  href={filePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#A8202A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C62834] transition"
                >
                  <ExternalLink size={14} />
                  <span>{isAr ? "فتح الأصل الأرشيفي" : "Open Original Plate"}</span>
                </a>
              </div>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fullImageUrl}
              alt={isAr ? map.titleAr : map.titleEn}
              referrerPolicy="no-referrer"
              decoding="async"
              draggable={false}
              onLoad={() => setImgStatus("loaded")}
              onError={() => {
                if (srcIdx + 1 < candidates.length) {
                  setSrcIdx((i) => i + 1);
                  setImgStatus("loading");
                } else {
                  setImgStatus("error");
                }
              }}
              className="max-h-full max-w-full object-contain transition-transform duration-200 ease-out"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                filter: crispInk ? "contrast(1.2) saturate(1.14) brightness(1.02)" : "none",
              }}
            />
          )}

          {/* Floating Prev / Next Navigation Buttons */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            aria-label={isAr ? "الخريطة السابقة" : "Previous map"}
            className={`absolute top-1/2 -translate-y-1/2 z-20 rounded-full border border-[#5C4338] bg-[#1B1412]/85 p-2.5 text-[#F5EFE6] hover:border-[#E0B45A] hover:bg-[#A8202A] transition ${
              isAr ? "right-3" : "left-3"
            }`}
          >
            <ChevronLeft size={20} className={isAr ? "rotate-180" : ""} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label={isAr ? "الخريطة التالية" : "Next map"}
            className={`absolute top-1/2 -translate-y-1/2 z-20 rounded-full border border-[#5C4338] bg-[#1B1412]/85 p-2.5 text-[#F5EFE6] hover:border-[#E0B45A] hover:bg-[#A8202A] transition ${
              isAr ? "left-3" : "right-3"
            }`}
          >
            <ChevronRight size={20} className={isAr ? "rotate-180" : ""} />
          </button>

          {/* Subtle Gesture Hint */}
          <div className="hidden sm:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-10 items-center gap-2 rounded-full bg-[#1B1412]/80 border border-[#3A2B26] px-3 py-1 text-[10px] font-mono text-[#A69582]">
            <Maximize2 size={11} />
            <span>
              {isAr
                ? "مرّر العجلة للتكبير · اسحب للتحريك · انقر نقراً مزدوجاً للتكبير السريع"
                : "Scroll to zoom · Drag to pan · Double-click to zoom in · Arrows to browse"}
            </span>
          </div>
        </div>

        {/* Curatorial Sidebar */}
        {showInfo && (
          <aside className="pal-thin-scroll w-full lg:w-[370px] xl:w-[400px] max-h-[42vh] lg:max-h-none overflow-y-auto border-t lg:border-t-0 lg:border-s border-[#3A2B26] bg-[#1B1412] p-5 space-y-5">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#E0B45A] mb-1">
                {map.yearDisplay}
                {map.pomSheetCode ? ` · ${map.pomSheetCode}` : ""}
              </p>
              <h3
                className={`text-xl font-bold leading-snug text-[#F5EFE6] ${
                  isAr ? "pal-arabic" : "pal-serif text-2xl"
                }`}
              >
                {isAr ? map.titleAr : map.titleEn}
              </h3>
              <p className="mt-1 text-xs italic text-[#A69582] leading-relaxed">
                {map.originalTitle}
              </p>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-[#D7CAB9]">
              {isAr ? map.significanceAr : map.significanceEn}
            </p>

            {/* Archival Metadata Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#3A2B26] bg-[#241B18] p-2.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#A69582]">
                  {isAr ? "الرسّام / المساح" : "Cartographer"}
                </div>
                <div className="mt-0.5 font-medium text-[#F5EFE6] leading-snug">
                  {isAr ? map.cartographerAr : map.cartographerEn}
                </div>
              </div>
              <div className="rounded-xl border border-[#3A2B26] bg-[#241B18] p-2.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#A69582]">
                  {isAr ? "المصدر الأصلي" : "Original Archive"}
                </div>
                <div className="mt-0.5 font-medium text-[#F5EFE6] leading-snug">
                  {isAr ? map.archiveInstitutionAr : map.archiveInstitutionEn}
                </div>
              </div>
              <div className="rounded-xl border border-[#3A2B26] bg-[#241B18] p-2.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#A69582]">
                  {isAr ? "الاتجاه" : "Orientation"}
                </div>
                <div className="mt-0.5 font-medium text-[#F2CC78]">
                  {isAr
                    ? map.orientation === "South"
                      ? "الجنوب للأعلى"
                      : map.orientation === "East"
                        ? "الشرق للأعلى"
                        : "الشمال للأعلى"
                    : `${map.orientation}-up`}
                </div>
              </div>
              <div className="rounded-xl border border-[#3A2B26] bg-[#241B18] p-2.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#A69582]">
                  {isAr ? "اللغة / المقياس" : "Language / Scale"}
                </div>
                <div className="mt-0.5 font-medium text-[#F5EFE6] leading-snug">
                  {map.language}
                  {map.scale ? ` · ${map.scale}` : ""}
                </div>
              </div>
            </div>

            {/* Notable Inscriptions */}
            <div>
              <h4 className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A69582] mb-2">
                {isAr ? "أبرز الأسماء والنقوش الظاهرة" : "Notable Original Inscriptions"}
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {map.notableInscriptions.map((ins) => (
                  <span
                    key={ins}
                    className="rounded-full border border-[#E0B45A]/35 bg-[#E0B45A]/10 px-2.5 py-1 text-[11px] font-medium text-[#F2CC78]"
                  >
                    {ins}
                  </span>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2 border-t border-[#3A2B26]">
              <button
                type="button"
                onClick={() => onCompareWith(map)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#7CA064] bg-[#4A5D3F] px-4 py-2.5 text-xs font-semibold text-[#FFFDF9] hover:bg-[#5B724E] transition"
              >
                <Columns2 size={15} />
                <span>{isAr ? "مقارنة مع خريطة أخرى" : "Compare With Another Map"}</span>
              </button>

              <a
                href={filePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A8202A] px-4 py-2.5 text-xs font-semibold text-[#FFFDF9] hover:bg-[#C62834] transition"
              >
                <ExternalLink size={14} />
                <span>
                  {isAr ? "فتح النسخة الأصلية كاملة الدقة" : "View Full-Res Archival Original"}
                </span>
              </a>

              {map.externalSources.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A69582]">
                    {isAr ? "المستودعات المرجعية" : "Institutional Sources"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {map.externalSources.map((src) => (
                      <a
                        key={src.url + src.label}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#3A2B26] bg-[#241B18] px-2.5 py-1 text-[11px] text-[#D7CAB9] hover:border-[#E0B45A] hover:text-[#F2CC78] transition"
                      >
                        <span>{src.label}</span>
                        <ExternalLink size={10} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

export const MapInspectorModal: React.FC<MapInspectorModalProps> = (props) => {
  return <InspectorInner key={props.map.id} {...props} />;
};
