"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Compass,
  ExternalLink,
  Heart,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  getCommonsFileUrl,
  getCommonsImageUrl,
  HISTORICAL_MAPS,
  MAP_ERAS,
  type HistoricalMapEntry,
  type MapCollectionSource,
  type MapEraId,
  type MapLang,
} from "../_data/historicalMapsData";

interface ArchiveLibraryViewProps {
  lang: MapLang;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  onInspectMap: (map: HistoricalMapEntry, contextList: HistoricalMapEntry[]) => void;
  onCompareMap: (map: HistoricalMapEntry) => void;
  initialEra?: "all" | MapEraId;
  initialCollection?: "all" | MapCollectionSource;
  initialFavsOnly?: boolean;
}

const PAGE_SIZE = 12;

const LANDMARK_YEARS = [
  { label: "150", mapId: "ptolemy-150" },
  { label: "560", mapId: "madaba-560" },
  { label: "952", mapId: "istakhri-952" },
  { label: "1154", mapId: "idrisi-1154" },
  { label: "1321", mapId: "vesconte-sanudo-1321" },
  { label: "1486", mapId: "breydenbach-1486" },
  { label: "1521", mapId: "piri-reis-1521" },
  { label: "1537", mapId: "mercator-1537" },
  { label: "1544", mapId: "munster-1544" },
  { label: "1590", mapId: "adrichem-1590" },
  { label: "1648", mapId: "katip-celebi-1648" },
  { label: "1767", mapId: "danville-palestine-1767" },
  { label: "1799", mapId: "jacotin-1799" },
  { label: "1841", mapId: "aldrich-symonds-1841" },
  { label: "1864", mapId: "admiralty-2634-1864" },
  { label: "1880", mapId: "pef-composite-1880" },
  { label: "1917", mapId: "soe-gaza-1917" },
  { label: "1945", mapId: "sop-index-villages-1945" },
  { label: "1946", mapId: "un-population-1946" },
  { label: "1947", mapId: "un-partition-1947" },
];

const ArchivalPlateImg: React.FC<{
  map: HistoricalMapEntry;
  lang: MapLang;
  aspectClass?: string;
}> = ({ map, lang, aspectClass = "aspect-[4/3]" }) => {
  const isAr = lang === "ar";
  const [srcIdx, setSrcIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const candidates = [map.commonsFile, map.fallbackCommonsFile].filter(Boolean) as string[];
  const activeFile = candidates[Math.min(srcIdx, candidates.length - 1)];
  const imgUrl = `${getCommonsImageUrl(activeFile, 640)}${attempt > 0 ? `&r=${attempt}` : ""}`;

  if (failed) {
    return (
      <div
        className={`${aspectClass} w-full flex flex-col items-center justify-center gap-2 p-4 text-center`}
        style={{ background: "var(--kh-surface-elevated)", color: "var(--kh-muted)" }}
      >
        <Compass size={26} style={{ color: "var(--kh-gold)" }} />
        <p className="text-xs font-mono">{isAr ? map.yearDisplayAr : map.yearDisplay}</p>
        <p className="text-[11px] leading-snug max-w-[190px]">
          {isAr ? "تعذّر تحميل المعاينة مؤقتاً" : "Preview rate-limited by remote archive"}
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFailed(false);
            setSrcIdx(0);
            setAttempt((a) => a + 1);
          }}
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition hover:border-[#E8BE68] cursor-pointer"
          style={{
            background: "var(--kh-surface)",
            borderColor: "var(--kh-border-strong)",
            color: "var(--kh-ink)",
          }}
        >
          <RefreshCw size={10} />
          <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-[#110D0C] p-2 relative flex items-center justify-center`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imgUrl}
        alt={isAr ? map.titleAr : map.titleEn}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (srcIdx + 1 < candidates.length) {
            setSrcIdx((i) => i + 1);
          } else {
            setFailed(true);
          }
        }}
        className="max-h-full max-w-full object-contain group-hover:scale-[1.03] transition-transform duration-500 ease-out"
      />
    </div>
  );
};

function getCollectionLabel(c: MapCollectionSource, isAr: boolean): { label: string; bg: string } {
  switch (c) {
    case "historia-palaestinae":
      return { label: isAr ? "مجموعة التاريخ" : "150–1880 Canon", bg: "rgba(168, 32, 42, 0.92)" };
    case "palopenmaps":
      return { label: isAr ? "مسوحات فلسطين" : "PalOpenMaps", bg: "rgba(30, 40, 58, 0.94)" };
    case "archival-discovery":
      return { label: isAr ? "اكتشاف أرشيفي" : "Archival Gem", bg: "rgba(74, 93, 63, 0.92)" };
  }
}

