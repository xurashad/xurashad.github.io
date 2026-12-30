"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Columns2,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import {
  DEAD_SEA_PATHS,
  JORDAN_RIVER_PATHS,
  MAP_H,
  MAP_W,
  PALESTINE_LAND_PATHS,
  projectLatLon,
  SEA_OF_GALILEE_PATHS,
} from "../../tatreez/_app/data/palestineGeo";
import {
  getCommonsFileUrl,
  getCommonsImageUrl,
  SUB_DISTRICTS_1945,
  type HistoricalMapEntry,
  type MapLang,
} from "../_data/historicalMapsData";
import {
  SUB_DISTRICT_LAND_1945,
  SURVEY_SERIES_CATALOG,
  SURVEY_SHEET_INDEX,
  type SurveySeriesId,
} from "../_data/palestineGazetteerData";
import type { ExplorerTarget } from "./OpenMapsExplorerView";

interface SurveyExplorerViewProps {
  maps: HistoricalMapEntry[];
  lang: MapLang;
  onInspectMap: (map: HistoricalMapEntry) => void;
  onCompareMap: (map: HistoricalMapEntry) => void;
  onFlyToExplorer: (target: ExplorerTarget) => void;
}

type SortKey = "name" | "totalPop" | "arabPop" | "jewishPop" | "dunums";

const SurveySheetPreview: React.FC<{
  map: HistoricalMapEntry;
  lang: MapLang;
  code: string;
  onInspect: (map: HistoricalMapEntry) => void;
}> = ({ map, lang, code, onInspect }) => {
  const isAr = lang === "ar";
  const [srcIdx, setSrcIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const candidates = [map.commonsFile, map.fallbackCommonsFile].filter(Boolean) as string[];
  const activeFile = candidates[Math.min(srcIdx, candidates.length - 1)];
  const imgUrl = `${getCommonsImageUrl(activeFile, 960)}${attempt > 0 ? `&r=${attempt}` : ""}`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onInspect(map)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onInspect(map);
        }
      }}
      className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl border bg-[#110D0C] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE68]"
      style={{ borderColor: "var(--kh-border-strong)" }}
    >
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 p-6 text-center text-[#D7CAB9]">
          <Compass size={30} className="text-[#E8BE68]" />
          <p className="font-mono text-xs text-[#F2CC78]">{code}</p>
          <p className="text-xs max-w-xs leading-relaxed">
            {isAr
              ? "تعذّر تحميل المعاينة مؤقتاً من الخادم البعيد."
              : "Preview temporarily rate-limited by remote archive."}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFailed(false);
                setSrcIdx(0);
                setAttempt((a) => a + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E8BE68] px-3 py-1.5 text-[11px] font-semibold text-[#16110F] cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
            </button>
            <a
              href={getCommonsFileUrl(map.commonsFile)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-full border border-white/25 px-3 py-1.5 text-[11px] text-[#F5EFE6]"
            >
              <span>{isAr ? "المصدر" : "Source"}</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgUrl}
            alt={isAr ? map.titleAr : map.titleEn}
            referrerPolicy="no-referrer"
            onError={() => {
              if (srcIdx + 1 < candidates.length) {
                setSrcIdx((i) => i + 1);
              } else {
                setFailed(true);
              }
            }}
            className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <div className="kharita-hud-glass absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#F2CC78]">
            <Maximize2 size={12} />
            <span>{isAr ? "افتح بالتكبير الكامل" : "Deep Zoom"}</span>
          </div>
        </>
      )}
      <span className="absolute top-3 left-3 rounded-full bg-[#A8202A]/92 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
        {code}
      </span>
    </div>
  );
};

