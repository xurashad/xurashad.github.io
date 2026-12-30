"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Columns2,
  Compass,
  Layers,
  Library,
  MapPin,
  Scissors,
  Search,
  X,
} from "lucide-react";
import {
  HISTORICAL_MAPS,
  SUB_DISTRICTS_1945,
  type HistoricalMapEntry,
  type MapLang,
} from "../_data/historicalMapsData";
import { PALESTINE_LOCALITIES, type PalestineLocality } from "../_data/palestineGazetteerData";
import type { AtlasView } from "./AtlasNavbar";

interface AtlasCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  lang: MapLang;
  onNavigate: (view: AtlasView) => void;
  onInspectMap: (map: HistoricalMapEntry) => void;
  onFlyToDistrict: (districtId: string) => void;
  onFlyToLocality: (locality: PalestineLocality) => void;
}

const VIEW_ACTIONS: Array<{ id: AtlasView; en: string; ar: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: "explorer", en: "Open Maps Live Workbench", ar: "افتح الخريطة التفاعلية الحيّة", icon: Compass },
  { id: "sheets", en: "Survey Sheet & 1945 Statistics Explorer", ar: "مستكشف لوحات المسح وإحصاءات ١٩٤٥", icon: Layers },
  { id: "archive", en: `Browse ${HISTORICAL_MAPS.length} Original Plates`, ar: `تصفّح الأرشيف (${HISTORICAL_MAPS.length} خريطة أصلية)`, icon: BookOpen },
  { id: "compare", en: "Side-by-Side Compare Studio", ar: "استوديو المقارنة المزدوج", icon: Columns2 },
  { id: "sources", en: "18 World Cartographic Archives", ar: "دليل الأرشيفات العالمية (١٨ مصدراً)", icon: Library },
];