export const ArchiveLibraryView: React.FC<ArchiveLibraryViewProps> = ({
  lang,
  favorites,
  onToggleFavorite,
  onInspectMap,
  onCompareMap,
  initialEra = "all",
  initialCollection = "all",
  initialFavsOnly = false,
}) => {
  const isAr = lang === "ar";
  const [collectionFilter, setCollectionFilter] = useState<"all" | MapCollectionSource>(initialCollection);
  const [eraFilter, setEraFilter] = useState<"all" | MapEraId>(initialEra);
  const [favsOnly, setFavsOnly] = useState(initialFavsOnly);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"gallery" | "timeline">("gallery");
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const mapsById = useMemo(() => new Map(HISTORICAL_MAPS.map((m) => [m.id, m])), []);

  const counts = useMemo(() => {
    const c = {
      all: HISTORICAL_MAPS.length,
      "historia-palaestinae": 0,
      palopenmaps: 0,
      "archival-discovery": 0,
    };
    for (const m of HISTORICAL_MAPS) {
      for (const col of m.collections) c[col] += 1;
    }
    return c;
  }, []);

  const filteredMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return HISTORICAL_MAPS.filter((m) => {
      if (favsOnly && !favorites.has(m.id)) return false;
      if (collectionFilter !== "all" && !m.collections.includes(collectionFilter)) return false;
      if (eraFilter !== "all" && m.era !== eraFilter) return false;
      if (!q) return true;
      return [
        m.titleEn,
        m.titleAr,
        m.originalTitle,
        m.cartographerEn,
        m.cartographerAr,
        m.archiveInstitutionEn,
        m.archiveInstitutionAr,
        m.yearDisplay,
        m.yearDisplayAr,
        m.language,
        m.regions.join(" "),
        m.notableInscriptions.join(" "),
        m.pomSheetCode ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [collectionFilter, eraFilter, favsOnly, favorites, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredMaps.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleMaps = showAll
    ? filteredMaps
    : filteredMaps.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="kharita-fade-up mx-auto max-w-[1440px] px-3.5 py-7 sm:px-6 sm:py-10 lg:px-8 space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em]" style={{ color: "var(--kh-crimson)" }}>
            {isAr ? "الأرشيف الرقمي الكامل" : "Verified Original Plates · c. 150 CE – 1950"}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold mt-1" style={{ color: "var(--kh-ink)" }}>
            {isAr
              ? `مكتبة الـ ${HISTORICAL_MAPS.length} خريطة تاريخية لفلسطين`
              : `The ${HISTORICAL_MAPS.length}-Plate Archival Collection`}
          </h1>
        </div>
      </div>

      {/* Landmark Chronological Quick-Jump Ribbon */}
      <div className="kharita-card kharita-no-scrollbar rounded-2xl px-4 py-3 flex items-center gap-3 overflow-x-auto">
        <span className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: "var(--kh-gold)" }}>
          <Clock size={12} />
          <span>{isAr ? "محطات زمنية" : "Jump to Year"}</span>
        </span>
        <div className="flex items-center gap-1.5">
          {LANDMARK_YEARS.map((lm) => {
            const target = mapsById.get(lm.mapId);
            if (!target) return null;
            return (
              <button
                key={lm.mapId}
                type="button"
                onClick={() => onInspectMap(target, HISTORICAL_MAPS)}
                className="shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold transition hover:border-[#E8BE68] cursor-pointer"
                style={{
                  background: "var(--kh-surface-elevated)",
                  borderColor: "var(--kh-border)",
                  color: "var(--kh-ink-secondary)",
                }}
              >
                {lm.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & View Bar */}
      <div className="kharita-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="kharita-no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                setFavsOnly((v) => !v);
                setPage(1);
              }}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer"
              style={{
                background: favsOnly ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
                borderColor: favsOnly ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                color: favsOnly ? "#FFFDF9" : "var(--kh-ink-secondary)",
              }}
            >
              <Heart size={12} className={favsOnly ? "fill-white" : ""} />
              <span>{isAr ? `المحفوظات (${favorites.size})` : `Saved (${favorites.size})`}</span>
            </button>

            {(
              [
                { id: "all", en: `All (${counts.all})`, ar: `الكل (${counts.all})` },
                { id: "historia-palaestinae", en: `Historia Canon (${counts["historia-palaestinae"]})`, ar: `المجموعة التاريخية (${counts["historia-palaestinae"]})` },
                { id: "palopenmaps", en: `Surveys & POM (${counts.palopenmaps})`, ar: `المسوحات (${counts.palopenmaps})` },
                { id: "archival-discovery", en: `Archival Gems (${counts["archival-discovery"]})`, ar: `نوادر أرشيفية (${counts["archival-discovery"]})` },
              ] as const
            ).map((item) => {
              const active = !favsOnly && collectionFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFavsOnly(false);
                    setCollectionFilter(item.id);
                    setPage(1);
                  }}
                  className="shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                  style={{
                    background: active ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
                    borderColor: active ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                    color: active ? "#FFFDF9" : "var(--kh-ink-secondary)",
                  }}
                >
                  {isAr ? item.ar : item.en}
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex rounded-full border p-1 self-start shrink-0"
            style={{ background: "var(--kh-surface-elevated)", borderColor: "var(--kh-border)" }}
          >
            {(
              [
                { id: "gallery", en: "Gallery", ar: "المعرض", icon: LayoutGrid },
                { id: "timeline", en: "Timeline", ar: "الخط الزمني", icon: Clock },
              ] as const
            ).map(({ id, en, ar, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active ? "bg-[#E8BE68] text-[#16110F]" : ""
                  }`}
                  style={active ? undefined : { color: "var(--kh-ink-secondary)" }}
                >
                  <Icon size={13} />
                  <span>{isAr ? ar : en}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: "var(--kh-border)" }}>
          <div className="kharita-no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                setEraFilter("all");
                setPage(1);
              }}
              className="shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition cursor-pointer"
              style={{
                background: eraFilter === "all" ? "var(--kh-olive-soft)" : "transparent",
                borderColor: eraFilter === "all" ? "var(--kh-olive)" : "var(--kh-border)",
                color: eraFilter === "all" ? "var(--kh-olive)" : "var(--kh-muted)",
              }}
            >
              {isAr ? "كل الحقب" : "All Eras"}
            </button>
            {MAP_ERAS.map((era) => {
              const active = eraFilter === era.id;
              return (
                <button
                  key={era.id}
                  type="button"
                  onClick={() => {
                    setEraFilter(era.id);
                    setPage(1);
                  }}
                  className="shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition cursor-pointer"
                  style={{
                    background: active ? "var(--kh-gold-soft)" : "transparent",
                    borderColor: active ? "var(--kh-gold)" : "var(--kh-border)",
                    color: active ? "var(--kh-gold)" : "var(--kh-muted)",
                  }}
                >
                  {isAr ? era.labelAr : era.labelEn}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-80 shrink-0">
            <Search size={14} className={`absolute top-1/2 -translate-y-1/2 ${isAr ? "right-3" : "left-3"}`} style={{ color: "var(--kh-muted)" }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? "ابحث بالاسم أو الرسّام أو السنة..." : "Search cartographer, year, city..."}
              className={`w-full rounded-xl border py-2 text-xs outline-none focus:border-[#E8BE68] ${isAr ? "pr-9 pl-8" : "pl-9 pr-8"}`}
              style={{
                background: "var(--kh-surface-elevated)",
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-ink)",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className={`absolute top-1/2 -translate-y-1/2 ${isAr ? "left-2.5" : "right-2.5"} cursor-pointer`}
                style={{ color: "var(--kh-muted)" }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-mono" style={{ color: "var(--kh-muted)" }}>
        <span>
          {isAr
            ? `يُعرض ${visibleMaps.length} من ${filteredMaps.length}`
            : `Showing ${visibleMaps.length} of ${filteredMaps.length} matched plates`}
        </span>
        <div className="flex items-center gap-3">
          {filteredMaps.length > PAGE_SIZE && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="font-semibold hover:underline cursor-pointer"
              style={{ color: "var(--kh-olive)" }}
            >
              {showAll
                ? isAr ? `تقسيم الصفحات (${PAGE_SIZE}/صفحة)` : `Paginate (${PAGE_SIZE}/page)`
                : isAr ? `عرض الكل (${filteredMaps.length})` : `Show All (${filteredMaps.length})`}
            </button>
          )}
          {(collectionFilter !== "all" || eraFilter !== "all" || favsOnly || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setCollectionFilter("all");
                setEraFilter("all");
                setFavsOnly(false);
                setSearchQuery("");
                setPage(1);
              }}
              className="font-semibold hover:underline cursor-pointer"
              style={{ color: "var(--kh-crimson)" }}
            >
              {isAr ? "إعادة ضبط" : "Reset Filters"}
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredMaps.length === 0 && (
        <div className="kharita-card rounded-3xl p-12 text-center space-y-3">
          <MapIcon size={34} className="mx-auto" style={{ color: "var(--kh-gold)" }} />
          <h3 className="font-serif text-2xl font-bold" style={{ color: "var(--kh-ink)" }}>
            {favsOnly
              ? isAr ? "لا توجد خرائط محفوظة بعد" : "No Saved Plates Yet"
              : isAr ? "لا توجد خرائط مطابقة" : "No Matching Plates Found"}
          </h3>
          <p className="text-sm" style={{ color: "var(--kh-muted)" }}>
            {favsOnly
              ? isAr ? "اضغط على أيقونة القلب على أي خريطة لحفظها هنا." : "Click the heart icon on any map plate to bookmark it here."
              : isAr ? "جرّب كلمة بحث أخرى أو أعد ضبط الفلاتر." : "Try a different search term or reset filters."}
          </p>
        </div>
      )}

      {/* Gallery View */}
      {viewMode === "gallery" && visibleMaps.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {visibleMaps.map((map) => {
            const isFav = favorites.has(map.id);
            return (
              <article key={map.id} className="kharita-card kharita-card-hover group rounded-2xl overflow-hidden flex flex-col">
                <div className="relative block w-full text-start">
                  <ArchivalPlateImg map={map} lang={lang} />
                  <button
                    type="button"
                    aria-label={isAr ? `معاينة ${map.titleAr}` : `Inspect ${map.titleEn}`}
                    onClick={() => onInspectMap(map, filteredMaps)}
                    className="absolute inset-0 z-[5] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE68] focus-visible:ring-inset"
                  />
                  <span className={`pointer-events-none absolute top-2.5 z-10 rounded-full bg-[#16110F]/88 border border-[#E8BE68]/55 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#F2CC78] ${isAr ? "right-2.5" : "left-2.5"}`}>
                    {isAr ? map.yearDisplayAr : map.yearDisplay}
                  </span>
                  {map.orientation !== "North" && (
                    <span className={`pointer-events-none absolute top-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-[#C49238]/92 px-2 py-0.5 font-mono text-[10px] font-bold text-[#16110F] ${isAr ? "left-2.5" : "right-2.5"}`}>
                      <Compass size={10} />
                      {map.orientation}-up
                    </span>
                  )}
                  <div className={`pointer-events-none absolute bottom-2.5 z-10 flex flex-wrap gap-1 ${isAr ? "right-2.5" : "left-2.5"}`}>
                    {map.collections.map((c) => {
                      const badge = getCollectionLabel(c, isAr);
                      return (
                        <span key={c} className="rounded-full px-2 py-0.5 text-[9.5px] font-mono font-semibold text-[#FFFDF9]" style={{ backgroundColor: badge.bg }}>
                          {badge.label}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="p-5 flex flex-col flex-1 gap-2.5">
                  <div>
                    <h3 className="font-serif text-[21px] font-bold leading-snug line-clamp-2" style={{ color: "var(--kh-ink)" }}>
                      {isAr ? map.titleAr : map.titleEn}
                    </h3>
                    <p className="text-[11px] font-medium mt-1 line-clamp-1" style={{ color: "var(--kh-crimson)" }}>
                      {isAr ? map.cartographerAr : map.cartographerEn}
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed line-clamp-3 flex-1" style={{ color: "var(--kh-ink-secondary)" }}>
                    {isAr ? map.significanceAr : map.significanceEn}
                  </p>
                  <div className="mt-2 pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--kh-border)" }}>
                    <button
                      type="button"
                      onClick={() => onInspectMap(map, filteredMaps)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#A8202A] px-3 py-1.5 text-[11px] font-semibold text-[#FFFDF9] hover:bg-[#C62834] transition cursor-pointer"
                    >
                      <Maximize2 size={12} />
                      <span>{isAr ? "تكبير وفحص" : "Deep Zoom"}</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(map.id)}
                        aria-label={isFav ? "Remove bookmark" : "Bookmark plate"}
                        className="rounded-lg border p-1.5 transition hover:border-[#E04550] cursor-pointer"
                        style={{
                          background: "var(--kh-surface-elevated)",
                          borderColor: "var(--kh-border)",
                          color: isFav ? "#E04550" : "var(--kh-muted)",
                        }}
                      >
                        <Heart size={14} className={isFav ? "fill-[#E04550]" : ""} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCompareMap(map)}
                        title={isAr ? "مقارنة" : "Compare"}
                        className="rounded-lg border p-1.5 transition hover:border-[#8AB070] cursor-pointer"
                        style={{
                          background: "var(--kh-surface-elevated)",
                          borderColor: "var(--kh-border)",
                          color: "var(--kh-olive)",
                        }}
                      >
                        <Columns2 size={14} />
                      </button>
                      <a
                        href={getCommonsFileUrl(map.commonsFile)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={isAr ? "الأصل الأرشيفي" : "Original source"}
                        className="rounded-lg border p-1.5 transition hover:border-[#E8BE68]"
                        style={{
                          background: "var(--kh-surface-elevated)",
                          borderColor: "var(--kh-border)",
                          color: "var(--kh-ink-secondary)",
                        }}
                      >
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Timeline View */}
      {viewMode === "timeline" && visibleMaps.length > 0 && (
        <div className="space-y-4">
          {visibleMaps.map((map) => {
            const isFav = favorites.has(map.id);
            return (
              <article key={map.id} className="kharita-card kharita-card-hover group rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onInspectMap(map, filteredMaps)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onInspectMap(map, filteredMaps);
                    }
                  }}
                  className="md:col-span-4 lg:col-span-3 relative block text-start cursor-pointer"
                >
                  <ArchivalPlateImg map={map} lang={lang} aspectClass="aspect-[4/3] md:aspect-auto md:h-full md:min-h-[190px]" />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#16110F]/88 border border-[#E8BE68]/55 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#F2CC78]">
                    {isAr ? map.yearDisplayAr : map.yearDisplay}
                  </span>
                </div>
                <div className="md:col-span-8 lg:col-span-9 p-5 sm:p-6 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3 className="font-serif text-xl sm:text-2xl font-bold" style={{ color: "var(--kh-ink)" }}>
                      {isAr ? map.titleAr : map.titleEn}
                    </h3>
                    <p className="text-xs font-medium" style={{ color: "var(--kh-crimson)" }}>
                      {isAr ? map.cartographerAr : map.cartographerEn} —{" "}
                      <span style={{ color: "var(--kh-muted)" }}>
                        {isAr ? map.archiveInstitutionAr : map.archiveInstitutionEn}
                      </span>
                    </p>
                    <p className="text-sm leading-relaxed pt-1" style={{ color: "var(--kh-ink-secondary)" }}>
                      {isAr ? map.significanceAr : map.significanceEn}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onInspectMap(map, filteredMaps)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#A8202A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#C62834] transition cursor-pointer"
                    >
                      <Maximize2 size={13} />
                      <span>{isAr ? "فحص وتكبير" : "Open Deep Zoom"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCompareMap(map)}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
                      style={{
                        background: "var(--kh-surface-elevated)",
                        borderColor: "var(--kh-border-strong)",
                        color: "var(--kh-ink)",
                      }}
                    >
                      <Columns2 size={13} />
                      <span>{isAr ? "مقارنة" : "Compare"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(map.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer"
                      style={{
                        borderColor: "var(--kh-border)",
                        color: isFav ? "#E04550" : "var(--kh-muted)",
                      }}
                    >
                      <Heart size={13} className={isFav ? "fill-[#E04550]" : ""} />
                      <span>{isFav ? (isAr ? "محفوظة" : "Saved") : (isAr ? "حفظ" : "Save")}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!showAll && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-semibold disabled:opacity-35 cursor-pointer"
            style={{ background: "var(--kh-surface)", borderColor: "var(--kh-border-strong)", color: "var(--kh-ink)" }}
          >
            <ChevronLeft size={14} className={isAr ? "rotate-180" : ""} />
            <span>{isAr ? "السابق" : "Prev"}</span>
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => {
                setPage(num);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="h-8 w-8 rounded-full border font-mono text-xs font-bold cursor-pointer"
              style={{
                background: num === safePage ? "var(--kh-crimson-solid)" : "var(--kh-surface)",
                borderColor: num === safePage ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                color: num === safePage ? "#FFFDF9" : "var(--kh-ink-secondary)",
              }}
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-semibold disabled:opacity-35 cursor-pointer"
            style={{ background: "var(--kh-surface)", borderColor: "var(--kh-border-strong)", color: "var(--kh-ink)" }}
          >
            <span>{isAr ? "التالي" : "Next"}</span>
            <ChevronRight size={14} className={isAr ? "rotate-180" : ""} />
          </button>
        </div>
      )}
    </div>
  );
};