export const SurveyExplorerView: React.FC<SurveyExplorerViewProps> = ({
  maps,
  lang,
  onInspectMap,
  onCompareMap,
  onFlyToExplorer,
}) => {
  const isAr = lang === "ar";
  const mapsById = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);
  const landByDistrict = useMemo(
    () => new Map(SUB_DISTRICT_LAND_1945.map((l) => [l.subDistrictId, l])),
    [],
  );

  const [activeSeries, setActiveSeries] = useState<SurveySeriesId>("sop-100k");
  const seriesSheets = useMemo(
    () => SURVEY_SHEET_INDEX.filter((s) => s.seriesId === activeSeries),
    [activeSeries],
  );
  const [activeSheetId, setActiveSheetId] = useState("idx-100k-10");
  const activeSheet =
    seriesSheets.find((s) => s.id === activeSheetId) ?? seriesSheets[0];
  const activeMap = activeSheet ? mapsById.get(activeSheet.mapId) : undefined;

  const [statsQuery, setStatsQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("totalPop");
  const [sortAsc, setSortAsc] = useState(false);

  const statsRows = useMemo(() => {
    const q = statsQuery.trim().toLowerCase();
    const rows = SUB_DISTRICTS_1945.map((d) => ({
      ...d,
      land: landByDistrict.get(d.id),
    })).filter((r) => {
      if (!q) return true;
      return r.nameEn.toLowerCase().includes(q) || r.nameAr.toLowerCase().includes(q);
    });

    rows.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = isAr ? a.nameAr.localeCompare(b.nameAr, "ar") : a.nameEn.localeCompare(b.nameEn);
      else if (sortKey === "totalPop") cmp = a.totalPop - b.totalPop;
      else if (sortKey === "arabPop") cmp = a.arabPop - b.arabPop;
      else if (sortKey === "jewishPop") cmp = a.jewishPop - b.jewishPop;
      else cmp = (a.land?.totalDunums ?? 0) - (b.land?.totalDunums ?? 0);
      return sortAsc ? cmp : -cmp;
    });
    return rows;
  }, [isAr, landByDistrict, sortAsc, sortKey, statsQuery]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortAsc((v) => !v);
    else {
      setSortKey(k);
      setSortAsc(k === "name");
    }
  };

  return (
    <div className="kharita-fade-up mx-auto max-w-[1440px] px-3.5 py-7 sm:px-6 sm:py-10 lg:px-8 space-y-10 pb-12">
      {/* Header Banner */}
      <section className="kharita-card rounded-3xl overflow-hidden">
        <div className="p-6 sm:p-8 lg:p-10 bg-gradient-to-br from-[#1E283A] via-[#1B1F2A] to-[#241917] text-[#F5EFE6]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E8BE68]/45 bg-[#E8BE68]/12 px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-[#F2CC78]">
                <Layers size={12} />
                <span>{isAr ? "مستكشف مدمج بالكامل داخل الموقع" : "Built-In Survey Sheet & Statistics Explorer"}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">
                {isAr
                  ? "لوحات مسح فلسطين وإحصاءات القرى ١٩٤٥"
                  : "Survey Sheet & 1945 Village Statistics Explorer"}
              </h1>
              <p className="text-sm text-[#E5DACB]/86 leading-relaxed">
                {isAr
                  ? `تصفّح ${SURVEY_SHEET_INDEX.length} لوحة مسح رسمية مباشرةً عبر خريطة المفاتيح التفاعلية وانتقل فوراً إلى أي منطقة في الخريطة الحيّة أو افحص اللوحة بالتكبير الكامل.`
                  : `Select any of ${SURVEY_SHEET_INDEX.length} official survey sheets on the interactive key-map below to preview it, inspect it in deep zoom, compare it side-by-side, or fly directly to its coordinates inside our live Open Maps workbench.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onFlyToExplorer({
                    lat: 31.95,
                    lon: 35.08,
                    zoom: 7.85,
                    sheetGrid: activeSeries === "sop-250k" ? "250k" : "100k",
                  })
                }
                className="kharita-cta-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Compass size={15} />
                <span>{isAr ? "افتح في الخريطة الحيّة" : "Launch Live Open Maps"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Series Selector Cards — clean gap-px grid */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px border-t"
          style={{ borderColor: "var(--kh-border)", background: "var(--kh-border)" }}
        >
          {SURVEY_SERIES_CATALOG.map((ser) => {
            const active = ser.id === activeSeries;
            return (
              <button
                key={ser.id}
                type="button"
                onClick={() => {
                  setActiveSeries(ser.id);
                  const first = SURVEY_SHEET_INDEX.find((s) => s.seriesId === ser.id);
                  if (first) setActiveSheetId(first.id);
                }}
                className="p-5 text-start flex flex-col gap-2 transition cursor-pointer"
                style={{
                  background: active ? "var(--kh-crimson-soft)" : "var(--kh-surface-elevated)",
                  borderBottomWidth: active ? "3px" : undefined,
                  borderBottomColor: active ? "var(--kh-crimson-solid)" : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold"
                    style={{
                      background: active ? "var(--kh-crimson-solid)" : "var(--kh-surface)",
                      borderColor: active ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                      color: active ? "#FFFDF9" : "var(--kh-crimson)",
                    }}
                  >
                    {ser.scale}
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: "var(--kh-muted)" }}>
                    {isAr ? ser.countLabelAr : ser.countLabelEn}
                  </span>
                </div>
                <h2 className="font-serif text-lg font-bold leading-snug" style={{ color: "var(--kh-ink)" }}>
                  {isAr ? ser.titleAr : ser.titleEn}
                </h2>
                <p className="text-[11px] font-mono" style={{ color: "var(--kh-gold)" }}>
                  {isAr ? ser.periodAr : ser.periodEn}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--kh-muted)" }}>
                  {isAr ? ser.descAr : ser.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Key-Map + Active Sheet Preview Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT: Interactive SVG Key-Map */}
        <div className="lg:col-span-5 kharita-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: "var(--kh-gold)" }}>
                {isAr ? "خريطة مفاتيح اللوحات" : "Interactive Key-Map"}
              </p>
              <h3 className="font-serif text-xl font-bold" style={{ color: "var(--kh-ink)" }}>
                {isAr ? "اضغط على أي مربع لاختيار اللوحة" : "Click Any Sheet Footprint"}
              </h3>
            </div>
            <span className="font-mono text-[10px]" style={{ color: "var(--kh-muted)" }}>
              {seriesSheets.length} {isAr ? "لوحة" : "sheets"}
            </span>
          </div>

          <div className="relative flex-1 min-h-[380px] flex items-center justify-center rounded-2xl bg-[#12161D] border p-2 overflow-hidden" style={{ borderColor: "var(--kh-border-strong)" }}>
            <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="max-h-[460px] w-full">
              {PALESTINE_LAND_PATHS.map((d, i) => (
                <path key={`pl-${i}`} d={d} fill="#252C36" stroke="#C49238" strokeWidth="1.8" strokeOpacity="0.6" />
              ))}
              {SEA_OF_GALILEE_PATHS.map((d, i) => (
                <path key={`g-${i}`} d={d} fill="#2D5A7B" stroke="#7BB8E2" strokeWidth="0.8" />
              ))}
              {DEAD_SEA_PATHS.map((d, i) => (
                <path key={`ds-${i}`} d={d} fill="#2D5A7B" stroke="#7BB8E2" strokeWidth="0.8" />
              ))}
              {JORDAN_RIVER_PATHS.map((d, i) => (
                <path key={`jr-${i}`} d={d} fill="none" stroke="#6FAAD4" strokeWidth="1.2" />
              ))}

              {/* Sheet Footprints — skip full-country overlays on SVG so regional sheets stay clickable; bring active sheet to front */}
              {(() => {
                const NATIONAL_IDS = new Set([
                  "idx-250k-villages",
                  "idx-vs-1945",
                  "idx-un-pop-1946",
                  "idx-pef-composite",
                ]);
                const regionalSheets = seriesSheets.filter((s) => !NATIONAL_IDS.has(s.id));
                const ordered = [
                  ...regionalSheets.filter((s) => s.id !== activeSheet?.id),
                  ...regionalSheets.filter((s) => s.id === activeSheet?.id),
                ];
                return ordered.map((sh, idx) => {
                  const nw = projectLatLon(sh.latMax, sh.lonMin);
                  const se = projectLatLon(sh.latMin, sh.lonMax);
                  const x = Math.round(Math.min(nw.x, se.x));
                  const y = Math.round(Math.min(nw.y, se.y));
                  const w = Math.max(28, Math.round(Math.abs(se.x - nw.x)));
                  const h = Math.max(22, Math.round(Math.abs(se.y - nw.y)));
                  const active = activeSheet?.id === sh.id;
                  const labelOffsetY =
                    sh.id === "idx-town-jlm-1865" ? -14 : sh.id === "idx-town-jlm-1945" ? 16 : 0;
                  return (
                    <g
                      key={`${sh.id}-${idx}`}
                      role="button"
                      tabIndex={0}
                      aria-label={isAr ? sh.labelAr : sh.labelEn}
                      onClick={() => setActiveSheetId(sh.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveSheetId(sh.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <title>{`${sh.code} — ${isAr ? sh.labelAr : sh.labelEn}`}</title>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx={4}
                        fill={active ? "rgba(168,32,42,0.52)" : "rgba(224,180,90,0.12)"}
                        stroke={active ? "#F2CC78" : "#C49238"}
                        strokeWidth={active ? 2.5 : 1.3}
                        strokeDasharray={active ? undefined : "5 3"}
                      />
                      <text
                        x={x + w / 2}
                        y={y + h / 2 + 4 + labelOffsetY}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="monospace"
                        fill={active ? "#FFFDF9" : "#F2CC78"}
                      >
                        {sh.code}
                      </text>
                    </g>
                  );
                });
              })()}
            </svg>
          </div>

          <div className="kharita-no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {seriesSheets.map((sh) => {
              const active = activeSheet?.id === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => setActiveSheetId(sh.id)}
                  className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer"
                  style={{
                    background: active ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
                    borderColor: active ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                    color: active ? "#FFFDF9" : "var(--kh-ink-secondary)",
                  }}
                >
                  {sh.code} · {isAr ? sh.labelAr : sh.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Active Sheet Inspector Card */}
        <div className="lg:col-span-7 kharita-card rounded-3xl p-5 sm:p-6 flex flex-col gap-5">
          {activeSheet && activeMap && (
            <>
              <SurveySheetPreview
                key={activeMap.id}
                map={activeMap}
                lang={lang}
                code={activeSheet.code}
                onInspect={onInspectMap}
              />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]" style={{ color: "var(--kh-gold)" }}>
                  <span>{activeSheet.scale}</span>
                  <span>·</span>
                  <span>{isAr ? activeSheet.yearAr : activeSheet.yearEn}</span>
                  <span>·</span>
                  <span className="tabular-nums">
                    {activeSheet.centerLat.toFixed(2)}°N, {activeSheet.centerLon.toFixed(2)}°E
                  </span>
                </div>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold" style={{ color: "var(--kh-ink)" }}>
                  {isAr ? activeSheet.labelAr : activeSheet.labelEn}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--kh-ink-secondary)" }}>
                  {isAr ? activeSheet.noteAr : activeSheet.noteEn}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {activeSheet.notableLocalities.map((loc) => (
                    <span
                      key={loc}
                      className="rounded-full border px-2.5 py-0.5 text-[11px]"
                      style={{
                        background: "var(--kh-gold-soft)",
                        borderColor: "rgba(224,180,90,0.35)",
                        color: "var(--kh-ink)",
                      }}
                    >
                      {loc}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2 mt-auto">
                <button
                  type="button"
                  onClick={() => onInspectMap(activeMap)}
                  className="kharita-cta-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Maximize2 size={14} />
                  <span>{isAr ? "فحص وتكبير كامل" : "Open Deep Zoom"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onFlyToExplorer({
                      lat: activeSheet.centerLat,
                      lon: activeSheet.centerLon,
                      zoom: activeSheet.zoom,
                      districtId: activeSheet.subDistrictIds[0],
                      sheetGrid: activeSheet.seriesId === "sop-250k" ? "250k" : "100k",
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition hover:border-[#E8BE68] cursor-pointer"
                  style={{
                    background: "var(--kh-surface-elevated)",
                    borderColor: "var(--kh-border-strong)",
                    color: "var(--kh-ink)",
                  }}
                >
                  <MapPin size={14} style={{ color: "var(--kh-gold)" }} />
                  <span>{isAr ? "انتقل هنا في الخريطة الحيّة" : "Fly Here in Open Maps"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCompareMap(activeMap)}
                  className="inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition hover:border-[#8AB070] cursor-pointer"
                  style={{
                    borderColor: "var(--kh-border)",
                    color: "var(--kh-olive)",
                  }}
                >
                  <Columns2 size={14} />
                  <span>{isAr ? "مقارنة اللوحة" : "Compare Plate"}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <div className="kharita-divider" aria-hidden="true" />

      {/* Official April 1945 Village Statistics Interactive Table */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] flex items-center gap-1.5" style={{ color: "var(--kh-crimson)" }}>
              <Users size={12} />
              <span>{isAr ? "إحصاءات القرى الرسمية — أبريل ١٩٤٥" : "Official April 1945 Village Statistics"}</span>
            </p>
            <h2 className="font-serif text-3xl font-bold mt-1" style={{ color: "var(--kh-ink)" }}>
              {isAr ? "السكان وملكية الأراضي في جميع أقضية فلسطين الـ ١٦" : "Population & Land Breakdown Across All 16 Sub-Districts"}
            </h2>
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              size={14}
              className={`absolute top-1/2 -translate-y-1/2 ${isAr ? "right-3" : "left-3"}`}
              style={{ color: "var(--kh-muted)" }}
            />
            <input
              type="search"
              value={statsQuery}
              onChange={(e) => setStatsQuery(e.target.value)}
              placeholder={isAr ? "ابحث عن قضاء..." : "Filter sub-district..."}
              className={`w-full rounded-xl border py-2 text-xs outline-none focus:border-[#E8BE68] ${
                isAr ? "pr-9 pl-3" : "pl-9 pr-3"
              }`}
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-ink)",
              }}
            />
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { labelEn: "Total Population", labelAr: "إجمالي السكان", val: "1,764,520", color: "var(--kh-ink)" },
            { labelEn: "Arab Population", labelAr: "السكان العرب", val: "1,210,920 (69%)", color: "var(--kh-olive)" },
            { labelEn: "Jewish Population", labelAr: "السكان اليهود", val: "553,600 (31%)", color: "var(--kh-gold)" },
            { labelEn: "Total Land Area", labelAr: "المساحة الإجمالية", val: isAr ? "26,323,018 دونماً" : "26,323,018 dunums", color: "var(--kh-crimson)" },
          ].map((k) => (
            <div key={k.labelEn} className="kharita-card rounded-2xl p-4">
              <div className="text-[10px] font-mono uppercase tracking-wider" style={{ color: "var(--kh-muted)" }}>
                {isAr ? k.labelAr : k.labelEn}
              </div>
              <div className="font-mono text-lg sm:text-xl font-bold mt-1 tabular-nums" style={{ color: k.color }}>
                {k.val}
              </div>
            </div>
          ))}
        </div>

        {/* Sortable Table */}
        <div className="kharita-card overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: "var(--kh-surface-elevated)" }}>
                  {(
                    [
                      { k: "name", en: "Sub-District", ar: "القضاء" },
                      { k: "totalPop", en: "Total Pop.", ar: "المجموع" },
                      { k: "arabPop", en: "Arab", ar: "عرب" },
                      { k: "jewishPop", en: "Jewish", ar: "يهود" },
                      { k: "dunums", en: "Dunums", ar: "دونم" },
                    ] as const
                  ).map((col) => (
                    <th key={col.k} className="px-4 py-3 text-start whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort(col.k)}
                        className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wider cursor-pointer"
                        style={{ color: sortKey === col.k ? "var(--kh-gold)" : "var(--kh-muted)" }}
                      >
                        <span>{isAr ? col.ar : col.en}</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-start font-mono text-[10.5px] uppercase tracking-wider" style={{ color: "var(--kh-muted)" }}>
                    {isAr ? "نسبة السكان" : "Share"}
                  </th>
                  <th className="px-4 py-3 text-end font-mono text-[10.5px] uppercase tracking-wider" style={{ color: "var(--kh-muted)" }}>
                    {isAr ? "عرض" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {statsRows.map((row) => {
                  const arabP = row.totalPop > 0 ? Math.round((row.arabPop / row.totalPop) * 100) : 100;
                  return (
                    <tr
                      key={row.id}
                      className="border-t transition hover:bg-[#A8202A]/[0.06]"
                      style={{ borderColor: "var(--kh-border)" }}
                    >
                      <td className="px-4 py-3 font-semibold whitespace-nowrap" style={{ color: "var(--kh-ink)" }}>
                        {isAr ? `قضاء ${row.nameAr}` : row.nameEn}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums font-bold" style={{ color: "var(--kh-ink)" }}>
                        {row.totalPop.toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums" style={{ color: "var(--kh-olive)" }}>
                        {row.arabPop.toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums" style={{ color: "var(--kh-gold)" }}>
                        {row.jewishPop.toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums" style={{ color: "var(--kh-muted)" }}>
                        {(row.land?.totalDunums ?? 0).toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3 min-w-[120px]">
                        <div className="kharita-demo-bar h-2">
                          <div className="bg-[#4A5D3F] h-full" style={{ width: `${arabP}%` }} />
                          <div className="bg-[#C49238] h-full" style={{ width: `${100 - arabP}%` }} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onFlyToExplorer({
                              lat: row.lat,
                              lon: row.lon,
                              zoom: 10.6,
                              districtId: row.id,
                              localityId: null,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition hover:border-[#E8BE68] cursor-pointer"
                          style={{
                            borderColor: "var(--kh-border-strong)",
                            color: "var(--kh-gold)",
                          }}
                        >
                          <Compass size={11} />
                          <span>{isAr ? "افتح بالخريطة" : "Open on Map"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