export const AtlasCommandPalette: React.FC<AtlasCommandPaletteProps> = ({
  isOpen,
  onClose,
  lang,
  onNavigate,
  onInspectMap,
  onFlyToDistrict,
  onFlyToLocality,
}) => {
  const isAr = lang === "ar";
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedViews = q
      ? VIEW_ACTIONS.filter(
          (v) => v.en.toLowerCase().includes(q) || v.ar.toLowerCase().includes(q),
        )
      : VIEW_ACTIONS;

    const matchedDistricts = SUB_DISTRICTS_1945.filter((d) => {
      if (!q) return false;
      return (
        d.nameEn.toLowerCase().includes(q) ||
        d.nameAr.toLowerCase().includes(q) ||
        d.id.includes(q)
      );
    }).slice(0, 6);

    const matchedLocalities = PALESTINE_LOCALITIES.filter((loc) => {
      if (!q) return ["jerusalem-city", "gaza-city", "jaffa-city", "lifta", "al-majdal", "al-birwa"].includes(loc.id);
      return (
        loc.nameEn.toLowerCase().includes(q) ||
        loc.nameAr.toLowerCase().includes(q) ||
        loc.subDistrictId.includes(q)
      );
    }).slice(0, 8);

    const matchedMaps = HISTORICAL_MAPS.filter((m) => {
      if (!q) return Boolean(m.featured);
      return (
        m.titleEn.toLowerCase().includes(q) ||
        m.titleAr.toLowerCase().includes(q) ||
        m.cartographerEn.toLowerCase().includes(q) ||
        m.cartographerAr.toLowerCase().includes(q) ||
        m.yearDisplay.toLowerCase().includes(q) ||
        m.yearDisplayAr.toLowerCase().includes(q) ||
        (m.pomSheetCode ?? "").toLowerCase().includes(q)
      );
    }).slice(0, 8);

    return { matchedViews, matchedDistricts, matchedLocalities, matchedMaps };
  }, [query]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "البحث السريع في الأطلس" : "Atlas Quick Search"}
      dir={isAr ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="kharita-card w-full max-w-2xl overflow-hidden rounded-3xl shadow-2xl"
        style={{ borderColor: "var(--kh-border-strong)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div
          className="flex items-center gap-3 border-b px-4 py-3.5"
          style={{ borderColor: "var(--kh-border)" }}
        >
          <Search size={18} style={{ color: "var(--kh-gold)" }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? `ابحث في ${HISTORICAL_MAPS.length} خريطة، ١٦ قضاء، أو ${PALESTINE_LOCALITIES.length} مدينة وقرية...`
                : `Search ${HISTORICAL_MAPS.length} maps, 16 sub-districts, or ${PALESTINE_LOCALITIES.length} historic localities...`
            }
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: "var(--kh-ink)" }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="rounded-full p-1.5 transition hover:bg-[#A8202A]/15 cursor-pointer"
            style={{ color: "var(--kh-muted)" }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Results */}
        <div className="kharita-thin-scroll max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {results.matchedViews.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.15em]" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "الأقسام" : "Jump to App View"}
              </div>
              {results.matchedViews.map(({ id, en, ar, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onNavigate(id);
                    onClose();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-xs font-semibold transition hover:bg-[#A8202A]/12 cursor-pointer"
                  style={{ color: "var(--kh-ink)" }}
                >
                  <Icon size={15} />
                  <span>{isAr ? ar : en}</span>
                </button>
              ))}
            </div>
          )}

          {results.matchedDistricts.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.15em]" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "أقضية ١٩٤٥" : "1945 Sub-Districts"}
              </div>
              {results.matchedDistricts.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    onFlyToDistrict(d.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs transition hover:bg-[#4A5D3F]/15 cursor-pointer"
                  style={{ color: "var(--kh-ink)" }}
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Compass size={14} style={{ color: "var(--kh-olive)" }} />
                    {isAr ? `قضاء ${d.nameAr}` : `${d.nameEn} Sub-District`}
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: "var(--kh-muted)" }}>
                    {d.totalPop.toLocaleString("en-US")}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedLocalities.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.15em]" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "المدن والقرى التاريخية" : "Historic Cities & Villages"}
              </div>
              {results.matchedLocalities.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    onFlyToLocality(loc);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs transition hover:bg-[#C49238]/14 cursor-pointer"
                  style={{ color: "var(--kh-ink)" }}
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <MapPin size={14} style={{ color: loc.status === "depopulated-1948" ? "var(--kh-crimson)" : "var(--kh-gold)" }} />
                    <span>{isAr ? `${loc.nameAr} · ${loc.nameEn}` : `${loc.nameEn} · ${loc.nameAr}`}</span>
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: "var(--kh-muted)" }}>
                    {loc.status === "depopulated-1948" ? (isAr ? "١٩٤٨" : "1948") : loc.type}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedMaps.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.15em]" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "الخرائط الأرشيفية الأصلية" : "Original Archival Plates"}
              </div>
              {results.matchedMaps.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onInspectMap(m);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs transition hover:bg-[#A8202A]/12 cursor-pointer"
                  style={{ color: "var(--kh-ink)" }}
                >
                  <span className="min-w-0 truncate font-semibold">
                    {isAr ? m.titleAr : m.titleEn}
                  </span>
                  <span className="shrink-0 font-mono text-[10px]" style={{ color: "var(--kh-gold)" }}>
                    {isAr ? m.yearDisplayAr : m.yearDisplay}
                  </span>
                </button>
              ))}
            </div>
          )}
          {results.matchedViews.length === 0 &&
            results.matchedDistricts.length === 0 &&
            results.matchedLocalities.length === 0 &&
            results.matchedMaps.length === 0 && (
              <div className="py-10 text-center text-xs" style={{ color: "var(--kh-muted)" }}>
                {isAr
                  ? "لا توجد نتائج مطابقة للبحث في الخرائط أو الأقضية أو القرى."
                  : "No matching plates, sub-districts, or localities found."}
              </div>
            )}
        </div>

        {/* Companion Palestine Apps Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[11px]"
          style={{
            borderColor: "var(--kh-border)",
            background: "var(--kh-surface-elevated)",
            color: "var(--kh-muted)",
          }}
        >
          <span className="font-mono text-[10px] uppercase tracking-wider">
            {isAr ? "تطبيقات شقيقة:" : "Companion Apps:"}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/projects/palestine/tatreez"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:border-[#E8BE68]"
              style={{
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-ink)",
              }}
            >
              <Scissors size={11} style={{ color: "var(--kh-crimson)" }} />
              <span>{isAr ? "طراز · التطريز" : "Tiraz · Tatreez"}</span>
              <ArrowUpRight size={10} className="opacity-60" />
            </Link>
            <Link
              href="/projects/palestine/literature"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:border-[#E8BE68]"
              style={{
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-ink)",
              }}
            >
              <BookOpen size={11} style={{ color: "var(--kh-gold)" }} />
              <span>{isAr ? "الديوان · الأدب" : "Al-Diwan · Literature"}</span>
              <ArrowUpRight size={10} className="opacity-60" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
