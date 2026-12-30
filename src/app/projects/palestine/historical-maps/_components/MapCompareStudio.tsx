"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Columns2,
  Compass,
  ExternalLink,
  Maximize2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  COMPARE_PRESETS,
  getCommonsFileUrl,
  getCommonsImageUrl,
  type HistoricalMapEntry,
  type MapLang,
} from "../_data/historicalMapsData";

interface MapCompareStudioProps {
  maps: HistoricalMapEntry[];
  initialLeftId: string;
  initialRightId: string;
  onChangeLeft?: (id: string) => void;
  onChangeRight?: (id: string) => void;
  lang: MapLang;
  onInspect: (map: HistoricalMapEntry) => void;
}

const ComparePlateCard: React.FC<{
  map: HistoricalMapEntry;
  label: string;
  lang: MapLang;
  onInspect: (map: HistoricalMapEntry) => void;
}> = ({ map, label, lang, onInspect }) => {
  const isAr = lang === "ar";
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [crisp, setCrisp] = useState(false);
  const [srcIdx, setSrcIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const candidates = [map.commonsFile, map.fallbackCommonsFile].filter(Boolean) as string[];
  const activeFile = candidates[Math.min(srcIdx, candidates.length - 1)];

  const stepZoom = (delta: number) => {
    setZoom((z) => {
      const next = Math.max(1, Math.min(4, Number((z + delta).toFixed(1))));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1 || failed) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a")) return;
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

  const imgUrl = `${getCommonsImageUrl(activeFile, 1200)}${
    attempt > 0 ? `&r=${attempt}` : ""
  }`;
  const northRotation =
    map.orientation === "South" ? 180 : map.orientation === "East" ? 270 : 0;

  return (
    <div
      className="overflow-hidden rounded-2xl border flex flex-col"
      style={{
        background: "var(--pal-surface-alt)",
        borderColor: "var(--pal-border-strong)",
      }}
    >
      {/* Plate Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b text-[11px]"
        style={{ borderColor: "var(--pal-border)" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 rounded-full bg-[#A8202A] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
            {label}
          </span>
          <span className="font-mono font-bold truncate" style={{ color: "var(--pal-gold)" }}>
            {isAr ? map.yearDisplayAr : map.yearDisplay}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepZoom(-0.5)}
            disabled={zoom <= 1}
            aria-label={isAr ? "تصغير" : "Zoom out"}
            className="rounded-lg border p-1 disabled:opacity-35"
            style={{ borderColor: "var(--pal-border)", color: "var(--pal-ink-soft)" }}
          >
            <ZoomOut size={13} />
          </button>
          <span className="min-w-[34px] text-center font-mono text-[10px]" style={{ color: "var(--pal-ink)" }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => stepZoom(0.5)}
            disabled={zoom >= 4}
            aria-label={isAr ? "تكبير" : "Zoom in"}
            className="rounded-lg border p-1 disabled:opacity-35"
            style={{ borderColor: "var(--pal-border)", color: "var(--pal-ink-soft)" }}
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title={isAr ? "تدوير ٩٠ درجة" : "Rotate 90°"}
            className="rounded-lg border p-1"
            style={{ borderColor: "var(--pal-border)", color: "var(--pal-ink-soft)" }}
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            onClick={() => setCrisp((v) => !v)}
            title={isAr ? "تعزيز وضوح الحبر" : "Crisp Ink"}
            className="rounded-lg border px-1.5 py-1 text-[10px] font-semibold"
            style={{
              background: crisp ? "var(--pal-gold)" : "transparent",
              borderColor: crisp ? "var(--pal-gold)" : "var(--pal-border)",
              color: crisp ? "#1B1815" : "var(--pal-ink-soft)",
            }}
          >
            {isAr ? "حبر" : "Ink"}
          </button>
          {(zoom !== 1 || rotation !== 0 || pan.x !== 0 || pan.y !== 0) && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setRotation(0);
              }}
              title={isAr ? "إعادة الضبط" : "Reset"}
              className="rounded-lg border p-1"
              style={{ borderColor: "var(--pal-border)", color: "var(--pal-ink-muted)" }}
            >
              <RotateCcw size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Uncropped Museum-Mat Viewport */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative aspect-[4/3] bg-[#16110F] p-2 overflow-hidden flex items-center justify-center select-none ${
          zoom > 1 && !failed ? "cursor-grab active:cursor-grabbing touch-none" : ""
        }`}
      >
        {northRotation !== 0 && rotation === 0 && !failed && (
          <button
            type="button"
            onClick={() => setRotation(northRotation)}
            className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-[#E0B45A]/60 bg-[#1B1412]/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#F2CC78] hover:bg-[#E0B45A] hover:text-[#1B1815] transition"
          >
            <Compass size={10} />
            <span>{isAr ? "تدوير للشمال" : `Align ${map.orientation}-up → N`}</span>
          </button>
        )}

        {failed ? (
          <div className="text-center space-y-2 px-4">
            <Compass size={26} className="mx-auto text-[#E0B45A]" />
            <p className="text-xs text-[#D7CAB9]">
              {isAr ? "تعذّر تحميل هذه اللوحة حالياً" : "Archive preview temporarily unavailable"}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setSrcIdx(0);
                  setAttempt((a) => a + 1);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#E0B45A] px-2.5 py-1 text-[11px] font-semibold text-[#1B1815]"
              >
                <RefreshCw size={11} />
                <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
              </button>
              <a
                href={getCommonsFileUrl(map.commonsFile)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1 text-[11px] text-[#F5EFE6]"
              >
                <span>{isAr ? "الأصل" : "Original"}</span>
                <ExternalLink size={10} />
              </a>
            </div>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imgUrl}
            alt={isAr ? map.titleAr : map.titleEn}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => {
              if (srcIdx + 1 < candidates.length) {
                setSrcIdx((i) => i + 1);
              } else {
                setFailed(true);
              }
            }}
            className="max-h-full max-w-full object-contain transition-transform duration-150"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
              filter: crisp ? "contrast(1.2) saturate(1.14)" : "none",
            }}
            draggable={false}
          />
        )}
      </div>

      {/* Caption & Deep-Zoom Action */}
      <div className="p-4 flex items-start justify-between gap-3 mt-auto">
        <div className="min-w-0">
          <h4
            className={`font-bold text-base truncate ${isAr ? "pal-arabic-ui" : "pal-serif text-lg"}`}
            style={{ color: "var(--pal-ink)" }}
          >
            {isAr ? map.titleAr : map.titleEn}
          </h4>
          <p className="text-xs mt-0.5 truncate" style={{ color: "var(--pal-ink-muted)" }}>
            {isAr ? map.cartographerAr : map.cartographerEn}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onInspect(map)}
          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#A8202A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#C62834] transition"
        >
          <Maximize2 size={12} />
          <span>{isAr ? "فحص" : "Zoom"}</span>
        </button>
      </div>
    </div>
  );
};

export const MapCompareStudio: React.FC<MapCompareStudioProps> = ({
  maps,
  initialLeftId,
  initialRightId,
  onChangeLeft,
  onChangeRight,
  lang,
  onInspect,
}) => {
  const isAr = lang === "ar";
  const leftId = initialLeftId;
  const rightId = initialRightId;
  const setLeftId = (id: string) => onChangeLeft?.(id);
  const setRightId = (id: string) => onChangeRight?.(id);

  const mapsById = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);
  const leftMap = mapsById.get(leftId) ?? maps[0];
  const rightMap = mapsById.get(rightId) ?? maps[Math.min(1, maps.length - 1)];
  const yearGap = Math.abs(rightMap.year - leftMap.year);

  const metaRows = [
    {
      labelEn: "Date & Era Span",
      labelAr: "التاريخ والفارق الزمني",
      a: isAr ? leftMap.yearDisplayAr : leftMap.yearDisplay,
      b: isAr ? rightMap.yearDisplayAr : rightMap.yearDisplay,
    },
    {
      labelEn: "Cartographer",
      labelAr: "الرسّام / المساح",
      a: isAr ? leftMap.cartographerAr : leftMap.cartographerEn,
      b: isAr ? rightMap.cartographerAr : rightMap.cartographerEn,
    },
    {
      labelEn: "Original Orientation",
      labelAr: "الاتجاه الأصلي",
      a: isAr ? (leftMap.orientation === "East" ? "الشرق للأعلى" : leftMap.orientation === "South" ? "الجنوب للأعلى" : "الشمال للأعلى") : `${leftMap.orientation}-up`,
      b: isAr ? (rightMap.orientation === "East" ? "الشرق للأعلى" : rightMap.orientation === "South" ? "الجنوب للأعلى" : "الشمال للأعلى") : `${rightMap.orientation}-up`,
    },
    {
      labelEn: "Language / Scale",
      labelAr: "اللغة والمقياس",
      a: `${leftMap.language}${leftMap.scale ? ` · ${leftMap.scale}` : ""}`,
      b: `${rightMap.language}${rightMap.scale ? ` · ${rightMap.scale}` : ""}`,
    },
    {
      labelEn: "Original Archive",
      labelAr: "المصدر الأرشيفي",
      a: isAr ? leftMap.archiveInstitutionAr : leftMap.archiveInstitutionEn,
      b: isAr ? rightMap.archiveInstitutionAr : rightMap.archiveInstitutionEn,
    },
  ];

  return (
    <div className="pal-card rounded-3xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <div
            className="text-xs font-mono uppercase tracking-[0.18em] mb-1 flex items-center gap-1.5"
            style={{ color: "var(--pal-crimson)" }}
          >
            <Columns2 size={13} />
            <span>{isAr ? "منضدة المقارنة الأرشيفية" : "Side-by-Side Archival Study Table"}</span>
          </div>
          <h3
            className={`text-2xl sm:text-3xl font-bold ${isAr ? "pal-arabic" : "pal-serif"}`}
            style={{ color: "var(--pal-ink)" }}
          >
            {isAr
              ? "مقارنة دقيقة بين لوحتين تاريخيتين"
              : "Compare Two Original Plates With Independent Zoom & Rotation"}
          </h3>
        </div>
        <span
          className="self-start lg:self-auto rounded-full border px-3 py-1 font-mono text-xs font-bold"
          style={{
            background: "var(--pal-gold-soft)",
            borderColor: "rgba(196,146,56,0.4)",
            color: "var(--pal-gold)",
          }}
        >
          Δ {yearGap.toLocaleString("en-US")} {isAr ? "سنة" : "Years"}
        </span>
      </div>

      {/* Curated Presets */}
      <div className="space-y-2">
        <div className="pal-no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {COMPARE_PRESETS.map((preset) => {
            const active = leftId === preset.leftId && rightId === preset.rightId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setLeftId(preset.leftId);
                  setRightId(preset.rightId);
                }}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                style={{
                  background: active ? "var(--pal-crimson-soft)" : "var(--pal-surface-alt)",
                  borderColor: active ? "var(--pal-crimson)" : "var(--pal-border)",
                  color: active ? "var(--pal-crimson)" : "var(--pal-ink-soft)",
                }}
              >
                <Sparkles size={11} />
                <span>{isAr ? preset.labelAr : preset.labelEn}</span>
              </button>
            );
          })}
        </div>
        {(() => {
          const matchedPreset = COMPARE_PRESETS.find(
            (p) => p.leftId === leftId && p.rightId === rightId,
          );
          if (!matchedPreset) return null;
          return (
            <p
              className="rounded-xl border px-3 py-2 text-[11.5px] leading-relaxed"
              style={{
                background: "var(--pal-surface-alt)",
                borderColor: "var(--pal-border)",
                color: "var(--pal-ink-soft)",
              }}
            >
              {isAr ? matchedPreset.noteAr : matchedPreset.noteEn}
            </p>
          );
        })()}
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center">
        <div>
          <label
            htmlFor="tz-compare-left"
            className="block text-[10px] font-mono uppercase tracking-wider mb-1"
            style={{ color: "var(--pal-ink-muted)" }}
          >
            {isAr ? "اللوحة أ" : "Plate A"}
          </label>
          <select
            id="tz-compare-left"
            value={leftMap.id}
            onChange={(e) => setLeftId(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              background: "var(--pal-surface-alt)",
              borderColor: "var(--pal-border-strong)",
              color: "var(--pal-ink)",
            }}
          >
            {maps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.yearDisplay} — {isAr ? m.titleAr : m.titleEn}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setLeftId(rightId);
            setRightId(leftId);
          }}
          aria-label={isAr ? "تبديل اللوحتين" : "Swap plates"}
          className="self-end h-9 w-9 mx-auto inline-flex items-center justify-center rounded-full border transition hover:scale-105"
          style={{
            background: "var(--pal-gold-soft)",
            borderColor: "var(--pal-gold)",
            color: "var(--pal-gold)",
          }}
        >
          <ArrowLeftRight size={15} />
        </button>

        <div>
          <label
            htmlFor="tz-compare-right"
            className="block text-[10px] font-mono uppercase tracking-wider mb-1"
            style={{ color: "var(--pal-ink-muted)" }}
          >
            {isAr ? "اللوحة ب" : "Plate B"}
          </label>
          <select
            id="tz-compare-right"
            value={rightMap.id}
            onChange={(e) => setRightId(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              background: "var(--pal-surface-alt)",
              borderColor: "var(--pal-border-strong)",
              color: "var(--pal-ink)",
            }}
          >
            {maps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.yearDisplay} — {isAr ? m.titleAr : m.titleEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Twin Plates (keyed so zoom/rotation resets cleanly on map change) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ComparePlateCard
          key={`A-${leftMap.id}`}
          map={leftMap}
          label={isAr ? "أ" : "A"}
          lang={lang}
          onInspect={onInspect}
        />
        <ComparePlateCard
          key={`B-${rightMap.id}`}
          map={rightMap}
          label={isAr ? "ب" : "B"}
          lang={lang}
          onInspect={onInspect}
        />
      </div>

      {/* Comparative Metadata Table */}
      <div
        className="overflow-x-auto rounded-2xl border"
        style={{ borderColor: "var(--pal-border)" }}
      >
        <table className="w-full text-xs">
          <thead>
            <tr style={{ background: "var(--pal-surface-alt)" }}>
              <th className="px-4 py-2.5 text-start font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--pal-ink-muted)" }}>
                {isAr ? "المعيار" : "Attribute"}
              </th>
              <th className="px-4 py-2.5 text-start font-semibold" style={{ color: "var(--pal-crimson)" }}>
                {isAr ? "اللوحة أ" : "Plate A"}
              </th>
              <th className="px-4 py-2.5 text-start font-semibold" style={{ color: "var(--pal-olive)" }}>
                {isAr ? "اللوحة ب" : "Plate B"}
              </th>
            </tr>
          </thead>
          <tbody>
            {metaRows.map((row) => (
              <tr
                key={row.labelEn}
                className="border-t"
                style={{ borderColor: "var(--pal-border)" }}
              >
                <td className="px-4 py-2 font-medium whitespace-nowrap" style={{ color: "var(--pal-ink-muted)" }}>
                  {isAr ? row.labelAr : row.labelEn}
                </td>
                <td className="px-4 py-2" style={{ color: "var(--pal-ink)" }}>
                  {row.a}
                </td>
                <td className="px-4 py-2" style={{ color: "var(--pal-ink)" }}>
                  {row.b}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
